import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { createServer as createHttpServer, request } from 'node:http';
import React, { act } from 'react';
import { Window } from 'happy-dom';
import { createServer as createViteServer } from 'vite';
import { createSessionStore } from '../server/sessions.js';
import { createSessionHandler } from '../server/sessionHandler.js';
import { SHARED_SESSION_KEY } from './sharedClient.js';
// Each test fails after 20 seconds, so a request that never ends cannot stop the whole test run.
const test = (name, options, fn) => (fn ? nodeTest(name, { timeout: 20000, ...options }, fn) : nodeTest(name, { timeout: 20000 }, options));

// The Agreement page of a shared AI-led project. Copies of the app on one simulated page stand in
// for separate devices: each has its own tab storage and talks to the real shared-project routes on
// a local port. The model is simulated: each call waits until the test settles it.

const rules = 'AI may explain debugging errors but may not generate fixes. Submitted code must be written without AI.';
const limited = { category: 'limited', explanation: 'AI may explain errors but may not fix them.', evidence: 'AI may explain debugging errors', recommendations: ['Ask AI what an error means, then write the fix yourself.'] };
const notAllowed = { category: 'not_allowed', explanation: 'Write the code without AI.', evidence: 'Submitted code must be written without AI', recommendations: [] };

// react-dom checks which input events the page supports when it is loaded, so the simulated page
// must exist first; otherwise typing into a field would never reach its onChange handler.
const window = new Window({ url: 'http://localhost' });
for (const [key, value] of Object.entries({ window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true })) {
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}
const { createRoot } = await import('react-dom/client');
// Other test files start Vite servers at the same time. Servers that rebuild one cache folder
// together can fail on Windows (EPERM), so this one uses its own folder.
const vite = await createViteServer({ cacheDir: 'node_modules/.vite-shared-decisions-test', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true }, appType: 'custom', logLevel: 'silent' });
const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
nodeTest.after(async () => {
  await vite.close();
  await window.happyDOM.close();
});

function fakeAI() {
  const calls = [];
  return {
    provider: 'GPT',
    calls,
    decide(input, { signal }) {
      return new Promise(resolve => {
        calls.push({ input, signal, settle: resolve });
        signal.addEventListener('abort', () => resolve({ cancelled: true }), { once: true });
      });
    },
  };
}

function memoryStorage(entries = {}) {
  const items = new Map(Object.entries(entries));
  return { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, String(value)), removeItem: key => items.delete(key) };
}

// A minimal fetch over node:http, because fetch refuses some ephemeral test ports.
function httpFetch(url, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = request(url, { method, headers }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({ status: res.statusCode, json: async () => JSON.parse(text) });
      });
    });
    req.on('error', reject);
    req.end(body);
  });
}

// The real store and routes on a local port, with the simulated model.
async function startServer(t) {
  const store = createSessionStore();
  const ai = fakeAI();
  const handler = createSessionHandler({ store, ai, logger: { error() {}, warn() {}, info() {} } });
  const server = createHttpServer((req, res) => handler(req, res, () => { res.writeHead(404); res.end(); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  return { baseUrl: `http://127.0.0.1:${server.address().port}`, store, ai };
}

// Records requests the page makes with the browser's own fetch, outside the shared-project client.
function recordPageFetch(t) {
  const urls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async url => { urls.push(String(url)); throw new TypeError('fetch failed'); };
  t.after(() => { globalThis.fetch = original; });
  return urls;
}

// Collects the files the page downloads: { name, blob } for each click on a download link.
function captureDownloads(t) {
  const files = [];
  const blobs = new Map();
  const { createObjectURL, revokeObjectURL } = URL;
  const anchorClick = window.HTMLAnchorElement.prototype.click;
  URL.createObjectURL = blob => {
    const url = `blob:test/${blobs.size + 1}`;
    blobs.set(url, blob);
    return url;
  };
  URL.revokeObjectURL = () => {};
  window.HTMLAnchorElement.prototype.click = function () { files.push({ name: this.download, blob: blobs.get(this.getAttribute('href')) }); };
  t.after(() => {
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    window.HTMLAnchorElement.prototype.click = anchorClick;
  });
  return files;
}

// One device: its own part of the page, its own tab storage and its own sync client, with short
// intervals so that the tests run quickly. Setting net.down cuts this device's connection, and
// setting net.hold to a promise delays this device's POST requests until it settles.
async function openDevice(t, server, name) {
  const container = window.document.createElement('div');
  container.id = name;
  window.document.body.append(container);
  const root = createRoot(container);
  t.after(async () => {
    await act(async () => root.unmount());
    container.remove();
  });
  const storage = memoryStorage();
  const net = { down: false, hold: null };
  const fetch = async (url, init) => {
    if (net.hold && init?.method === 'POST') await net.hold;
    if (net.down) throw new TypeError('fetch failed');
    return httpFetch(url, init);
  };
  const sharedOptions = { fetch, baseUrl: server.baseUrl, storage, pollIntervalMs: 25, saveDelayMs: 10, retryDelaysMs: [25, 50, 100] };
  await act(async () => root.render(React.createElement(App, { sharedOptions })));

  const all = selector => [...container.querySelectorAll(selector)];
  const button = text => all('button').find(b => b.textContent.trim() === text);
  const click = async target => {
    const element = typeof target === 'string' ? button(target) : target;
    assert.ok(element, `${name} has no button "${target}"`);
    // Async, so that work a handler does after an await (such as the export) is covered too.
    await act(async () => { element.click(); });
  };
  const type = async (element, value) => {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value').set;
    await act(async () => {
      setter.call(element, value);
      element.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
  };
  const navButton = label => all('nav button').find(b => b.querySelector('strong').textContent === label);
  const card = title => all('.agreement-card').find(c => c.querySelector('h3')?.textContent === title);
  return {
    container, storage, net, all, button, click, type, navButton, card,
    text: () => container.textContent,
    toast: () => container.querySelector('.toast')?.textContent ?? '',
    nav: label => click(navButton(label)),
    // The decision button of an activity: Get AI decision, or Evaluating… while it is prepared.
    decisionButton: title => card(title)?.querySelector('button'),
  };
}

// Assertions compare booleans, numbers or text, never page elements: a failed assert.equal on an
// element tries to print the whole simulated page and runs out of memory instead of failing quickly.

// Lets timers and network replies run until check() returns something truthy.
async function waitFor(check, what, ms = 5000) {
  const end = Date.now() + ms;
  for (;;) {
    let result;
    try { result = check(); } catch { result = undefined; }
    if (result) return result;
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await act(() => new Promise(resolve => setTimeout(resolve, 15)));
  }
}

// Member A starts a shared project and member B joins it. The rules, the two activities kept and
// both members' choices are saved through the server (src/sharedProject.test.js covers entering
// them on the pages); then both members open the Agreement page. apply(member, op) saves a change
// as that member.
async function openPair(t, server) {
  const a = await openDevice(t, server, 'device-a');
  await a.click('Work on two devices');
  await a.click('Start shared project');
  const code = await waitFor(() => a.container.querySelector('.invite-code')?.textContent, 'the invite code');
  const b = await openDevice(t, server, 'device-b');
  await b.click('Work on two devices');
  await b.type(b.all('.session-card')[1].querySelector('input'), code);
  await b.click('Join shared project');
  await waitFor(() => /SHARED PROJECT/.test(b.text()), 'member B to join');
  const apply = (member, op) => {
    const { sessionId, token } = JSON.parse(member.storage.getItem(SHARED_SESSION_KEY));
    return server.store.apply(sessionId, token, op);
  };
  apply(a, { type: 'setRules', rules, base: 0 });
  for (const activityId of ['brainstorm', 'report']) apply(a, { type: 'removeActivity', activityId });
  for (const activityId of ['coding', 'debug']) {
    apply(a, { type: 'setPreference', activityId, category: 'limited', reason: 'Explanations only', base: 0 });
    apply(b, { type: 'setPreference', activityId, category: 'allowed', base: 0 });
  }
  for (const member of [a, b]) {
    await waitFor(() => !member.navButton('Agreement').disabled, `the Agreement page on ${member.container.id}`);
    await member.nav('Agreement');
  }
  return { a, b, apply };
}

test('both members see the same AI decisions and download the same TXT file', async t => {
  const server = await startServer(t);
  const pageRequests = recordPageFetch(t);
  const files = captureDownloads(t);
  const { a, b, apply } = await openPair(t, server);
  for (const member of [a, b]) {
    assert.match(member.text(), /Each result is saved in the shared project, so both members see the same decisions/);
    assert.equal(member.button('Export .txt').disabled, true);
  }

  // Both members ask for the Debugging decision at the same moment: the model is called once.
  await act(async () => {
    a.decisionButton('Debugging').click();
    b.decisionButton('Debugging').click();
  });
  await waitFor(() => server.ai.calls.length === 1 && [a, b].every(member => member.decisionButton('Debugging').textContent === 'Evaluating…'), 'both pages to show the decision being prepared');
  for (const member of [a, b]) assert.equal(member.decisionButton('Writing code').disabled, true, `other decisions wait on ${member.container.id}`);
  server.ai.calls[0].settle({ status: 200, data: limited });
  await waitFor(() => [a, b].every(member => /AI Limited/.test(member.card('Debugging').textContent)), 'the decision on both pages');
  for (const member of [a, b]) {
    const card = member.card('Debugging');
    assert.equal(card.querySelector('blockquote').textContent, limited.evidence);
    assert.equal(card.querySelector('li').textContent, limited.recommendations[0]);
    assert.ok(!card.querySelector('button'), 'no new request is offered for a decided activity');
  }

  await a.click(a.decisionButton('Writing code'));
  await waitFor(() => server.ai.calls.length === 2, 'the Writing code request');
  server.ai.calls[1].settle({ status: 200, data: notAllowed });
  await waitFor(() => [a, b].every(member => /AI Not Allowed/.test(member.card('Writing code').textContent) && !member.button('Export .txt').disabled), 'both decisions on both pages');

  // Each member downloads the TXT file: both files are the same.
  await a.click('Export .txt');
  await b.click('Export .txt');
  await waitFor(() => files.length === 2, 'both downloads');
  const [fromA, fromB] = await Promise.all(files.map(file => file.blob.text()));
  assert.equal(fromA, fromB);
  assert.deepEqual(files.map(file => file.name), ['ai-boundary-agreement.txt', 'ai-boundary-agreement.txt']);
  assert.match(fromA, /^AI BOUNDARY POLICY\nProject: Programming Group Assignment\nAssignment rules:\nAI may explain debugging errors/);
  assert.match(fromA, /Writing code: AI Not Allowed\nWrite the code without AI\.\nRule: Submitted code must be written without AI\n/);
  assert.match(fromA, /Debugging: AI Limited\nAI may explain errors but may not fix them\.\nRule: AI may explain debugging errors\nRecommended next steps:\n- Ask AI what an error means/);
  const { sessionId, token } = JSON.parse(a.storage.getItem(SHARED_SESSION_KEY));
  assert.ok(!fromA.includes(sessionId) && !fromA.includes(token), 'the file contains no project ID or token');

  // Member A loses the connection, and member B changes an answer, which clears that decision.
  // A's page still shows both decisions, but the export checks the server first, so A cannot
  // download the outdated version.
  a.net.down = true;
  // Once the top bar says offline, no read that started before the connection dropped is still running.
  await waitFor(() => /Offline/.test(a.container.querySelector('.autosave').textContent), 'member A to go offline');
  apply(b, { type: 'setPreference', activityId: 'debug', category: 'not_allowed', base: 1 });
  await waitFor(() => b.decisionButton('Debugging')?.textContent === 'Get AI decision' && b.button('Export .txt').disabled, 'the cleared decision on member B\'s page');
  assert.match(a.card('Debugging').textContent, /AI Limited/);
  await a.click('Export .txt');
  await waitFor(() => /Could not reach the server/.test(a.toast()), 'the export error on member A\'s page');
  assert.equal(files.length, 2, 'no file for the outdated version');
  a.net.down = false;
  await waitFor(() => a.decisionButton('Debugging')?.textContent === 'Get AI decision' && a.button('Export .txt').disabled, 'the cleared decision on member A\'s page after reconnecting');
  assert.deepEqual(pageRequests, [], 'the pages do not call the single-device /api/decisions endpoint');
});

test('a failed decision appears on both pages, either member can retry, and a changed answer cancels the retry', async t => {
  const server = await startServer(t);
  const { a, b, apply } = await openPair(t, server);
  await a.click(a.decisionButton('Debugging'));
  await waitFor(() => server.ai.calls.length === 1, 'the decision request');
  server.ai.calls[0].settle({ status: 503, data: { error: 'GPT is temporarily busy or unavailable. Please try again shortly.' } });
  const alertOf = member => member.card('Debugging').querySelector('[role="alert"]')?.textContent ?? '';
  await waitFor(() => [a, b].every(member => /GPT is temporarily busy/.test(alertOf(member)) && !member.decisionButton('Debugging').disabled), 'the error and a retry button on both pages');

  // Member B retries. B's page hides the earlier error at once, before the server answers.
  let release;
  b.net.hold = new Promise(resolve => { release = resolve; });
  await b.click(b.decisionButton('Debugging'));
  assert.equal(b.decisionButton('Debugging').textContent, 'Evaluating…');
  assert.equal(alertOf(b), '', 'the earlier error is hidden as soon as member B retries');
  b.net.hold = null;
  release();
  // While the model works, member A changes the Debugging answer: the request is cancelled, and
  // both pages offer a new one.
  await waitFor(() => server.ai.calls.length === 2 && a.decisionButton('Debugging').textContent === 'Evaluating…', 'the retry on both pages');
  assert.equal(alertOf(a), '', 'the earlier error is hidden during the retry');
  apply(a, { type: 'setPreference', activityId: 'debug', reason: 'Hints are fine too', base: 1 });
  assert.equal(server.ai.calls[1].signal.aborted, true);
  await waitFor(() => [a, b].every(member => {
    const button = member.decisionButton('Debugging');
    return button.textContent === 'Get AI decision' && !button.disabled;
  }), 'a new request to be possible on both pages');
});

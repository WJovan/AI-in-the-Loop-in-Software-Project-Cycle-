import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { createServer as createHttpServer, request } from 'node:http';
import React, { act } from 'react';
import { Window } from 'happy-dom';
import { createServer as createViteServer } from 'vite';
import { createProject } from './logic.js';
import { createSessionStore } from '../server/sessions.js';
import { createSessionHandler } from '../server/sessionHandler.js';

// Reloading a page of a shared project, and the note on the Compare page about the answers that
// are still missing. Copies of the app on one simulated page stand in for separate devices and for
// a page before and after a reload; each talks to the real shared-project routes on a local port.

// Each test fails after 30 seconds, so a page that never reaches the expected state cannot stop the whole test run.
const test = (name, fn) => nodeTest(name, { timeout: 30000 }, fn);

const STORE_KEY = 'group09-ai-boundary-board-v1';

// react-dom checks which input events the page supports when it is loaded, so the simulated page
// must exist first; otherwise typing into a field would never reach its onChange handler.
const window = new Window({ url: 'http://localhost' });
for (const [key, value] of Object.entries({ window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true })) {
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}
const { createRoot } = await import('react-dom/client');
// Other test files start Vite servers at the same time. Servers that rebuild one cache folder
// together can fail on Windows (EPERM), so this one uses its own folder.
const vite = await createViteServer({ cacheDir: 'node_modules/.vite-shared-reload-test', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true }, appType: 'custom', logLevel: 'silent' });
const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
nodeTest.after(async () => {
  await vite.close();
  await window.happyDOM.close();
});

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

// The real store and routes on a local port.
async function startServer(t) {
  const quiet = { error() {}, warn() {}, info() {} };
  const handler = createSessionHandler({ store: createSessionStore(), logger: quiet });
  const server = createHttpServer((req, res) => handler(req, res, () => { res.writeHead(404); res.end(); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  return { baseUrl: `http://127.0.0.1:${server.address().port}` };
}

// One page: its own part of the simulated page and its own sync client, with short intervals so
// that the tests run quickly. Pages of the same tab share its storage. Setting net.down cuts the
// page's connection; close() removes the page, as a reload does before the new page loads.
async function openDevice(t, server, name, { storage = memoryStorage(), down = false } = {}) {
  const container = window.document.createElement('div');
  container.id = name;
  window.document.body.append(container);
  const root = createRoot(container);
  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    await act(async () => root.unmount());
    container.remove();
  };
  t.after(close);
  const net = { down };
  const fetch = (url, init) => net.down ? Promise.reject(new TypeError('fetch failed')) : httpFetch(url, init);
  const sharedOptions = { fetch, baseUrl: server.baseUrl, storage, pollIntervalMs: 25, saveDelayMs: 10, retryDelaysMs: [25, 50, 100] };
  await act(async () => root.render(React.createElement(App, { sharedOptions })));

  const all = selector => [...container.querySelectorAll(selector)];
  const button = text => all('button').find(b => b.textContent.trim() === text);
  const click = async target => {
    const element = typeof target === 'string' ? button(target) : target;
    assert.ok(element, `${name} has no button "${target}"`);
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
  return {
    container, storage, net, all, button, click, type, close,
    text: () => container.textContent,
    status: () => container.querySelector('.autosave').textContent,
    heading: () => container.querySelector('.workspace-panel h2')?.textContent ?? '',
    nav: label => click(navButton(label)),
    navDisabled: label => navButton(label).disabled,
    tab: title => all('.activity-tabs button').find(b => b.textContent.includes(title)),
    choice: category => container.querySelector(`.question-box .choice.${category}`),
    selected: category => !!container.querySelector(`.question-box .choice.${category}.selected`),
    reason: () => container.querySelector('.question-box textarea'),
    footer: () => container.querySelector('.workspace-panel .panel-footer span').textContent,
    row: title => all('.compare-table tbody tr').find(r => r.querySelector('strong').textContent === title),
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

// Member A (Alex) starts a shared project and member B (Jamie) joins it on another device.
async function pair(t, server) {
  const a = await openDevice(t, server, 'device-a');
  await a.click('Work on two devices');
  const [, me, partner] = a.all('.session-card')[0].querySelectorAll('input');
  await a.type(me, 'Alex');
  await a.type(partner, 'Jamie');
  await a.click('Start shared project');
  const code = await waitFor(() => a.container.querySelector('.invite-code')?.textContent, 'the invite code');
  const b = await openDevice(t, server, 'device-b');
  await b.click('Work on two devices');
  await b.type(b.all('.session-card')[1].querySelector('input'), code);
  await b.click('Join shared project');
  await waitFor(() => /Synced · Jamie/.test(b.status()), 'member B to join');
  return { a, b };
}

async function answer(page, answers) {
  await page.nav('Preferences');
  if (page.button('Continue anyway')) await page.click('Continue anyway');
  for (const [title, category] of answers) {
    await page.click(page.tab(title));
    await page.click(page.choice(category));
  }
}

const chip = (page, title, column) => page.row(title)?.querySelectorAll('td')[column].textContent ?? '';

test('answers given offline and the activity being answered survive a reload of the page', async t => {
  window.localStorage.clear();
  const server = await startServer(t);
  const { a, b } = await pair(t, server);
  await answer(b, [['Brainstorming', 'allowed']]);
  await waitFor(() => /Synced/.test(b.status()), 'the first answer to be saved');

  b.net.down = true;
  await answer(b, [['Writing code', 'limited'], ['Debugging', 'not_allowed']]);
  await b.type(b.reason(), 'Only to explain errors');
  await waitFor(() => /Offline/.test(b.status()), 'the offline status');
  assert.match(b.text(), /Cannot reach the server\. Your edits stay on this page and are saved when the connection returns\. They are also kept if the page reloads, but not if this tab is closed\./);

  // The page reloads while the server still cannot be reached, as a browser may do when the connection returns.
  await b.close();
  const reloaded = await openDevice(t, server, 'device-b-reloaded', { storage: b.storage, down: true });
  await waitFor(() => /Cannot reach the server\. Trying again… Your unsaved edits are kept and are saved when the connection returns\./.test(reloaded.text()), 'the message about the kept edits');

  reloaded.net.down = false;
  await waitFor(() => /Synced · Jamie/.test(reloaded.status()), 'the kept answers to be saved');
  assert.match(reloaded.heading(), /Share your perspective/, 'the page returns to Preferences');
  assert.match(reloaded.text(), /ACTIVITY 3 OF 4/);
  assert.ok(reloaded.selected('not_allowed'));
  assert.equal(reloaded.reason().value, 'Only to explain errors');
  await reloaded.click(reloaded.tab('Writing code'));
  assert.ok(reloaded.selected('limited'));

  // The other member sees the answers that were given offline.
  await a.nav('Compare');
  await a.click('Continue anyway');
  await waitFor(() => /Not Allowed/.test(chip(a, 'Debugging', 2)), "member B's answers on member A's Compare page");
  assert.match(chip(a, 'Debugging', 2), /“Only to explain errors”/);
  assert.match(chip(a, 'Writing code', 2), /Limited/);
  assert.match(chip(a, 'Brainstorming', 2), /Allowed/);

  // Member A's page returns to Compare after a reload too.
  await a.close();
  const reloadedA = await openDevice(t, server, 'device-a-reloaded', { storage: a.storage });
  await waitFor(() => /Synced · Alex/.test(reloadedA.status()), 'member A after a reload');
  assert.match(reloadedA.heading(), /See where you stand/);
});

test('the Compare page says how many activities each member still has to answer before the next step', async t => {
  window.localStorage.clear();
  const server = await startServer(t);
  const { a, b } = await pair(t, server);
  const lead = '“View AI decisions” becomes available once both members have answered every activity.';
  await a.nav('Compare');
  await a.click('Continue anyway');
  await b.nav('Compare');
  await b.click('Continue anyway');
  assert.equal(a.footer(), `${lead} You have 4 activities left, and Jamie has 4 activities left.`);
  assert.equal(b.footer(), `${lead} You have 4 activities left, and Alex has 4 activities left.`);
  assert.equal(a.button('View AI decisions').disabled, true);
  assert.equal(a.navDisabled('Agreement'), true);

  await answer(a, [['Brainstorming', 'allowed'], ['Writing code', 'allowed'], ['Debugging', 'allowed'], ['Final report', 'allowed']]);
  await a.nav('Compare');
  await waitFor(() => a.footer() === `${lead} Jamie has 4 activities left.`, "member A's note");
  await waitFor(() => b.footer() === `${lead} You have 4 activities left.`, "member B's note");

  await answer(b, [['Brainstorming', 'limited'], ['Writing code', 'limited'], ['Debugging', 'limited']]);
  await b.nav('Compare');
  await waitFor(() => a.footer() === `${lead} Jamie has 1 activity left.`, 'the count for one activity');
  assert.equal(b.footer(), `${lead} You have 1 activity left.`);

  await answer(b, [['Final report', 'not_allowed']]);
  await b.nav('Compare');
  await waitFor(() => a.footer() === 'The model uses the assignment rules to decide each policy.', 'the note to go once every activity is answered');
  assert.equal(a.button('View AI decisions').disabled, false);
  assert.equal(a.navDisabled('Agreement'), false);
  assert.equal(b.footer(), 'The model uses the assignment rules to decide each policy.');
});

test('a page showing an activity that was removed on another device moves to the last activity, also after a reload', async t => {
  window.localStorage.clear();
  const server = await startServer(t);
  const { a, b } = await pair(t, server);
  await b.nav('Preferences');
  await b.click('Continue anyway');
  await b.click(b.tab('Final report'));
  assert.match(b.text(), /ACTIVITY 4 OF 4/);

  await a.click(a.container.querySelector('[aria-label="Remove Final report"]'));
  await waitFor(() => /ACTIVITY 3 OF 3/.test(b.text()), 'the last remaining activity');
  assert.match(b.container.querySelector('.question-box h3').textContent, /Debugging/);

  await b.close();
  const reloaded = await openDevice(t, server, 'device-b-reloaded', { storage: b.storage });
  await waitFor(() => /Synced · Jamie/.test(reloaded.status()), 'member B after a reload');
  assert.match(reloaded.text(), /ACTIVITY 3 OF 3/);
});

test('a project saved only on this device keeps its usual Compare page note while answers are missing', async t => {
  window.localStorage.clear();
  const server = await startServer(t);
  window.localStorage.setItem(STORE_KEY, JSON.stringify({ ...createProject('Project on this device', 'Lee', 'Kim'), decisionMode: 'ai', rules: '' }));
  const page = await openDevice(t, server, 'device-only');
  await page.nav('Compare');
  await page.click('Continue anyway');
  assert.equal(page.footer(), 'The model uses the assignment rules to decide each policy.');
  assert.equal(page.button('View AI decisions').disabled, true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer as createHttpServer, request } from 'node:http';
import React, { act } from 'react';
import { Window } from 'happy-dom';
import { createServer as createViteServer } from 'vite';
import { createProject } from './logic.js';
import { createSessionStore } from '../server/sessions.js';
import { createSessionHandler } from '../server/sessionHandler.js';
import { createSharedClient, SHARED_SESSION_KEY } from './sharedClient.js';

// The app's shared-project pages. Copies of the app on one simulated page stand in for separate
// devices: each has its own tab storage and talks to the real shared-project routes on a local port.

const STORE_KEY = 'group09-ai-boundary-board-v1';

// react-dom checks which input events the page supports when it is loaded, so the simulated page
// must exist first; otherwise typing into a field would never reach its onChange handler.
const window = new Window({ url: 'http://localhost' });
for (const [key, value] of Object.entries({ window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true })) {
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
}
const { createRoot } = await import('react-dom/client');
// node --test runs src/App.test.js at the same time, and it starts a Vite server too. Two servers that
// rebuild one cache folder together can fail on Windows (EPERM), so this one uses its own folder.
const vite = await createViteServer({ cacheDir: 'node_modules/.vite-shared-project-test', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true }, appType: 'custom', logLevel: 'silent' });
const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
test.after(async () => {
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

// The real store and routes on a local port. restart() replaces the store, as when the server
// that runs the app restarts and loses its memory; advance(ms) moves the server's clock forward.
async function startServer(t) {
  let offset = 0;
  const now = () => Date.now() + offset;
  const quiet = { error() {}, warn() {}, info() {} };
  const newHandler = () => createSessionHandler({ store: createSessionStore({ now }), logger: quiet });
  let handler = newHandler();
  const server = createHttpServer((req, res) => handler(req, res, () => { res.writeHead(404); res.end(); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}`,
    restart() { handler = newHandler(); },
    advance(ms) { offset += ms; },
  };
}

// Answers window.confirm and records each question.
function answerConfirm(t, answer) {
  const asked = [];
  const original = window.confirm;
  window.confirm = message => {
    asked.push(message);
    return typeof answer === 'function' ? answer(message) : answer;
  };
  t.after(() => { window.confirm = original; });
  return asked;
}

// One device: its own part of the page, its own tab storage and its own sync client, with short
// intervals so that the tests run quickly. Setting net.down cuts this device's connection.
async function openDevice(t, server, name, options = {}) {
  const container = window.document.createElement('div');
  container.id = name;
  window.document.body.append(container);
  const root = createRoot(container);
  t.after(async () => {
    await act(async () => root.unmount());
    container.remove();
  });
  const net = { down: false };
  const storage = options.storage ?? memoryStorage();
  const fetch = (url, init) => net.down ? Promise.reject(new TypeError('fetch failed')) : httpFetch(url, init);
  const sharedOptions = { fetch, baseUrl: server.baseUrl, storage, pollIntervalMs: 25, saveDelayMs: 10, retryDelaysMs: [25, 50, 100], ...options };
  await act(async () => root.render(React.createElement(App, { sharedOptions })));

  const all = selector => [...container.querySelectorAll(selector)];
  const button = text => all('button').find(b => b.textContent.trim() === text);
  const click = async target => {
    const element = typeof target === 'string' ? button(target) : target;
    assert.ok(element, `${name} has no button "${target}"`);
    // Async, so that work a handler does after an await (such as Leave) is covered too.
    await act(async () => { element.click(); });
  };
  const type = async (element, value) => {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value').set;
    await act(async () => {
      setter.call(element, value);
      element.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
  };
  return {
    container, storage, net, all, button, click, type,
    text: () => container.textContent,
    status: () => container.querySelector('.autosave').textContent,
    nav: label => click(all('nav button').find(b => b.querySelector('strong').textContent === label)),
    tab: title => all('.activity-tabs button').find(b => b.textContent.includes(title)),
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

test('two members on separate devices share one project, and the project saved on each device is untouched', async t => {
  const server = await startServer(t);
  const local = createProject('Project on this device', 'Lee', 'Kim');
  local.preferences[0].coding = { category: 'limited', reason: 'kept locally' };
  window.localStorage.setItem(STORE_KEY, JSON.stringify(local));
  const localJson = window.localStorage.getItem(STORE_KEY);
  const asked = answerConfirm(t, true);

  // Member A starts a shared project from the top bar, next to the project on this device.
  const a = await openDevice(t, server, 'device-a');
  assert.match(a.text(), /Project on this device/);
  await a.click('Work on two devices');
  const [projectName, me, partner] = a.all('.session-card')[0].querySelectorAll('input');
  await a.type(projectName, 'Shared assignment');
  await a.type(me, 'Alex');
  await a.type(partner, 'Jamie');
  await a.click('Start shared project');
  const code = await waitFor(() => a.container.querySelector('.invite-code')?.textContent, 'the invite code');
  assert.match(code, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.match(a.text(), /SHARED PROJECT/);
  assert.match(a.text(), /Shared assignment/);
  assert.match(a.status(), /Synced · Alex/);
  assert.ok(!a.button('Reset'), 'Leave replaces Reset in a shared project');
  assert.ok(a.button('Leave shared project'));
  assert.match(a.text(), /Shared project kept in the server’s memory/);
  assert.equal(window.localStorage.getItem(STORE_KEY), localJson, 'starting a shared project leaves the local project alone');

  // Member B joins with the code; letter case does not matter.
  const b = await openDevice(t, server, 'device-b');
  await b.click('Work on two devices');
  await b.type(b.all('.session-card')[1].querySelector('input'), code.toLowerCase());
  await b.click('Join shared project');
  await waitFor(() => /Shared assignment/.test(b.text()), 'member B to open the project');
  assert.match(b.status(), /· Jamie/);
  assert.ok(!b.container.querySelector('.invite-code'), 'only the member who started the project sees the code');
  await waitFor(() => !a.container.querySelector('.invite-code'), 'the invite code to disappear once member B joined');

  // Only member A can change the rules and activities; member B sees them read-only.
  assert.equal(b.container.querySelector('textarea').readOnly, true);
  assert.equal(b.all('[aria-label^="Remove "]').length, 0);
  assert.ok(!b.container.querySelector('.add-row'), 'member B has no form to add activities');
  assert.match(b.text(), /Only Alex can change the assignment rules and activities/);
  assert.equal(a.container.querySelector('textarea').readOnly, false);
  await a.type(a.container.querySelector('textarea'), 'Submitted code must be written without AI.');
  await a.type(a.container.querySelector('.add-row input'), 'Data analysis');
  await a.click(a.container.querySelector('.add-row button[type="submit"]'));
  await waitFor(() => b.container.querySelector('textarea').value === 'Submitted code must be written without AI.'
    && /Data analysis/.test(b.text()), 'the rules and the new activity to reach member B');

  // Each member answers only for themselves, and both choose at the same time.
  for (const member of [a, b]) {
    await member.nav('Preferences');
    await member.click(member.tab('Writing code'));
  }
  const switches = [a, b].flatMap(member => member.all('.member-switch button'));
  assert.deepEqual(switches.map(button => button.disabled), [false, true, true, false]);
  assert.match(switches[0].textContent, /Alex \(you\)/);
  assert.match(switches[3].textContent, /Jamie \(you\)/);
  await act(async () => {
    a.container.querySelector('.question-box .choice.allowed').click();
    b.container.querySelector('.question-box .choice.not_allowed').click();
  });
  assert.ok(a.container.querySelector('.question-box .choice.allowed.selected'), 'member A sees their own answer');
  assert.ok(b.container.querySelector('.question-box .choice.not_allowed.selected'), 'member B sees their own answer');
  await b.type(b.container.querySelector('.question-box textarea'), 'I want to practise');
  // Member A cannot switch to member B's answers: the last activity leads to Compare instead.
  await a.click(a.tab('Data analysis'));
  assert.ok(!a.button('Switch to second member'), 'member A cannot switch to the other member');
  assert.ok(a.button('Compare choices'));

  // Both pages show both answers and the same result, without reloading.
  for (const member of [a, b]) {
    await member.nav('Compare');
    await waitFor(() => {
      const cells = member.row('Writing code').querySelectorAll('td');
      return cells[1].querySelector('.chip.allowed') && cells[2].querySelector('.chip.not_allowed')
        && /I want to practise/.test(cells[2].textContent) && /Discuss/.test(cells[3].textContent);
    }, `both answers and the Discuss result on ${member.container.id}`);
  }
  await waitFor(() => /Synced/.test(a.status()) && /Synced/.test(b.status()), 'both devices to finish saving');

  // Leaving asks first, then shows the project on this device again, unchanged.
  await a.click('Leave shared project');
  await waitFor(() => /Project on this device/.test(a.text()), 'the local project after leaving');
  assert.equal(asked.length, 1);
  assert.match(asked[0], /^Leave the shared project\? You will not be able to open it again from this tab\.$/);
  assert.match(a.status(), /Saved locally/);
  assert.equal(a.storage.getItem(SHARED_SESSION_KEY), null);
  assert.equal(window.localStorage.getItem(STORE_KEY), localJson, 'leaving the shared project leaves the local project alone');
  assert.match(b.text(), /Shared assignment/, 'the other member stays in the shared project');
});

test('an answer changed in another tab first is shown as a conflict that the member resolves', async t => {
  const server = await startServer(t);
  window.localStorage.removeItem(STORE_KEY);
  // This tab reads rarely, so it does not see the other tab's change before saving its own.
  const a = await openDevice(t, server, 'tab-1', { pollIntervalMs: 60000 });
  await a.click('Work on two devices');
  await a.click('Start shared project');
  await waitFor(() => /Synced/.test(a.status()), 'the shared project');

  // A second tab of the same member, as when a browser tab is duplicated with its session storage.
  const other = createSharedClient({ fetch: httpFetch, baseUrl: server.baseUrl, storage: memoryStorage({ [SHARED_SESSION_KEY]: a.storage.getItem(SHARED_SESSION_KEY) }), setTimeout: () => 0, clearTimeout() {} });
  t.after(() => other.stop());
  other.start();
  await other.settled();
  assert.equal(other.setPreference('coding', { category: 'allowed' }), true);
  await other.settled();

  await a.nav('Preferences');
  await a.click('Continue anyway');
  await a.click(a.tab('Writing code'));
  await a.click(a.container.querySelector('.question-box .choice.limited'));
  await waitFor(() => /Edit conflict/.test(a.status()), 'the conflict status');
  assert.match(a.text(), /Your answer for “Writing code” was changed in another tab or on another device before your edit was saved\./);
  assert.ok(a.container.querySelector('.question-box .choice.limited.selected'), 'the edit stays on screen');

  await a.click('Keep mine');
  await waitFor(() => /Synced/.test(a.status()), 'the kept edit to be saved');
  await other.refresh();
  assert.equal(other.getState().project.preferences[0].coding.category, 'limited');
});

test('leaving warns about edits that cannot be saved, and a member who cancels stays in the project', async t => {
  const server = await startServer(t);
  window.localStorage.removeItem(STORE_KEY);
  const answers = [false, true];
  const asked = answerConfirm(t, () => answers.shift());

  // Without a project on this device, the setup page offers a shared project too.
  const a = await openDevice(t, server, 'device-a');
  assert.match(a.text(), /Create your project/);
  await a.click('Work on two devices');
  await a.click('Close');
  assert.match(a.text(), /Create your project/);
  await a.click('Work on two devices');
  await a.click('Start shared project');
  await waitFor(() => /Synced/.test(a.status()), 'the shared project');
  await a.nav('Preferences');
  await a.click('Continue anyway');

  a.net.down = true;
  await a.click(a.container.querySelector('.question-box .choice.limited'));
  await waitFor(() => /Offline/.test(a.status()), 'the offline status');
  assert.match(a.text(), /Cannot reach the server\. Your edits stay on this page/);
  await a.click('Leave shared project');
  await waitFor(() => asked.length === 1, 'the question before leaving');
  assert.match(asked[0], /^Some of your edits are not saved yet and will be lost\. Leave the shared project\?/);
  assert.ok(a.button('Leave shared project'), 'cancelling keeps the member in the shared project');
  assert.ok(a.container.querySelector('.question-box .choice.limited.selected'), 'cancelling keeps the edit');

  a.net.down = false;
  await waitFor(() => /Synced/.test(a.status()), 'the edit to be saved after reconnecting');
  await a.click('Leave shared project');
  await waitFor(() => /Create your project/.test(a.text()), 'the setup page after leaving');
  assert.equal(asked.length, 2);
  assert.match(asked[1], /^Leave the shared project\?/, 'nothing is lost once the edit is saved');
});

test('a reloaded page reopens the shared project, and one the server no longer has can be left without a question', async t => {
  const server = await startServer(t);
  window.localStorage.setItem(STORE_KEY, JSON.stringify(createProject('Project on this device', 'Lee', 'Kim')));
  const asked = answerConfirm(t, true);
  const a = await openDevice(t, server, 'device-a');

  // Choosing a page in the menu closes the shared-project panel.
  await a.click('Work on two devices');
  await a.nav('Compare');
  assert.match(a.container.querySelector('h2').textContent, /See where you stand/);
  await a.click('Work on two devices');
  await a.click('Start shared project');
  await waitFor(() => /Synced/.test(a.status()), 'the shared project');

  // A reload keeps the tab storage, so the page opens the shared project again.
  const reloaded = await openDevice(t, server, 'device-a-reloaded', { storage: a.storage });
  await waitFor(() => /Synced · Student A/.test(reloaded.status()), 'the shared project after a reload');
  assert.match(reloaded.text(), /SHARED PROJECT/);

  server.restart();
  await waitFor(() => /Shared project unavailable/.test(a.status()), 'the unavailable status');
  assert.match(a.text(), /This shared project is no longer available\. It may have expired or the server may have restarted\. Choose “Leave shared project” to continue on this device\./);
  await a.click('Leave shared project');
  await waitFor(() => /Project on this device/.test(a.text()), 'the local project after leaving');
  assert.equal(asked.length, 0, 'the project is already gone, so Leave does not ask');
  assert.equal(a.storage.getItem(SHARED_SESSION_KEY), null);
});

test('member A is told when the invite code expires before member B joins', async t => {
  const server = await startServer(t);
  window.localStorage.removeItem(STORE_KEY);
  const a = await openDevice(t, server, 'device-a');
  await a.click('Work on two devices');
  await a.click('Start shared project');
  await waitFor(() => a.container.querySelector('.invite-code'), 'the invite code');
  assert.match(a.text(), /Give this code to Student B\. It works once and expires at \d{2}:\d{2}\s[AP]M\./);

  server.advance(60 * 60 * 1000);
  await waitFor(() => !a.container.querySelector('.invite-code'), 'the expired code to disappear');
  assert.match(a.text(), /Student B has not joined, and the invite code has expired\. To invite Student B, leave this shared project and start a new one\./);
});

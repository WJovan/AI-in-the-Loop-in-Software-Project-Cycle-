import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { createServer as createHttpServer, request } from 'node:http';
import React, { act } from 'react';
import { Window } from 'happy-dom';
import { createServer as createViteServer } from 'vite';
import { createProject } from './logic.js';
import { createSessionStore } from '../server/sessions.js';
import { createSessionHandler } from '../server/sessionHandler.js';

// The note that a shared AI-led project still needs the assignment rules before AI decisions can
// be requested. Copies of the app on one simulated page stand in for the two members' devices;
// each talks to the real shared-project routes on a local port. The setup is the same as in
// src/sharedProjectReload.test.js.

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
const vite = await createViteServer({ cacheDir: 'node_modules/.vite-shared-rules-test', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true }, appType: 'custom', logLevel: 'silent' });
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
  await page.click('Continue anyway');
  for (const [title, category] of answers) {
    await page.click(page.tab(title));
    await page.click(page.choice(category));
  }
}


const ACTIVITIES = ['Brainstorming', 'Writing code', 'Debugging', 'Final report'];
const NOTE_A = 'Enter the assignment rules in Project setup to request AI decisions.';
const NOTE_B = 'AI decisions can be requested once Alex enters the assignment rules in Project setup.';
const notes = page => page.all('.workspace-panel .shared-notice').map(n => n.textContent);
const decisionButtons = page => page.all('button').filter(b => b.textContent.trim() === 'Get AI decision');

test('both members are told who has to enter the missing assignment rules', async t => {
  window.localStorage.clear();
  const server = await startServer(t);
  const { a, b } = await pair(t, server);
  await answer(a, ACTIVITIES.map(title => [title, 'allowed']));
  await answer(b, ACTIVITIES.map(title => [title, 'limited']));

  await a.nav('Compare');
  await b.nav('Compare');
  await waitFor(() => !a.button('View AI decisions').disabled && !b.button('View AI decisions').disabled, 'every activity to have both answers');
  assert.deepEqual(notes(a), [NOTE_A]);
  assert.deepEqual(notes(b), [NOTE_B]);
  assert.equal(a.footer(), 'The model uses the assignment rules to decide each policy.');

  await a.nav('Agreement');
  await b.nav('Agreement');
  assert.deepEqual(notes(a), [NOTE_A]);
  assert.deepEqual(notes(b), [NOTE_B]);
  assert.equal(a.text().includes('to request a decision.'), false, 'the note replaces the one for a project on one device');
  assert.deepEqual(decisionButtons(a).map(button => button.disabled), [true, true, true, true]);
  assert.deepEqual(decisionButtons(b).map(button => button.disabled), [true, true, true, true]);

  await a.nav('Project setup');
  await a.type(a.container.querySelector('.workspace-panel textarea'), 'AI may explain debugging errors only.');
  await a.nav('Agreement');
  await waitFor(() => decisionButtons(b).length === 4 && decisionButtons(b).every(button => !button.disabled), "member B's buttons once the rules arrive");
  assert.deepEqual(notes(b), []);
  assert.deepEqual(notes(a), []);
  assert.equal(decisionButtons(a).every(button => !button.disabled), true);
  await b.nav('Compare');
  assert.deepEqual(notes(b), []);
});

test('a project saved only on this device keeps its own note about missing rules', async t => {
  const project = { ...createProject('Project on this device', 'Lee', 'Kim'), decisionMode: 'ai', rules: '' };
  for (const activity of project.activities) {
    project.preferences[0][activity.id] = { category: 'allowed', reason: '' };
    project.preferences[1][activity.id] = { category: 'limited', reason: '' };
  }
  window.localStorage.clear();
  window.localStorage.setItem(STORE_KEY, JSON.stringify(project));
  const server = await startServer(t);
  const page = await openDevice(t, server, 'device-only');
  await page.nav('Compare');
  await page.click('Continue anyway');
  assert.deepEqual(notes(page), []);
  await page.nav('Agreement');
  assert.deepEqual(notes(page), []);
  assert.equal(page.text().includes('Enter the assignment rules in Project setup to request a decision.'), true);
  assert.equal(decisionButtons(page).every(button => button.disabled), true);
});

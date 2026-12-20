import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Window } from 'happy-dom';
import { createServer } from 'vite';
import { createProject, getComparison } from './logic.js';

test('local batch confirms cost, skips saved decisions, stops, resumes and retries failures only', async t => {
  const vite = await createServer({ cacheDir: 'node_modules/.vite-batch-test', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true } });
  t.after(() => vite.close());
  const { default: Board } = await vite.ssrLoadModule('/src/DecisionBoard.jsx');
  const window = new Window({ url: 'http://localhost' });
  const { document } = window;
  const originalFetch = globalThis.fetch;
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(document.body);
  t.after(async () => {
    await act(() => root.unmount());
    await window.happyDOM.close();
    globalThis.fetch = originalFetch;
    for (const key of ['window', 'document', 'IS_REACT_ACT_ENVIRONMENT']) delete globalThis[key];
  });
  const project = createProject();
  project.rules = 'No AI';
  const result = { category: 'not_allowed', explanation: 'Write independently.', evidence: project.rules };
  project.agreement.brainstorm = result;
  project.preferences = project.members.map(() => Object.fromEntries(project.activities.map(a => [a.id, { category: 'allowed' }])));
  function LocalBoard() {
    const [value, setProject] = useState(project);
    return React.createElement(Board, { project: value, setProject, rows: getComparison(value) });
  }
  const calls = [];
  globalThis.fetch = (url, init) => new Promise(resolve => {
    calls.push({ id: JSON.parse(init.body).activity.id, resolve });
  });
  const settle = (index, status = 200, data = result) => act(async () => {
    calls[index].resolve(Response.json(data, { status }));
  });
  const button = label => [...document.querySelectorAll('button')].find(b => b.textContent === label);
  const click = label => act(async () => { button(label).click(); });
  const start = 'Generate all decisions';
  await act(() => root.render(React.createElement(LocalBoard)));
  window.confirm = text => { assert.match(text, /3 provider requests/); return false; };
  await click(start);
  assert.equal(calls.length, 0);
  window.confirm = () => true;
  await click(start);
  assert.deepEqual(calls.map(c => c.id), ['coding']);
  assert.ok(button('Get AI decision').disabled);
  await click('Stop after current activity');
  await settle(0);
  assert.equal(calls.length, 1);
  await click(start);
  await settle(1, 429, { error: 'Quota' });
  assert.equal(calls.length, 2);
  await click('Retry failed decisions (1)');
  await settle(2, 502, { error: 'Bad output' });
  assert.equal(calls.length, 3);
  await click(start);
  await settle(3, 502, { error: 'Bad output' });
  await settle(4);
  assert.ok(button('Export .txt').disabled);
  await click('Retry failed decisions (1)');
  await settle(5);
  assert.deepEqual(calls.map(c => c.id), ['coding', 'debug', 'debug', 'debug', 'report', 'debug']);
  assert.equal(button('Export .txt').disabled, false);
  assert.ok(button(start).disabled);
});

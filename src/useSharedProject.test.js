import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Window } from 'happy-dom';
import { createProject } from './logic.js';
import { SHARED_SESSION_KEY } from './sharedClient.js';
import { useSharedProject } from './useSharedProject.js';

// Timers that move only when the test calls run(ms).
function fakeTimers() {
  let time = 0;
  let nextId = 1;
  const timers = new Map();
  return {
    setTimeout: (callback, delay = 0) => {
      const id = nextId++;
      timers.set(id, { at: time + delay, callback });
      return id;
    },
    clearTimeout: id => { timers.delete(id); },
    run(ms) {
      const end = time + ms;
      for (;;) {
        let next = null;
        for (const [id, timer] of timers) if (timer.at <= end && (!next || timer.at < next.timer.at)) next = { id, timer };
        if (!next) break;
        timers.delete(next.id);
        time = next.timer.at;
        next.timer.callback();
      }
      time = end;
    },
  };
}

test('the shared project hook reads once under StrictMode, pauses while hidden and stops after unmount', async t => {
  const window = new Window({ url: 'http://localhost' });
  const globals = { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true };
  const saved = Object.fromEntries(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  const root = createRoot(window.document.body);
  t.after(async () => {
    await window.happyDOM.close();
    for (const [key, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });

  const snapshot = {
    sessionId: 'shared-1', revision: 3, seat: 1, joined: [true, true], invite: null,
    project: { ...createProject('Group Project', 'Alex', 'Jamie'), decisionMode: 'ai', rules: '' },
    fieldRevisions: { rules: 0 }, pendingDecision: null, decisionErrors: {},
  };
  const requests = [];
  const fetch = async (url, init) => {
    requests.push(`${init.method} ${url}`);
    return url.includes('since=') ? new Response(null, { status: 204 }) : Response.json(snapshot);
  };
  const items = new Map([[SHARED_SESSION_KEY, JSON.stringify({ sessionId: 'shared-1', seat: 1, token: 'member-token' })]]);
  const storage = { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, value), removeItem: key => items.delete(key) };
  const timers = fakeTimers();
  function Probe() {
    const shared = useSharedProject({ fetch, storage, setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout });
    return React.createElement('p', null, `${shared.status} ${shared.project?.name ?? ''}`);
  }
  const settle = () => act(async () => { await new Promise(resolve => setImmediate(resolve)); });
  const setVisibility = async value => {
    Object.defineProperty(window.document, 'visibilityState', { configurable: true, get: () => value });
    await act(async () => { window.document.dispatchEvent(new window.Event('visibilitychange')); });
    await settle();
  };

  await act(async () => { root.render(React.createElement(React.StrictMode, null, React.createElement(Probe))); });
  await settle();
  assert.equal(window.document.body.textContent, 'synced Group Project');
  assert.deepEqual(requests, ['GET /api/sessions/shared-1'], 'StrictMode running the effect twice does not start a second read');
  timers.run(1000);
  await settle();
  assert.deepEqual(requests.slice(1), ['GET /api/sessions/shared-1?since=3']);

  await setVisibility('hidden');
  timers.run(5000);
  await settle();
  assert.equal(requests.length, 2, 'no polling while the page is hidden');
  await setVisibility('visible');
  assert.equal(requests.length, 3, 'reads at once when the page is shown again');
  await act(async () => { window.dispatchEvent(new window.Event('online')); });
  await settle();
  assert.equal(requests.length, 4, 'reads at once when the browser is back online');

  await act(async () => { root.unmount(); });
  timers.run(5000);
  await settle();
  assert.equal(requests.length, 4, 'no polling after the component unmounts');
});

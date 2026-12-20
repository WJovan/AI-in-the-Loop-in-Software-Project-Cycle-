import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Window } from 'happy-dom';
import { createServer } from 'vite';
import { createProject } from './logic.js';

test('setup warns before leaving without rules and preserves the chosen destination', async t => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true } });
  t.after(() => vite.close());
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
  const window = new Window({ url: 'http://localhost' });
  const { document, localStorage } = window;
  Object.assign(globalThis, { window, document, localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(document.body);
  t.after(async () => {
    await act(() => root.unmount());
    await window.happyDOM.close();
    for (const key of ['window', 'document', 'localStorage', 'IS_REACT_ACT_ENVIRONMENT']) delete globalThis[key];
  });
  const click = name => act(() => [...document.querySelectorAll('button')]
    .find(b => b.textContent.trim().startsWith(name)).click());
  const load = async rules => {
    const project = { ...createProject(), decisionMode: 'ai', rules };
    localStorage.setItem('group09-ai-boundary-board-v1', JSON.stringify(project));
    await act(() => root.render(React.createElement(App, { key: rules })));
  };

  await load('');
  await click('Set preferences');
  assert.ok(document.querySelector('dialog[open]'));
  await click('Add rules now');
  assert.equal(document.activeElement.id, 'assignment-rules');
  await click('Set preferences');
  await click('Continue anyway');
  assert.ok(document.querySelector('.question-box'));

  await load('   ');
  await act(() => document.querySelectorAll('nav button')[2].click());
  assert.ok(document.querySelector('dialog[open]'));
  await click('Continue anyway');
  assert.ok(document.querySelector('.comparison-summary'));

  await load('AI may explain errors.');
  assert.match(document.querySelector('.rules-meta').textContent, /22 \/ 8,000/);
  await click('Set preferences');
  assert.ok(document.querySelector('.question-box'));
  assert.equal(document.querySelector('dialog'), null);
});

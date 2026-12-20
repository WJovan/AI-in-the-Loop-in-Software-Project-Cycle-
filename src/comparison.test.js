import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Window } from 'happy-dom';
import { createServer } from 'vite';
import { createProject } from './logic.js';

test('Compare filters keep team totals, activity indexes and decision eligibility intact', async t => {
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
  const project = { ...createProject('Course', 'Alex', 'Jamie'), decisionMode: 'ai', rules: 'Example rules' };
  const render = async key => {
    localStorage.setItem('group09-ai-boundary-board-v1', JSON.stringify(project));
    await act(() => root.render(React.createElement(App, { key })));
    await act(() => document.querySelectorAll('nav button')[2].click());
  };
  const button = label => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === label);
  const click = label => act(() => button(label).click());
  const titles = () => [...document.querySelectorAll('.compare-table tbody strong')].map(el => el.textContent);
  const rates = () => document.querySelector('.comparison-rates').textContent;
  await render('empty');
  assert.match(rates(), /once both members/);
  await click('Aligned (0)');
  assert.match(document.querySelector('.empty-message').textContent, /No activities/);

  project.preferences = [
    { brainstorm: { category: 'allowed' }, coding: { category: 'limited' }, debug: { category: 'not_allowed' } },
    { brainstorm: { category: 'allowed' }, coding: { category: 'allowed' }, debug: { category: 'allowed' } },
  ];
  await render('partial');
  assert.match(rates(), /33.3% agree and 66.7% disagree/);
  await click('Incomplete (1)');
  assert.deepEqual(titles(), ['Final report']);
  await click('Aligned (1)');
  assert.deepEqual(titles(), ['Brainstorming']);
  await click('All activities (4)');
  assert.equal(titles().length, 4);
  await click('Disagreements (2)');
  assert.deepEqual(titles(), ['Writing code', 'Debugging']);
  assert.equal(button('View AI decisions').disabled, true);
  assert.match(rates(), /33.3% agree and 66.7% disagree/);
  assert.deepEqual([...document.querySelectorAll('.result')].map(el => el.textContent.trim()),
    ['Discuss · Moderate', 'Discuss · Major']);
  await act(() => document.querySelectorAll('.edit-answer')[1].click());
  assert.equal(document.querySelector('.question-box h3').textContent, 'Debugging');
  assert.ok(document.querySelector('.choice.not_allowed.selected'));
  await act(() => document.querySelector('.choice.allowed').click());
  await act(() => document.querySelectorAll('nav button')[2].click());
  assert.match(rates(), /66.7% agree and 33.3% disagree/);
});

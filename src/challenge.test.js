import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act, useState } from 'react';
import { createServer } from 'vite';
import { Window } from 'happy-dom';
import { createProject, getComparison, getAgreementText } from './logic.js';

test('local review retains the prior answer on failure, records changes and stops after two reviews', async t => {
  const server = await createServer({ cacheDir: 'node_modules/.vite-review-test', server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true } });
  const window = new Window({ url: 'http://localhost' });
  const { document } = window;
  const original = globalThis.fetch;
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true });
  const { createRoot } = await import('react-dom/client');
  const root = createRoot(document.body);
  t.after(async () => {
    await act(() => root.unmount());
    await server.close();
    await window.happyDOM.close();
    globalThis.fetch = original;
    for (const key of ['window', 'document', 'IS_REACT_ACT_ENVIRONMENT']) delete globalThis[key];
  });
  const { default: Board } = await server.ssrLoadModule('/src/DecisionBoard.jsx');
  const rules = 'AI may explain errors but cannot write fixes.';
  const prior = { category: 'not_allowed', evidence: 'cannot write fixes', explanation: 'No fixes.', recommendations: [] };
  const revised = { category: 'limited', evidence: rules, explanation: 'Explanation is permitted.', recommendations: ['Ask about errors.'] };
  const project = { ...createProject(), decisionMode: 'ai', rules, agreement: { debug: prior } };
  project.activities = project.activities.filter(a => a.id === 'debug');
  project.preferences = project.members.map(() => ({ debug: { category: 'allowed' } }));
  let saved;
  function Local() {
    const [value, setProject] = useState(project);
    saved = value;
    return React.createElement(Board, { project: value, rows: getComparison(value), setProject });
  }
  const calls = [];
  globalThis.fetch = async (_, init) => {
    calls.push(JSON.parse(init.body));
    if (calls.length === 1) return Response.json({ error: 'Offline' }, { status: 502 });
    return Response.json(revised);
  };
  const find = selector => document.querySelector(selector);
  const click = element => act(async () => { element.click(); });
  const submit = () => find('button[type=submit]');
  const fill = async () => {
    await click([...document.querySelectorAll('summary')].find(el => el.textContent.includes('Challenge decision')));
    await act(async () => {
      const select = document.querySelectorAll('select')[1];
      select.selectedIndex = 1;
      select.dispatchEvent(new window.Event('change', { bubbles: true }));
    });
    assert.ok(submit().disabled);
    await act(async () => {
      const field = find('textarea');
      Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set.call(field, 'Check the exception.');
      field.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    assert.equal(submit().disabled, false);
  };
  await act(() => root.render(React.createElement(Local)));
  await fill();
  await click(submit());
  assert.match(find('[role=alert]').textContent, /Offline/);
  assert.deepEqual(saved.agreement.debug, prior);
  await click(submit());
  assert.match(document.body.textContent, /Changed from AI Not Allowed to AI Limited/);
  assert.deepEqual(calls[1].review.previous, prior);
  await fill();
  await click(submit());
  assert.match(document.body.textContent, /Category unchanged/);
  assert.match(document.body.textContent, /Both reviews used/);
  assert.equal(saved.agreement.debug.history.length, 2);
  assert.deepEqual(calls[2].review.previous, revised);
  assert.match(getAgreementText(saved).join('\n'), /Debugging: AI Limited/);
  assert.doesNotMatch(getAgreementText(saved).join('\n'), /Check the exception/);
});

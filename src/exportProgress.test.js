import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Window } from 'happy-dom';
import { createServer } from 'vite';

test('export guidance reflects current decisions, including after edits', async t => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true } });
  t.after(() => server.close());
  const { default: Board } = await server.ssrLoadModule('/src/DecisionBoard.jsx');
  const window = new Window();
  t.after(() => window.happyDOM.close());
  const { document } = window;
  function check(rows, enabled, message) {
    document.body.innerHTML = renderToStaticMarkup(React.createElement(Board, { project: { rules: 'Example' }, rows }));
    const button = document.querySelector('button[aria-describedby="export-status"]');
    assert.equal(button.disabled, !enabled);
    assert.match(document.getElementById('export-status').textContent, message);
  }
  const coding = { activity: { id: 'code', title: 'Coding' }, complete: true };
  const review = { activity: { id: 'review', title: 'Review' }, complete: true };
  const decided = { ...coding, final: { category: 'not_allowed' } };
  check([], false, /Add an activity/);
  check([coding, review], false, /0 of 2.*for Coding, Review/);
  check([decided, review], false, /1 of 2.*for Review/);
  check([decided, { ...review, final: { category: 'needs_clarification' } }], true, /2 of 2.*Ready to export/);
  check([decided, review], false, /1 of 2.*for Review/);
});

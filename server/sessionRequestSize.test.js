import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { createSessionStore, SESSION_LIMITS } from './sessions.js';
import { createSessionHandler } from './sessionHandler.js';

// The page and the store allow assignment rules of up to 8,000 characters, so a change (PATCH) of
// that length must fit in the request size limit of the HTTP routes, whichever characters it uses.

async function startServer(t, options = {}) {
  const store = createSessionStore();
  const handler = createSessionHandler({ store, logger: { info() {}, error() {} }, ...options });
  const server = createServer((req, res) => handler(req, res, () => { res.writeHead(404); res.end(); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (path, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const req = request(`${base}${path}`, { method, headers }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null });
      });
    });
    // A server that refuses a large body may answer before reading all of it.
    req.on('error', error => (error.code === 'EPIPE' || error.code === 'ECONNRESET' ? null : reject(error)));
    req.end(body);
  });
  const { sessionId, token } = store.create({ name: 'Group 09', members: ['Alex', 'Jamie'] });
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  const setRules = (rules, base) => call(`/api/sessions/${sessionId}`, { method: 'PATCH', headers, body: JSON.stringify({ op: { type: 'setRules', rules, base } }) });
  return { call, setRules, sessionId, headers };
}

test('assignment rules of the full allowed length can be saved, whichever characters they use', { timeout: 10000 }, async t => {
  const { call, setRules, sessionId, headers } = await startServer(t);
  const samples = [
    ['English text', 'x'],
    ['Chinese text', '規'],
    ['quotation marks, escaped in JSON', '"'],
    ['control characters, the longest in JSON', '\u0001'],
  ];
  let base = 0;
  for (const [name, character] of samples) {
    const rules = character.repeat(SESSION_LIMITS.rules);
    const response = await setRules(rules, base);
    assert.equal(response.status, 200, name);
    assert.equal(response.body.project.rules, rules, name);
    base = response.body.fieldRevisions.rules;
  }
  const read = await call(`/api/sessions/${sessionId}`, { headers });
  assert.equal(read.body.project.rules, '\u0001'.repeat(SESSION_LIMITS.rules));
});

test('rules that are too long and oversized changes are still refused', { timeout: 10000 }, async t => {
  const { call, setRules, headers } = await startServer(t);
  const tooLong = await setRules('x'.repeat(SESSION_LIMITS.rules + 1), 0);
  assert.equal(tooLong.status, 400, 'the store still counts the characters');
  const oversized = await call(`/api/sessions/missing`, { method: 'PATCH', headers, body: JSON.stringify({ op: { type: 'setRules', rules: 'x'.repeat(65536), base: 0 } }) });
  assert.equal(oversized.status, 413, 'a change larger than 64 KB is refused before it is read');
});

test('requests other than changes keep the smaller size limit', { timeout: 10000 }, async t => {
  const { call } = await startServer(t);
  const body = JSON.stringify({ name: 'x'.repeat(16384), members: ['A', 'B'] });
  const response = await call('/api/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  assert.equal(response.status, 413);
});

test('the change limit can be set when the handler is created', { timeout: 10000 }, async t => {
  const { setRules } = await startServer(t, { maxEditBytes: 1024 });
  assert.equal((await setRules('x'.repeat(900), 0)).status, 200);
  assert.equal((await setRules('x'.repeat(1100), 1)).status, 413);
});

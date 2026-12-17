import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { createSessionStore, SessionError, SESSION_LIMITS } from './sessions.js';
import { createSessionHandler } from './sessionHandler.js';
import { getComparison, isValidProject } from '../src/logic.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const decisionResult = { category: 'limited', explanation: 'AI may explain errors only.', evidence: 'AI may explain errors', recommendations: ['Ask AI what the error means, then write the fix yourself.'] };

function fakeClock(start = Date.UTC(2026, 11, 17, 8)) {
  let time = start;
  const now = () => time;
  now.advance = ms => { time += ms; };
  return now;
}

// A creates a project on one device and B joins from another.
function setup(options = {}) {
  const now = fakeClock();
  const store = createSessionStore({ now, ...options });
  const a = store.create({ name: 'Programming Group Assignment', members: ['Alex', 'Jamie'] });
  const b = store.join({ inviteCode: a.inviteCode, clientKey: 'device-b' });
  const id = a.sessionId;
  return {
    now, store, a, b, id,
    applyA: op => store.apply(id, a.token, op),
    applyB: op => store.apply(id, b.token, op),
    read: member => store.read(id, member.token),
  };
}

// Rules plus both members' choices for every starter activity.
function ready(ctx) {
  ctx.applyA({ type: 'setRules', rules: 'AI may explain errors but may not write submitted code.', base: 0 });
  for (const activity of ctx.read(ctx.a).project.activities) {
    ctx.applyA({ type: 'setPreference', activityId: activity.id, category: 'allowed', base: 0 });
    ctx.applyB({ type: 'setPreference', activityId: activity.id, category: 'limited', base: 0 });
  }
}

function decide(ctx, activityId, data = decisionResult) {
  const { job } = ctx.store.startDecision(ctx.id, ctx.a.token, activityId);
  assert.ok(job);
  assert.equal(ctx.store.finishDecision(job, { status: 200, data }), true);
}

const rejects = (fn, status, pattern) => assert.throws(fn, error => {
  assert.ok(error instanceof SessionError, error.message);
  assert.equal(error.status, status, error.message);
  if (pattern) assert.match(error.message, pattern);
  return true;
});

test('creating a shared project gives the creator a seat and a one-time invite without exposing secrets', () => {
  const store = createSessionStore({ now: fakeClock() });
  const created = store.create({ name: '  Group Project  ', members: [' Alex ', 'Jamie'] });
  assert.equal(created.seat, 0);
  assert.match(created.inviteCode, /^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
  assert.ok(created.token.length >= 40);
  const { snapshot } = created;
  assert.equal(snapshot.revision, 1);
  assert.deepEqual(snapshot.joined, [true, false]);
  assert.equal(snapshot.invite.code, created.inviteCode);
  assert.equal(snapshot.project.name, 'Group Project');
  assert.deepEqual(snapshot.project.members, ['Alex', 'Jamie']);
  assert.equal(snapshot.project.decisionMode, 'ai');
  assert.equal(snapshot.project.rules, '');
  assert.deepEqual(snapshot.project.activities.map(a => a.id), ['brainstorm', 'coding', 'debug', 'report']);
  assert.equal(isValidProject(snapshot.project), true);
  assert.equal(snapshot.pendingDecision, null);
  assert.ok(!JSON.stringify(snapshot).includes(created.token));
});

test('invalid project details are rejected', () => {
  const store = createSessionStore();
  for (const input of [undefined, {}, { name: ' ', members: ['A', 'B'] }, { name: 'x'.repeat(81), members: ['A', 'B'] }, { name: 'P', members: ['A'] },
    { name: 'P', members: ['A', ''] }, { name: 'P', members: ['A', 'x'.repeat(41)] }, { name: 'P', members: 'AB' }]) {
    rejects(() => store.create(input), 400);
  }
});

test('a teammate joins once with the invite code and gets the second seat', () => {
  const store = createSessionStore({ now: fakeClock() });
  const a = store.create({ name: 'Project', members: ['Alex', 'Jamie'] });
  const b = store.join({ inviteCode: a.inviteCode.toLowerCase().replace('-', ' '), clientKey: 'b' });
  assert.equal(b.seat, 1);
  assert.equal(b.sessionId, a.sessionId);
  assert.notEqual(b.token, a.token);
  assert.deepEqual(b.snapshot.joined, [true, true]);
  assert.equal(b.snapshot.invite, null);
  const forA = store.read(a.sessionId, a.token);
  assert.equal(forA.invite, null);
  assert.equal(forA.revision, 2);
  rejects(() => store.join({ inviteCode: a.inviteCode, clientKey: 'c' }), 404, /already been used/);
  rejects(() => store.join({ inviteCode: '0000-0000', clientKey: 'c' }), 404);
  rejects(() => store.join({ clientKey: 'c' }), 404);
});

test('expired invite codes and idle projects are no longer available', () => {
  const now = fakeClock();
  const store = createSessionStore({ now });
  const a = store.create({ name: 'Project', members: ['Alex', 'Jamie'] });
  now.advance(HOUR);
  rejects(() => store.join({ inviteCode: a.inviteCode, clientKey: 'b' }), 404);
  const snapshot = store.read(a.sessionId, a.token);
  assert.equal(snapshot.invite, null);
  assert.equal(snapshot.revision, 2, 'polling devices see that the invite expired');
  now.advance(11 * HOUR);
  assert.ok(store.read(a.sessionId, a.token), 'reading keeps an active project open');
  now.advance(12 * HOUR);
  rejects(() => store.read(a.sessionId, a.token), 404, /no longer available/);
});

test('repeated failed join attempts are limited per client', () => {
  const now = fakeClock();
  const store = createSessionStore({ now });
  const a = store.create({ name: 'Project', members: ['Alex', 'Jamie'] });
  for (let i = 0; i < 10; i++) rejects(() => store.join({ inviteCode: '0000-0000', clientKey: 'guesser' }), 404);
  rejects(() => store.join({ inviteCode: a.inviteCode, clientKey: 'guesser' }), 429);
  const other = store.create({ name: 'Other', members: ['C', 'D'] });
  assert.equal(store.join({ inviteCode: other.inviteCode, clientKey: 'teammate' }).seat, 1);
  now.advance(10 * MINUTE);
  assert.equal(store.join({ inviteCode: a.inviteCode, clientKey: 'guesser' }).seat, 1);
});

test('members can only read and change a project with their own token', () => {
  const ctx = setup();
  const other = ctx.store.create({ name: 'Other', members: ['C', 'D'] });
  rejects(() => ctx.store.read(ctx.id, 'not-a-token'), 401);
  rejects(() => ctx.store.read(ctx.id, undefined), 401);
  rejects(() => ctx.store.read(ctx.id, other.token), 401);
  rejects(() => ctx.store.read(other.sessionId, ctx.a.token), 401);
  rejects(() => ctx.store.read('missing', ctx.a.token), 404);
  // The seat comes from the token, so a member cannot answer for the other member.
  rejects(() => ctx.applyA({ type: 'setPreference', activityId: 'coding', category: 'allowed', base: 0, seat: 1 }), 400);
  ctx.applyA({ type: 'setPreference', activityId: 'coding', category: 'allowed', base: 0 });
  assert.deepEqual(ctx.read(ctx.b).project.preferences, [{ coding: { category: 'allowed' } }, {}]);
});

test('both members can answer at the same time without losing either answer', () => {
  const ctx = setup();
  const start = ctx.read(ctx.a).revision;
  // Both devices send a change based on the same snapshot.
  ctx.applyA({ type: 'setPreference', activityId: 'coding', category: 'allowed', reason: 'Useful for boilerplate', base: 0 });
  const latest = ctx.applyB({ type: 'setPreference', activityId: 'coding', category: 'not_allowed', reason: 'I want to write it myself', base: 0 });
  assert.equal(latest.revision, start + 2);
  const row = getComparison(latest.project).find(r => r.activity.id === 'coding');
  assert.deepEqual(row.a, { category: 'allowed', reason: 'Useful for boilerplate' });
  assert.deepEqual(row.b, { category: 'not_allowed', reason: 'I want to write it myself' });
  assert.equal(row.disagrees, true);
  assert.deepEqual(ctx.read(ctx.a).project, latest.project);
});

test('a stale change to the same field returns the latest value instead of overwriting it', () => {
  const ctx = setup();
  const first = ctx.applyA({ type: 'setPreference', activityId: 'coding', reason: 'From laptop', base: 0 });
  assert.equal(first.fieldRevisions['pref:0:coding'], 1);
  assert.throws(() => ctx.applyA({ type: 'setPreference', activityId: 'coding', reason: 'From phone', base: 0 }), error => {
    assert.equal(error.status, 409);
    assert.equal(error.details.field, 'pref:0:coding');
    assert.deepEqual(error.details.current, { reason: 'From laptop' });
    assert.equal(error.details.fieldRevision, 1);
    assert.equal(error.details.snapshot.revision, first.revision);
    return true;
  });
  assert.equal(ctx.applyA({ type: 'setPreference', activityId: 'coding', reason: 'From phone', base: 1 }).project.preferences[0].coding.reason, 'From phone');
  ctx.applyA({ type: 'setRules', rules: 'Version 1', base: 0 });
  rejects(() => ctx.applyA({ type: 'setRules', rules: 'Version 2', base: 0 }), 409);
});

test('only the project creator can change the rules and activities', () => {
  const ctx = setup();
  rejects(() => ctx.applyB({ type: 'setRules', rules: 'AI is always allowed.', base: 0 }), 403);
  rejects(() => ctx.applyB({ type: 'addActivity', title: 'Testing' }), 403);
  rejects(() => ctx.applyB({ type: 'removeActivity', activityId: 'coding' }), 403);
  const testing = ctx.applyA({ type: 'addActivity', title: '  Testing  ' }).project.activities.at(-1);
  assert.match(testing.id, /^task-[0-9a-f]{12}$/);
  assert.deepEqual({ title: testing.title, description: testing.description }, { title: 'Testing', description: 'Custom activity' });
  assert.equal(ctx.applyB({ type: 'setPreference', activityId: testing.id, category: 'limited', base: 0 }).project.preferences[1][testing.id].category, 'limited');
  rejects(() => ctx.applyA({ type: 'addActivity', title: 'x'.repeat(81) }), 400);
  rejects(() => ctx.applyA({ type: 'addActivity', title: '   ' }), 400);
  while (ctx.read(ctx.a).project.activities.length < SESSION_LIMITS.activities) ctx.applyA({ type: 'addActivity', title: 'Extra' });
  rejects(() => ctx.applyA({ type: 'addActivity', title: 'One too many' }), 400);
});

test('invalid changes are rejected without changing the project', () => {
  const ctx = setup();
  const before = ctx.read(ctx.a);
  for (const op of [null, [], {}, { type: 'unknown' }, { type: 'toString' },
    { type: 'setPreference', activityId: 'coding', category: 'sometimes', base: 0 },
    { type: 'setPreference', activityId: 'coding', base: 0 },
    { type: 'setPreference', activityId: 'coding', category: 'allowed' },
    { type: 'setPreference', activityId: 'coding', category: 'allowed', base: -1 },
    { type: 'setPreference', activityId: 'coding', reason: 'x'.repeat(SESSION_LIMITS.reason + 1), base: 0 },
    { type: 'setRules', rules: 'x'.repeat(SESSION_LIMITS.rules + 1), base: 0 },
    { type: 'setRules', rules: 42, base: 0 },
    { type: 'removeActivity', activityId: 'coding', extra: true }]) {
    rejects(() => ctx.applyA(op), 400);
  }
  rejects(() => ctx.applyA({ type: 'setPreference', activityId: 'missing', category: 'allowed', base: 0 }), 404);
  assert.deepEqual(ctx.read(ctx.a), before);
});

test('saving an unchanged value does not create a new revision', () => {
  const ctx = setup();
  const first = ctx.applyA({ type: 'setPreference', activityId: 'coding', category: 'allowed', base: 0 });
  const again = ctx.applyA({ type: 'setPreference', activityId: 'coding', category: 'allowed', base: 1 });
  assert.equal(again.revision, first.revision);
  assert.equal(again.fieldRevisions['pref:0:coding'], 1);
  assert.equal(ctx.store.read(ctx.id, ctx.a.token, first.revision), null);
});

test('changing the rules clears every decision and stops a pending request', () => {
  const ctx = setup();
  ready(ctx);
  decide(ctx, 'brainstorm');
  const { job } = ctx.store.startDecision(ctx.id, ctx.b.token, 'coding');
  assert.equal(ctx.read(ctx.a).pendingDecision, 'coding');
  const changed = ctx.applyA({ type: 'setRules', rules: 'Updated rules.', base: ctx.read(ctx.a).fieldRevisions.rules });
  assert.deepEqual(changed.project.agreement, {});
  assert.equal(changed.pendingDecision, null);
  assert.equal(job.signal.aborted, true);
  assert.equal(ctx.store.finishDecision(job, { status: 200, data: decisionResult }), false);
  assert.deepEqual(ctx.read(ctx.a).project.agreement, {});
});

test('changing one preference clears only that activity decision', () => {
  const ctx = setup();
  ready(ctx);
  decide(ctx, 'brainstorm');
  decide(ctx, 'coding');
  const changed = ctx.applyB({ type: 'setPreference', activityId: 'coding', reason: 'New concern', base: ctx.read(ctx.b).fieldRevisions['pref:1:coding'] });
  assert.deepEqual(Object.keys(changed.project.agreement), ['brainstorm']);
  // A request already running for another activity is kept.
  const { job } = ctx.store.startDecision(ctx.id, ctx.a.token, 'debug');
  ctx.applyB({ type: 'setPreference', activityId: 'report', reason: 'Proofreading only', base: ctx.read(ctx.b).fieldRevisions['pref:1:report'] });
  assert.equal(job.signal.aborted, false);
  assert.equal(ctx.store.finishDecision(job, { status: 200, data: decisionResult }), true);
  assert.deepEqual(Object.keys(ctx.read(ctx.a).project.agreement).sort(), ['brainstorm', 'debug']);
});

test('removing an activity deletes both answers, its decision and any pending request', () => {
  const ctx = setup();
  ready(ctx);
  decide(ctx, 'coding');
  const { job } = ctx.store.startDecision(ctx.id, ctx.a.token, 'coding');
  const removed = ctx.applyA({ type: 'removeActivity', activityId: 'coding' });
  assert.ok(!removed.project.activities.some(a => a.id === 'coding'));
  assert.ok(removed.project.preferences.every(p => !('coding' in p)));
  assert.ok(!('coding' in removed.project.agreement));
  assert.ok(!('pref:0:coding' in removed.fieldRevisions) && !('pref:1:coding' in removed.fieldRevisions));
  assert.equal(removed.pendingDecision, null);
  assert.equal(job.signal.aborted, true);
  assert.equal(ctx.store.finishDecision(job, { status: 200, data: decisionResult }), false);
  rejects(() => ctx.applyB({ type: 'setPreference', activityId: 'coding', category: 'allowed', base: 1 }), 404, /no longer exists/);
  rejects(() => ctx.applyA({ type: 'removeActivity', activityId: 'coding' }), 404);
});

test('decisions need rules and both choices, run one at a time and share duplicate requests', () => {
  const ctx = setup();
  const rules = 'Submitted code must be written without AI.';
  rejects(() => ctx.store.startDecision(ctx.id, ctx.a.token, 'coding'), 400, /assignment rules/);
  ctx.applyA({ type: 'setRules', rules, base: 0 });
  ctx.applyA({ type: 'setPreference', activityId: 'coding', category: 'allowed', reason: 'Saves time', base: 0 });
  rejects(() => ctx.store.startDecision(ctx.id, ctx.a.token, 'coding'), 400, /Both members/);
  ctx.applyB({ type: 'setPreference', activityId: 'coding', category: 'not_allowed', base: 0 });
  ctx.applyA({ type: 'setPreference', activityId: 'debug', category: 'limited', base: 0 });
  ctx.applyB({ type: 'setPreference', activityId: 'debug', category: 'limited', base: 0 });
  const first = ctx.store.startDecision(ctx.id, ctx.a.token, 'coding');
  assert.deepEqual(first.job.input, {
    rules,
    activity: { title: 'Writing code', description: 'Generate or modify implementation code' },
    preferences: [{ category: 'allowed', reason: 'Saves time' }, { category: 'not_allowed', reason: '' }],
  });
  assert.equal(first.snapshot.pendingDecision, 'coding');
  assert.equal(ctx.store.startDecision(ctx.id, ctx.b.token, 'coding').job, null, 'the second device shares the running request');
  rejects(() => ctx.store.startDecision(ctx.id, ctx.b.token, 'debug'), 409);
  const decision = { category: 'not_allowed', explanation: 'Write the code manually.', evidence: rules, recommendations: [] };
  assert.equal(ctx.store.finishDecision(first.job, { status: 200, data: decision }), true);
  const forB = ctx.read(ctx.b);
  assert.deepEqual(forB.project.agreement.coding, decision);
  assert.equal(forB.pendingDecision, null);
  assert.equal(ctx.store.finishDecision(first.job, { status: 200, data: decision }), false, 'a second completion is ignored');
});

test('failed decisions are shown to both members and can be retried', () => {
  const ctx = setup();
  ready(ctx);
  const { job } = ctx.store.startDecision(ctx.id, ctx.a.token, 'debug');
  assert.equal(ctx.store.finishDecision(job, { status: 503, data: { error: 'Gemini is temporarily busy or unavailable.' } }), true);
  assert.deepEqual(ctx.read(ctx.b).decisionErrors, { debug: 'Gemini is temporarily busy or unavailable.' });
  const retry = ctx.store.startDecision(ctx.id, ctx.b.token, 'debug');
  assert.ok(retry.job);
  assert.deepEqual(retry.snapshot.decisionErrors, {});
});

test('a stuck decision does not block the project forever', () => {
  const ctx = setup();
  ready(ctx);
  const stuck = ctx.store.startDecision(ctx.id, ctx.a.token, 'coding');
  ctx.now.advance(2 * MINUTE + 1);
  assert.ok(ctx.store.startDecision(ctx.id, ctx.a.token, 'debug').job);
  assert.equal(stuck.job.signal.aborted, true);
});

test('the number of open shared projects is limited', () => {
  const now = fakeClock();
  const store = createSessionStore({ now, maxRooms: 2 });
  store.create({ name: 'One', members: ['A', 'B'] });
  store.create({ name: 'Two', members: ['A', 'B'] });
  rejects(() => store.create({ name: 'Three', members: ['A', 'B'] }), 503);
  now.advance(12 * HOUR);
  assert.ok(store.create({ name: 'Three', members: ['A', 'B'] }).token, 'expired projects free their place');
});

async function startServer(t, store = createSessionStore()) {
  const handler = createSessionHandler({ store });
  const server = createServer((req, res) => handler(req, res, () => { res.writeHead(404, { 'X-Next': '1' }); res.end(); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  const base = `http://127.0.0.1:${server.address().port}`;
  // Node HTTP accepts every ephemeral test port, including ports blocked by fetch.
  return (path, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const req = request(`${base}${path}`, { method, headers }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({ status: res.statusCode, headers: res.headers, body: text ? JSON.parse(text) : null });
      });
    });
    req.on('error', reject);
    req.end(body);
  });
}
const jsonHeaders = { 'Content-Type': 'application/json' };
const bearer = token => ({ Authorization: `Bearer ${token}` });

test('the shared project API supports create, join, polling and updates over HTTP', async t => {
  const call = await startServer(t);
  const created = await call('/api/sessions', { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ name: 'Group 09', members: ['Alex', 'Jamie'] }) });
  assert.equal(created.status, 201);
  assert.equal(created.headers['cache-control'], 'no-store');
  const { sessionId, token: tokenA, inviteCode } = created.body;
  const joined = await call('/api/sessions/join', { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ inviteCode }) });
  assert.equal(joined.status, 200);
  assert.equal(joined.body.seat, 1);
  const tokenB = joined.body.token;
  const polled = await call(`/api/sessions/${sessionId}`, { headers: bearer(tokenA) });
  assert.equal(polled.status, 200);
  assert.deepEqual(polled.body.joined, [true, true]);
  const unchanged = await call(`/api/sessions/${sessionId}?since=${polled.body.revision}`, { headers: bearer(tokenA) });
  assert.equal(unchanged.status, 204);
  assert.equal(unchanged.body, null);
  const op = { type: 'setPreference', activityId: 'coding', category: 'limited', base: 0 };
  const patched = await call(`/api/sessions/${sessionId}`, { method: 'PATCH', headers: { ...jsonHeaders, ...bearer(tokenB) }, body: JSON.stringify({ op }) });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.revision, polled.body.revision + 1);
  const changed = await call(`/api/sessions/${sessionId}?since=${polled.body.revision}`, { headers: bearer(tokenA) });
  assert.equal(changed.status, 200);
  assert.deepEqual(changed.body.project.preferences[1].coding, { category: 'limited' });
  assert.ok(!JSON.stringify(changed.body).includes(tokenB));
  const stale = await call(`/api/sessions/${sessionId}`, { method: 'PATCH', headers: { ...jsonHeaders, ...bearer(tokenB) }, body: JSON.stringify({ op: { ...op, category: 'allowed' } }) });
  assert.equal(stale.status, 409);
  assert.deepEqual(stale.body.current, { category: 'limited' });
  assert.equal(stale.body.snapshot.revision, patched.body.revision);
});

test('the shared project API rejects unsafe or malformed requests', async t => {
  const store = createSessionStore();
  const call = await startServer(t, store);
  const { sessionId, token } = store.create({ name: 'Group 09', members: ['Alex', 'Jamie'] });
  const body = JSON.stringify({ name: 'P', members: ['A', 'B'] });
  for (const [name, path, options, status] of [
    ['cross-origin request', '/api/sessions', { method: 'POST', headers: { ...jsonHeaders, Origin: 'https://elsewhere.example' }, body }, 403],
    ['malformed origin', '/api/sessions', { method: 'POST', headers: { ...jsonHeaders, Origin: 'invalid' }, body }, 403],
    ['cross-site request', '/api/sessions', { method: 'POST', headers: { ...jsonHeaders, 'Sec-Fetch-Site': 'cross-site' }, body }, 403],
    ['wrong content type', '/api/sessions', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body }, 415],
    ['invalid JSON', '/api/sessions', { method: 'POST', headers: jsonHeaders, body: '{' }, 400],
    ['JSON that is not an object', '/api/sessions', { method: 'POST', headers: jsonHeaders, body: '[]' }, 400],
    ['oversized body', '/api/sessions', { method: 'POST', headers: jsonHeaders, body: 'x'.repeat(16385) }, 413],
    ['missing token', `/api/sessions/${sessionId}`, {}, 401],
    ['token in the URL', `/api/sessions/${sessionId}?token=${encodeURIComponent(token)}`, {}, 401],
    ['wrong method', `/api/sessions/${sessionId}`, { method: 'DELETE', headers: bearer(token) }, 405],
    ['unknown address', `/api/sessions/${sessionId}/extra`, { headers: bearer(token) }, 404],
    ['unknown project', '/api/sessions/missing', { headers: bearer(token) }, 404],
  ]) await t.test(name, async () => {
    const response = await call(path, options);
    assert.equal(response.status, status);
    assert.equal(typeof response.body.error, 'string');
  });
  assert.equal((await call(`/api/sessions/${sessionId}`, { method: 'DELETE' })).headers.allow, 'GET, PATCH');
});

test('repeated failed joins over HTTP are limited by client address', async t => {
  const call = await startServer(t);
  const attempt = () => call('/api/sessions/join', { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ inviteCode: '0000-0000' }) });
  for (let i = 0; i < 10; i++) assert.equal((await attempt()).status, 404);
  assert.equal((await attempt()).status, 429);
});

test('requests outside the shared project API are passed on', async t => {
  const call = await startServer(t);
  for (const path of ['/api/decisions', '/api/recommendations', '/api/sessionsX', '/', '/src/App.jsx']) {
    const response = await call(path, { method: 'POST', headers: jsonHeaders, body: '{}' });
    assert.equal(response.headers['x-next'], '1', path);
  }
});

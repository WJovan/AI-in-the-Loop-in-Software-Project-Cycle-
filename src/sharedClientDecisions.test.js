import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { createSessionStore } from '../server/sessions.js';
import { createSessionHandler } from '../server/sessionHandler.js';
import { createSharedClient } from './sharedClient.js';
import { getAgreementText } from './logic.js';
// Each test and subtest fails after 10 seconds, so a request that never ends cannot stop the
// whole test run. Subtests need their own limit: when a test times out, its function keeps running
// and still starts its remaining subtests.
const limit = { timeout: 10000 };
const test = (name, options, fn) => (fn ? nodeTest(name, { ...limit, ...options }, fn) : nodeTest(name, limit, options));

// requestDecision and prepareExport in src/sharedClient.js, with several clients against the real
// store and routes on a local port. The model is simulated: each call waits until the test settles
// it. The clients' timers are simulated too and never run here, so a typed edit stays unsaved until
// something sends it, and the clients read only when a test or the client itself asks.

const rules = 'AI may explain debugging errors but may not generate fixes. Submitted code must be written without AI.';
const limited = { category: 'limited', explanation: 'AI may explain errors but may not fix them.', evidence: 'AI may explain debugging errors', recommendations: ['Ask AI what an error means, then write the fix yourself.'] };
const notAllowed = { category: 'not_allowed', explanation: 'Write the code without AI.', evidence: 'Submitted code must be written without AI', recommendations: [] };

function fakeAI() {
  const calls = [];
  return {
    provider: 'GPT',
    calls,
    decide(input, { signal }) {
      return new Promise(resolve => {
        calls.push({ input, signal, settle: resolve });
        signal.addEventListener('abort', () => resolve({ cancelled: true }), { once: true });
      });
    },
  };
}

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

async function startServer(t) {
  const ai = fakeAI();
  const handler = createSessionHandler({ store: createSessionStore(), ai, logger: { info() {}, error() {} } });
  const server = createServer((req, res) => handler(req, res, () => { res.writeHead(404); res.end(); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  return { baseUrl: `http://127.0.0.1:${server.address().port}`, ai };
}

// One browser tab. log records each request; setting net.down cuts the connection.
function device(env, storage = memoryStorage()) {
  const log = [];
  const net = { down: false };
  const fetch = async (url, init) => {
    log.push(`${init.method} ${new URL(url).pathname}`);
    if (net.down) throw new TypeError('fetch failed');
    return httpFetch(url, init);
  };
  const client = createSharedClient({ fetch, storage, baseUrl: env.baseUrl, setTimeout: () => 0, clearTimeout: () => {} });
  return { client, storage, net, log, state: () => client.getState() };
}

// Member A creates the project, member B joins, A enters the rules, and both choose a policy for
// Writing code and Debugging. With onlyTwo, A removes the other two activities.
async function ready(t, { onlyTwo = false } = {}) {
  const env = await startServer(t);
  const a = device(env);
  const b = device(env);
  await a.client.create({ name: 'Group 09', members: ['Alex', 'Jamie'] });
  await b.client.join(a.state().snapshot.invite.code);
  a.client.setRules(rules);
  for (const activityId of ['coding', 'debug']) {
    a.client.setPreference(activityId, { category: 'limited' });
    b.client.setPreference(activityId, { category: 'allowed' });
  }
  if (onlyTwo) {
    assert.deepEqual(await a.client.removeActivity('brainstorm'), { ok: true });
    assert.deepEqual(await a.client.removeActivity('report'), { ok: true });
  }
  assert.equal(await a.client.flush(), true);
  assert.equal(await b.client.flush(), true);
  await Promise.all([a.client.refresh(), b.client.refresh()]);
  return { env, a, b };
}

// Lets the server finish the work that follows a settled AI call.
const tick = () => new Promise(resolve => setImmediate(resolve));
const decisionRequests = member => member.log.filter(line => /^POST .*\/decisions\//.test(line)).length;

test('requestDecision saves pending edits first, so the server decides from the latest answers', async t => {
  const { env, a, b } = await ready(t);
  a.client.setPreference('debug', { reason: 'Explanations only' }); // typed: waits for a pause that never comes here
  assert.equal(a.state().status, 'saving');
  assert.deepEqual(await a.client.requestDecision('debug'), { ok: true });
  assert.equal(env.ai.calls.length, 1);
  assert.equal(env.ai.calls[0].input.preferences[0].reason, 'Explanations only');
  assert.equal(a.state().status, 'synced');
  assert.equal(a.state().snapshot.pendingDecision, 'debug', 'the reply shows the decision as pending');

  await b.client.refresh();
  assert.equal(b.state().snapshot.pendingDecision, 'debug', 'the other member sees it too');
  env.ai.calls[0].settle({ status: 200, data: limited });
  await tick();
  await Promise.all([a.client.refresh(), b.client.refresh()]);
  for (const member of [a, b]) {
    assert.deepEqual(member.state().project.agreement.debug, limited);
    assert.equal(member.state().snapshot.pendingDecision, null);
  }
});

test('requestDecision explains why it cannot ask, and a refused request is not a lost connection', async t => {
  await t.test('before joining and for a removed activity, nothing is sent', limit, async t => {
    const { env, a } = await ready(t);
    const outsider = device(env);
    assert.match((await outsider.client.requestDecision('debug')).error, /Open or join a shared project/);
    assert.match((await a.client.requestDecision('missing')).error, /no longer exists/);
    assert.equal(decisionRequests(outsider) + decisionRequests(a), 0);
  });
  await t.test('an edit in conflict must be resolved first', limit, async t => {
    const { env, a } = await ready(t);
    const otherTab = device(env, a.storage); // a second tab of member A
    await otherTab.client.refresh();
    otherTab.client.setPreference('debug', { reason: 'Saved first in the other tab' });
    assert.equal(await otherTab.client.flush(), true);
    a.client.setPreference('debug', { reason: 'Typed in this tab' });
    assert.equal(await a.client.flush(), false);
    assert.equal(a.state().status, 'conflict');
    assert.match((await a.client.requestDecision('debug')).error, /not saved yet/);
    assert.equal(decisionRequests(a), 0);
    assert.equal(env.ai.calls.length, 0);
  });
  await t.test('a lost connection is reported and recovers', limit, async t => {
    const { env, a } = await ready(t);
    a.net.down = true;
    assert.match((await a.client.requestDecision('debug')).error, /Could not reach the server/);
    assert.equal(a.state().status, 'offline');
    a.net.down = false;
    assert.equal(await a.client.refresh(), true);
    assert.equal(a.state().status, 'synced');
    assert.equal(env.ai.calls.length, 0);
  });
  await t.test('the server refuses a second decision and an activity without both choices', limit, async t => {
    const { env, a, b } = await ready(t);
    assert.deepEqual(await a.client.requestDecision('coding'), { ok: true });
    assert.match((await b.client.requestDecision('debug')).error, /Another AI decision is in progress/);
    assert.match((await b.client.requestDecision('brainstorm')).error, /Both members need to choose/);
    assert.equal(b.state().status, 'synced');
    assert.equal(env.ai.calls.length, 1);
  });
});

test('prepareExport gives both members the same saved project once every activity has a decision', async t => {
  const { env, a, b } = await ready(t, { onlyTwo: true });
  assert.match((await a.client.prepareExport()).error, /Every activity needs an AI decision/);

  await a.client.requestDecision('coding');
  assert.match((await b.client.prepareExport()).error, /still being prepared/);
  env.ai.calls[0].settle({ status: 200, data: notAllowed });
  await tick();
  await b.client.requestDecision('debug');
  env.ai.calls[1].settle({ status: 200, data: limited });
  await tick();

  const [fromA, fromB] = await Promise.all([a.client.prepareExport(), b.client.prepareExport()]);
  assert.equal(fromA.ok && fromB.ok, true);
  assert.equal(fromA.revision, fromB.revision);
  assert.deepEqual(fromA.project, fromB.project);
  const text = getAgreementText(fromA.project).join('\n');
  assert.equal(getAgreementText(fromB.project).join('\n'), text, 'both members export the same text');
  assert.match(text, /Writing code: AI Not Allowed/);
  assert.match(text, /Debugging: AI Limited/);
  assert.match(text, /Rule: AI may explain debugging errors/);

  // Member B changes an answer. Member A's screen has not read it yet and still shows the old
  // decision, but the export reads the latest version first and refuses.
  b.client.setPreference('debug', { category: 'not_allowed' });
  assert.equal(await b.client.flush(), true);
  assert.deepEqual(a.state().project.agreement.debug, limited);
  assert.match((await a.client.prepareExport()).error, /Every activity needs an AI decision/);
  assert.equal(a.state().project.agreement.debug, undefined);
});

test('prepareExport saves a typed edit first, and reports a lost connection', async t => {
  const { env, a } = await ready(t, { onlyTwo: true });
  for (const [index, activityId] of ['coding', 'debug'].entries()) {
    await a.client.requestDecision(activityId);
    env.ai.calls[index].settle({ status: 200, data: activityId === 'coding' ? notAllowed : limited });
    await tick();
  }
  await a.client.refresh();
  assert.equal((await a.client.prepareExport()).ok, true);

  // An unsaved reason would clear the Debugging decision once saved, so it is saved before exporting.
  a.client.setPreference('debug', { reason: 'New concern' });
  assert.match((await a.client.prepareExport()).error, /Every activity needs an AI decision/);
  assert.equal(a.state().snapshot.project.preferences[0].debug.reason, 'New concern');

  a.net.down = true;
  assert.match((await a.client.prepareExport()).error, /Could not reach the server/);
});

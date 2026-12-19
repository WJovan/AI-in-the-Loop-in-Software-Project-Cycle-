import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { createSessionStore } from './sessions.js';
import { createSessionHandler } from './sessionHandler.js';
import { createAIService } from './ai.js';
// Each test and subtest fails after 10 seconds, so a request that never ends cannot stop the
// whole test run. Subtests need their own limit: when a test times out, its function keeps running
// and still starts its remaining subtests.
const limit = { timeout: 10000 };
const test = (name, options, fn) => (fn ? nodeTest(name, { ...limit, ...options }, fn) : nodeTest(name, limit, options));

// AI decisions in shared projects: POST /api/sessions/:id/decisions/:activityId on the real store
// and routes. The model is simulated: fakeAI() holds each call until the test settles it, and the
// real createAIService is used with simulated provider responses.

const HOUR = 60 * 60 * 1000;
const rules = 'AI may explain debugging errors but may not generate fixes. Submitted code must be written without AI.';
const limited = { category: 'limited', explanation: 'AI may explain errors but may not fix them.', evidence: 'AI may explain debugging errors', recommendations: ['Ask AI what an error means, then write the fix yourself.'] };
const openAIOutput = data => ({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(data) }] }] });
const jsonHeaders = { 'Content-Type': 'application/json' };

// A stand-in for createAIService. Each decide() call waits until the test calls settle(outcome);
// like the real service, it returns { cancelled: true } when its signal aborts first, unless
// ignoreAbort is set, which stands for a result that arrives just after the abort.
function fakeAI({ ignoreAbort = false } = {}) {
  const calls = [];
  return {
    provider: 'GPT',
    calls,
    decide(input, { signal }) {
      return new Promise(resolve => {
        calls.push({ input, signal, settle: resolve });
        if (!ignoreAbort) signal.addEventListener('abort', () => resolve({ cancelled: true }), { once: true });
      });
    },
  };
}

function fakeClock(start = Date.UTC(2026, 11, 18, 8)) {
  let time = start;
  const now = () => time;
  now.advance = ms => { time += ms; };
  return now;
}

// The real store and routes on a local port. logs records what the handler logs.
async function startServer(t, { ai = fakeAI(), now = fakeClock(), withAI = true } = {}) {
  const store = createSessionStore({ now });
  const logs = [];
  const logger = { info: (message, data) => logs.push({ message, data }), error: (message, data) => logs.push({ message, data, error: true }) };
  const handler = createSessionHandler({ store, ...(withAI ? { ai } : {}), logger });
  const server = createServer((req, res) => handler(req, res, () => { res.writeHead(404, { 'X-Next': '1' }); res.end(); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  const base = `http://127.0.0.1:${server.address().port}`;
  // Node HTTP accepts every ephemeral test port, including ports blocked by fetch.
  const call = (path, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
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
  return { store, ai, logs, now, call };
}

// Member A creates the project and member B joins. With rules, both members have chosen a policy
// for Writing code and Debugging, so these two activities are ready for a decision.
function project(env, { withRules = true } = {}) {
  const { store, call } = env;
  const a = store.create({ name: 'Group 09', members: ['Alex', 'Jamie'] });
  const b = store.join({ inviteCode: a.inviteCode, clientKey: 'device-b' });
  const id = a.sessionId;
  const apply = (member, op) => store.apply(id, member.token, op);
  const base = (member, field) => store.read(id, member.token).fieldRevisions[field] ?? 0;
  if (withRules) apply(a, { type: 'setRules', rules, base: 0 });
  for (const activityId of ['coding', 'debug']) {
    apply(a, { type: 'setPreference', activityId, category: 'limited', reason: 'Explanations only', base: 0 });
    apply(b, { type: 'setPreference', activityId, category: 'allowed', base: 0 });
  }
  return {
    id, a, b, apply, base,
    ask: (member, activityId, headers = {}) => call(`/api/sessions/${id}/decisions/${activityId}`, { method: 'POST', headers: { ...jsonHeaders, Authorization: `Bearer ${member.token}`, ...headers }, body: '{}' }),
    read: member => store.read(id, member.token),
  };
}

// Lets the handler finish the work that follows a settled AI call.
const tick = () => new Promise(resolve => setImmediate(resolve));
async function waitFor(check, what, ms = 2000) {
  const end = Date.now() + ms;
  for (;;) {
    const result = check();
    if (result) return result;
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await new Promise(resolve => setTimeout(resolve, 5));
  }
}

test('both members asking for the same decision share one model call, and both read the result', async t => {
  const env = await startServer(t);
  const p = project(env);
  const [fromA, fromB] = await Promise.all([p.ask(p.a, 'debug'), p.ask(p.b, 'debug')]);
  assert.deepEqual([fromA.status, fromB.status], [202, 202]);
  assert.deepEqual([fromA.body.pendingDecision, fromB.body.pendingDecision], ['debug', 'debug']);
  assert.equal(fromA.headers['cache-control'], 'no-store');
  assert.equal(env.ai.calls.length, 1, 'one model call for both requests');
  assert.deepEqual(env.ai.calls[0].input, {
    rules,
    activity: { title: 'Debugging', description: 'Find and understand errors' },
    preferences: [{ category: 'limited', reason: 'Explanations only' }, { category: 'allowed', reason: '' }],
  });

  env.ai.calls[0].settle({ status: 200, data: limited });
  await tick();
  for (const member of [p.a, p.b]) {
    const snapshot = p.read(member);
    assert.deepEqual(snapshot.project.agreement.debug, limited);
    assert.equal(snapshot.pendingDecision, null);
  }
  // A screen that has not caught up yet cannot replace the decision with a new model call.
  assert.equal((await p.ask(p.b, 'debug')).status, 202);
  assert.equal(env.ai.calls.length, 1);
  assert.deepEqual(p.read(p.a).project.agreement.debug, limited);

  const result = env.logs.find(entry => entry.message === '[AI result]');
  assert.deepEqual({ ...result.data, durationMs: 0 }, { endpoint: '/api/sessions/:id/decisions/:activityId', provider: 'GPT', status: 200, saved: true, durationMs: 0 });
  const logged = JSON.stringify(env.logs);
  for (const secret of [p.id, p.a.token, p.b.token]) assert.ok(!logged.includes(secret), 'logs contain no project ID or token');
});

test('changing the inputs cancels a running decision, and a late result is never stored', async t => {
  await t.test('a changed answer cancels the call', limit, async t => {
    const env = await startServer(t);
    const p = project(env);
    await p.ask(p.a, 'debug');
    p.apply(p.b, { type: 'setPreference', activityId: 'debug', reason: 'I want explanations and hints', base: p.base(p.b, 'pref:1:debug') });
    assert.equal(env.ai.calls[0].signal.aborted, true);
    await tick();
    assert.equal(p.read(p.a).pendingDecision, null);
    assert.deepEqual(p.read(p.a).project.agreement, {});
    const cancelled = env.logs.find(entry => entry.message === '[AI cancelled]');
    assert.equal(cancelled.data.reason, 'project_changed');
    // The next request uses the new answer.
    await p.ask(p.b, 'debug');
    assert.equal(env.ai.calls[1].input.preferences[1].reason, 'I want explanations and hints');
  });
  await t.test('a result that arrives after the rules changed is ignored', limit, async t => {
    const env = await startServer(t, { ai: fakeAI({ ignoreAbort: true }) });
    const p = project(env);
    await p.ask(p.a, 'coding');
    p.apply(p.a, { type: 'setRules', rules: `${rules} Reports may be proofread by AI.`, base: p.base(p.a, 'rules') });
    env.ai.calls[0].settle({ status: 200, data: { ...limited, evidence: 'Submitted code must be written without AI' } });
    await tick();
    assert.deepEqual(p.read(p.b).project.agreement, {});
    assert.deepEqual(p.read(p.b).decisionErrors, {});
    assert.equal(env.logs.find(entry => entry.message === '[AI result]').data.saved, false);
  });
  await t.test('removing the activity cancels its call', limit, async t => {
    const env = await startServer(t);
    const p = project(env);
    await p.ask(p.b, 'coding');
    p.apply(p.a, { type: 'removeActivity', activityId: 'coding' });
    assert.equal(env.ai.calls[0].signal.aborted, true);
    await tick();
    assert.equal(p.read(p.b).pendingDecision, null);
  });
  await t.test('an answer for another activity keeps the running call', limit, async t => {
    const env = await startServer(t);
    const p = project(env);
    await p.ask(p.a, 'coding');
    p.apply(p.b, { type: 'setPreference', activityId: 'debug', category: 'limited', base: p.base(p.b, 'pref:1:debug') });
    assert.equal(env.ai.calls[0].signal.aborted, false);
    const notAllowed = { category: 'not_allowed', explanation: 'Write the code without AI.', evidence: 'Submitted code must be written without AI', recommendations: [] };
    env.ai.calls[0].settle({ status: 200, data: notAllowed });
    await tick();
    assert.deepEqual(p.read(p.b).project.agreement.coding, notAllowed);
  });
  await t.test('a project removed after 12 hours without use cancels its call', limit, async t => {
    const env = await startServer(t);
    const p = project(env);
    await p.ask(p.a, 'debug');
    env.now.advance(12 * HOUR);
    env.store.create({ name: 'Another project', members: ['Lee', 'Kim'] }); // any request removes expired projects
    assert.equal(env.ai.calls[0].signal.aborted, true);
  });
});

test('failed decisions are shown to both members, either can retry, and clarification results are stored', async t => {
  const env = await startServer(t);
  const p = project(env);
  await p.ask(p.a, 'debug');
  env.ai.calls[0].settle({ status: 503, data: { error: 'GPT is temporarily busy or unavailable. Please try again shortly.', provider: 'GPT', upstreamStatus: 503 } });
  await tick();
  for (const member of [p.a, p.b]) assert.deepEqual(p.read(member).decisionErrors, { debug: 'GPT is temporarily busy or unavailable. Please try again shortly.' });
  const retry = await p.ask(p.b, 'debug');
  assert.equal(retry.status, 202);
  assert.deepEqual(retry.body.decisionErrors, {});
  assert.equal(env.ai.calls.length, 2);
  const clarification = { category: 'needs_clarification', explanation: 'The rules do not say whether AI may suggest debugging steps.', evidence: '', recommendations: [] };
  env.ai.calls[1].settle({ status: 200, data: clarification });
  await tick();
  assert.deepEqual(p.read(p.a).project.agreement.debug, clarification);
  assert.deepEqual(p.read(p.a).decisionErrors, {});
});

test('decision requests are checked before a model call starts', async t => {
  const env = await startServer(t);
  const p = project(env);
  const fresh = project(env, { withRules: false });
  await p.ask(p.a, 'coding'); // keeps one decision running in project p
  const path = `/api/sessions/${p.id}/decisions/debug`;
  const auth = { Authorization: `Bearer ${p.a.token}` };
  for (const [name, send, status, pattern] of [
    ['no assignment rules', () => fresh.ask(fresh.a, 'debug'), 400, /assignment rules/],
    ['a member has not chosen', () => p.ask(p.a, 'brainstorm'), 400, /Both members/],
    ['another decision running', () => p.ask(p.b, 'debug'), 409, /in progress/],
    ['unknown activity', () => p.ask(p.a, 'missing'), 404, /no longer exists/],
    ['unknown project', () => env.call('/api/sessions/missing/decisions/debug', { method: 'POST', headers: { ...jsonHeaders, ...auth }, body: '{}' }), 404, /no longer available/],
    ['wrong token', () => p.ask({ token: 'not-a-member' }, 'debug'), 401, /no longer a member/],
    ['missing token', () => env.call(path, { method: 'POST', headers: jsonHeaders, body: '{}' }), 401, /not joined/],
    ['token in the URL', () => env.call(`${path}?token=${encodeURIComponent(p.a.token)}`, { method: 'POST', headers: jsonHeaders, body: '{}' }), 401, /not joined/],
    ['wrong method', () => env.call(path, { headers: auth }), 405, /Use POST/],
    ['wrong content type', () => env.call(path, { method: 'POST', headers: { 'Content-Type': 'text/plain', ...auth }, body: '{}' }), 415, /JSON/],
    ['body that is not an object', () => env.call(path, { method: 'POST', headers: { ...jsonHeaders, ...auth }, body: '[]' }), 400, /could not be read/],
    ['cross-origin request', () => p.ask(p.a, 'debug', { Origin: 'https://elsewhere.example' }), 403, /from this app/],
    ['cross-site request', () => p.ask(p.a, 'debug', { 'Sec-Fetch-Site': 'cross-site' }), 403, /from this app/],
    ['address without an activity', () => env.call(`/api/sessions/${p.id}/decisions`, { method: 'POST', headers: { ...jsonHeaders, ...auth }, body: '{}' }), 404, /does not exist/],
  ]) await t.test(name, limit, async () => {
    const response = await send();
    assert.equal(response.status, status);
    assert.match(response.body.error, pattern);
  });
  assert.equal((await env.call(path, { headers: auth })).headers.allow, 'POST');
  assert.equal(env.ai.calls.length, 1, 'only the decision that was allowed to start called the model');
  assert.equal(p.read(p.a).pendingDecision, 'coding');
});

test('without an AI service the route answers 503 and changes nothing', async t => {
  const env = await startServer(t, { withAI: false });
  const p = project(env);
  const before = p.read(p.a);
  const response = await p.ask(p.a, 'debug');
  assert.equal(response.status, 503);
  assert.match(response.body.error, /not available on this server/);
  assert.deepEqual(p.read(p.a), before);
});

test('without an API key both members see the configuration error', async t => {
  const env = await startServer(t, { ai: createAIService({ env: {}, logger: { info() {} } }) });
  const p = project(env);
  assert.equal((await p.ask(p.a, 'debug')).status, 202);
  await waitFor(() => p.read(p.b).pendingDecision === null, 'the decision to finish');
  assert.match(p.read(p.b).decisionErrors.debug, /not configured/);
  assert.equal(env.logs.find(entry => entry.message === '[AI result]').data.provider, 'unconfigured');
});

test('the real AI service checks the model output before both members see it', async t => {
  const requests = [];
  const outputs = [{ ...limited, evidence: 'Students may use AI for everything.' }, { ...limited, recommendations: ['  Ask AI what an error means, then write the fix yourself.  '] }];
  const ai = createAIService({
    env: { OPENAI_API_KEY: 'test-private-key' },
    retryDelayMs: 0,
    logger: { info() {} },
    fetchImpl: async (url, options) => { requests.push(options); return Response.json(openAIOutput(outputs[requests.length - 1])); },
  });
  const env = await startServer(t, { ai });
  const p = project(env);
  await p.ask(p.a, 'debug');
  await waitFor(() => p.read(p.a).pendingDecision === null, 'the first decision to finish');
  assert.equal(p.read(p.b).decisionErrors.debug, 'AI could not produce a valid suggestion. Please try again.', 'evidence that is not in the rules is refused');
  await p.ask(p.b, 'debug');
  await waitFor(() => p.read(p.a).project.agreement.debug, 'the second decision');
  assert.deepEqual(p.read(p.a).project.agreement.debug, limited, 'recommendations are trimmed as on the single-device endpoint');
  const sent = JSON.parse(JSON.parse(requests[1].body).input);
  assert.deepEqual(Object.keys(sent), ['rules', 'activity', 'preferences']);
  for (const request of requests) assert.ok(!/Group 09|Alex|Jamie|test-private-key/.test(request.body), 'project and member names stay on the server');
});

test('an unexpected error in the AI service does not leave the decision pending', async t => {
  const ai = { provider: 'GPT', decide: async () => { throw new Error('Unexpected failure'); } };
  const env = await startServer(t, { ai });
  const p = project(env);
  await p.ask(p.a, 'debug');
  await tick();
  assert.equal(p.read(p.a).pendingDecision, null);
  assert.equal(p.read(p.a).decisionErrors.debug, 'AI could not produce a valid suggestion. Please try again.');
  assert.ok(env.logs.some(entry => entry.error && entry.message === '[sessions] Unexpected AI error'));
});

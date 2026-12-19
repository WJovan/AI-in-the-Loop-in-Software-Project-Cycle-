import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { createAIService } from './ai.js';
// Each test and subtest fails after 10 seconds, so a request that never ends cannot stop the
// whole test run. Subtests need their own limit: when a test times out, its function keeps running
// and still starts its remaining subtests.
const limit = { timeout: 10000 };
const test = (name, options, fn) => (fn ? nodeTest(name, { ...limit, ...options }, fn) : nodeTest(name, limit, options));

// createAIService runs the same provider calls and checks as the HTTP endpoints in server/ai.js
// (covered by server/ai.test.js), without an HTTP request. Shared projects use it through
// server/sessionHandler.js. All provider responses here are simulated.

const rules = 'AI may explain debugging errors but may not generate fixes.';
const input = { rules, activity: { title: 'Debugging', description: 'Find and understand errors' }, preferences: [{ category: 'limited', reason: 'Explanations only' }, { category: 'allowed' }] };
const decision = { category: 'limited', explanation: 'AI may explain errors but may not fix them.', evidence: 'AI may explain debugging errors', recommendations: ['  Ask AI what the error means, then write the fix yourself.  '] };
const openAIOutput = data => ({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(data) }] }] });
const quiet = { info() {} };

function service(options = {}) {
  return createAIService({ env: { OPENAI_API_KEY: 'test-private-key' }, fetchImpl: async () => Response.json(openAIOutput(decision)), retryDelayMs: 0, logger: quiet, ...options });
}

// A provider request that never answers; it fails only when its signal aborts.
function hangingFetch(record = {}) {
  return async (url, { signal }) => {
    record.calls = (record.calls ?? 0) + 1;
    record.signal = signal;
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(signal.reason);
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
  };
}

test('decide returns a checked decision and sends the provider only the rules, the activity and both perspectives', async () => {
  let request;
  const ai = service({ fetchImpl: async (url, options) => { request = options; return Response.json(openAIOutput(decision)); } });
  assert.equal(ai.provider, 'GPT');
  const result = await ai.decide({ ...input, members: ['Private name'], apiKey: 'untrusted', project: { name: 'Private project' } });
  assert.deepEqual(result, { status: 200, data: { ...decision, recommendations: ['Ask AI what the error means, then write the fix yourself.'] } });
  assert.deepEqual(JSON.parse(JSON.parse(request.body).input), {
    rules,
    activity: input.activity,
    preferences: [{ category: 'limited', reason: 'Explanations only' }, { category: 'allowed', reason: '' }],
  });
  assert.ok(!request.body.includes('Private'));
  assert.ok(!request.body.includes('test-private-key'));
});

test('decide refuses invalid input or a missing key before calling a provider', async t => {
  for (const [name, options, data, status, pattern] of [
    ['no API key', { env: {} }, input, 503, /not configured/],
    ['blank API keys', { env: { ANTHROPIC_API_KEY: ' ', OPENAI_API_KEY: '', GEMINI_API_KEY: '\t' } }, input, 503, /not configured/],
    ['missing rules', {}, { ...input, rules: ' ' }, 400, /assignment rules/],
    ['rules over 8,000 characters', {}, { ...input, rules: 'x'.repeat(8001) }, 400, /assignment rules/],
    ['proposed agreement', {}, { ...input, agreement: { category: 'limited' } }, 400, /assignment rules/],
    ['missing choice', {}, { ...input, preferences: [input.preferences[0], {}] }, 400, /valid policies/],
    ['reason over 2,000 characters', {}, { ...input, preferences: [{ category: 'limited', reason: 'x'.repeat(2001) }, input.preferences[1]] }, 400, /valid policies/],
    ['no input', {}, null, 400, /assignment rules/],
  ]) await t.test(name, limit, async () => {
    let calls = 0;
    const result = await service({ fetchImpl: async () => { calls++; throw new Error('Should not call the provider'); }, ...options }).decide(data);
    assert.equal(result.status, status);
    assert.match(result.data.error, pattern);
    assert.equal(calls, 0);
  });
  assert.equal(service({ env: {} }).provider, null);
});

test('decide reports provider failures and invalid output with the endpoint error messages', async t => {
  for (const [name, fetchImpl, status, pattern] of [
    ['quota', async () => new Response('limit', { status: 429 }), 429, /usage limit/],
    ['rejected key', async () => new Response('denied', { status: 401 }), 502, /credentials were rejected by GPT/],
    ['busy after three attempts', async () => new Response('busy', { status: 503 }), 503, /GPT is temporarily busy/],
    ['evidence missing from the rules', async () => Response.json(openAIOutput({ ...decision, evidence: 'Students may use AI freely.' })), 502, /valid suggestion/],
    ['allowed without next steps', async () => Response.json(openAIOutput({ ...decision, category: 'allowed', recommendations: [] })), 502, /valid suggestion/],
    ['unreachable provider', async () => { throw new TypeError('fetch failed'); }, 502, /could not be reached/],
  ]) await t.test(name, limit, async () => {
    const result = await service({ fetchImpl }).decide(input);
    assert.equal(result.status, status);
    assert.match(result.data.error, pattern);
    assert.equal(result.data.provider, 'GPT');
  });
  await t.test('clarification without evidence', limit, async () => {
    const clarification = { category: 'needs_clarification', explanation: 'The rules do not cover this activity.', evidence: '', recommendations: ['Ignored for this category.'] };
    const result = await service({ fetchImpl: async () => Response.json(openAIOutput(clarification)) }).decide(input);
    assert.deepEqual(result, { status: 200, data: { ...clarification, recommendations: [] } });
  });
});

test('decide stops the provider request when the caller aborts', async () => {
  const record = {};
  const controller = new AbortController();
  const ai = service({ fetchImpl: hangingFetch(record), requestTimeoutMs: 30000 });
  const pending = ai.decide(input, { signal: controller.signal });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(record.calls, 1);
  controller.abort();
  assert.deepEqual(await pending, { cancelled: true });
  assert.equal(record.signal.aborted, true, 'the provider request is aborted too');
});

test('decide stops a retry wait when the caller aborts', { timeout: 5000 }, async () => {
  const controller = new AbortController();
  let calls = 0;
  const ai = service({
    retryDelayMs: 10000,
    requestTimeoutMs: 30000,
    logger: { info(message) { if (message === '[AI retry]') controller.abort(); } },
    fetchImpl: async () => { calls++; return new Response('busy', { status: 503 }); },
  });
  assert.deepEqual(await ai.decide(input, { signal: controller.signal }), { cancelled: true });
  assert.equal(calls, 1);
});

test('decide does not call the provider when the caller has already aborted', async () => {
  const record = {};
  const result = await service({ fetchImpl: hangingFetch(record) }).decide(input, { signal: AbortSignal.abort() });
  assert.deepEqual(result, { cancelled: true });
  assert.equal(record.calls, undefined);
});

test('the request deadline applies without a caller signal', async () => {
  const record = {};
  const result = await service({ fetchImpl: hangingFetch(record), requestTimeoutMs: 50 }).decide(input);
  assert.equal(result.status, 504);
  assert.match(result.data.error, /GPT took too long/);
  assert.equal(record.signal.aborted, true);
});

test('recommend runs the discussion suggestions through the same service', async () => {
  const suggestion = { summary: 'Members differ on debugging help.', strongReasonConflict: false, questions: [], options: [{ category: 'limited', condition: 'AI explains errors only.', rationale: 'Matches the stricter preference.' }] };
  const ai = service({ fetchImpl: async () => Response.json(openAIOutput(suggestion)) });
  const { rules: _rules, ...withoutRules } = input;
  const result = await ai.recommend({ ...withoutRules, preferences: [{ category: 'limited', reason: 'Explanations only' }, { category: 'allowed', reason: 'Saves time' }] });
  assert.deepEqual(result, { status: 200, data: suggestion });
});

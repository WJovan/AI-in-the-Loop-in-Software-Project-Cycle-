import test from 'node:test';
import assert from 'node:assert/strict';
import { createAIService } from './ai.js';
import { createSessionStore } from './sessions.js';
import { reasons, reviewInput } from '../src/challenge.js';

const rules = 'AI may explain errors but cannot write fixes.';
const prior = { category: 'not_allowed', evidence: 'cannot write fixes', explanation: 'No fixes.', recommendations: [] };
const revised = { category: 'limited', evidence: rules, explanation: 'Explaining errors is permitted.', recommendations: ['Ask about errors.'] };
const challenge = { reason: reasons[1], objection: 'The first clause permits explanations.' };
const input = { rules, activity: { title: 'Debugging' }, preferences: [{ category: 'allowed' }, { category: 'limited' }] };

test('review has separate instructions and the same evidence checks as initial decisions', async () => {
  const requests = [];
  let reply = revised;
  const service = createAIService({ env: { OPENAI_API_KEY: 'test' }, fetchImpl: async (_, init) => {
    requests.push(JSON.parse(init.body));
    return Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(reply) }] }] });
  } });
  const review = reviewInput({ ...prior, history: [{ objection: 'Earlier private text' }] }, challenge);
  assert.equal((await service.decide(input)).status, 200);
  assert.equal((await service.decide({ ...input, review })).status, 200);
  assert.doesNotMatch(requests[0].instructions, /Independent review/);
  assert.match(requests[1].instructions, /Independent review/);
  assert.deepEqual(JSON.parse(requests[1].input).review, { ...challenge, previous: prior });
  assert.equal((await service.decide({ ...input, review: { ...review, objection: '   ' } })).status, 400);
  assert.equal(requests.length, 2);
  reply = { ...revised, evidence: 'Invented exception' };
  assert.equal((await service.decide({ ...input, review })).status, 502);
});

function setup() {
  const store = createSessionStore();
  const { sessionId: id, token, inviteCode } = store.create({ name: 'Course', members: ['Alex', 'Jamie'] });
  const peer = store.join({ inviteCode, clientKey: 'peer' }).token;
  const edit = op => store.apply(id, token, op);
  edit({ type: 'setRules', base: 0, rules });
  for (const member of [token, peer]) {
    store.apply(id, member, { type: 'setPreference', activityId: 'debug', category: 'allowed', base: 0 });
  }
  const finish = (job, data, status = 200) => store.finishDecision(job, { status, data });
  finish(store.startDecision(id, token, 'debug').job, prior);
  const read = () => store.read(id, token);
  const start = (revision = read().revision, value = challenge) =>
    store.startDecision(id, peer, 'debug', { challenge: value, revision, onlyIfMissing: true }).job;
  return { edit, finish, read, start };
}

test('shared reviews preserve failures, bind the member, retain flat history and cap completed reviews', () => {
  const { read, start, finish } = setup();
  const revision = read().revision;
  assert.throws(() => start(revision, { ...challenge, objection: ' ' }), /reason/);
  const job = start(revision, { ...challenge, seat: 0, previous: revised });
  assert.deepEqual(job.input.review.previous, prior);
  assert.throws(() => start(), /busy/);
  finish(job, { error: 'Offline' }, 502);
  assert.deepEqual(read().project.agreement.debug, prior);
  assert.throws(() => start(revision), /changed/);
  finish(start(), revised);
  const second = start();
  assert.deepEqual(second.input.review.previous, revised);
  finish(second, { ...revised, explanation: 'The rule still applies.' });
  const result = read().project.agreement.debug;
  assert.deepEqual(result.history.map(h => h.previous), [prior, revised]);
  assert.deepEqual(result.history.map(h => h.seat), [1, 1]);
  assert.throws(() => start(), /limit/);
});

test('rule edits invalidate the pending review and prevent late results', () => {
  const { read, start, edit, finish } = setup();
  const job = start();
  edit({ type: 'setRules', rules: 'No AI', base: 1 });
  assert.equal(job.signal.aborted, true);
  assert.equal(finish(job, revised), false);
  assert.equal(read().project.agreement.debug, undefined);
});

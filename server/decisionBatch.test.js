import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionStore } from './sessions.js';

function setup() {
  const store = createSessionStore();
  const { sessionId, token, inviteCode } = store.create({ name: 'Test', members: ['A', 'B'] });
  const peer = store.join({ inviteCode, clientKey: 'second' }).token;
  const apply = (member, op) => store.apply(sessionId, member, op);
  apply(token, { type: 'setRules', rules: 'No AI', base: 0 });
  for (const activityId of ['coding', 'debug', 'report']) {
    for (const member of [token, peer]) apply(member, { type: 'setPreference', activityId, category: 'allowed', base: 0 });
  }
  const read = () => store.read(sessionId, peer);
  const start = (action = 'all', revision = read().revision) => store.changeBatch(sessionId, token, { action, revision });
  const stop = batchId => store.changeBatch(sessionId, peer, { action: 'stop', batchId });
  const finish = (job, outcome) => store.finishDecision(job, outcome) && store.nextInBatch(job, outcome);
  return { start, stop, finish, read, edit: op => apply(token, op) };
}
const ok = { status: 200, data: { category: 'not_allowed' } };

test('one shared run, stop after current activity, resume without duplicate decisions', () => {
  const { start, stop, finish, read } = setup();
  const { job, snapshot } = start();
  assert.equal(job.activityId, 'coding');
  assert.throws(() => start(), /in progress/);
  stop(snapshot.decisionBatch.id);
  assert.equal(finish(job, ok), null);
  assert.throws(() => start('all', snapshot.revision), /changed/);
  const next = start().job;
  assert.equal(next.activityId, 'debug');
  assert.throws(() => stop(snapshot.decisionBatch.id), /ended/);
  const last = finish(next, ok);
  assert.equal(last.activityId, 'report');
  assert.equal(finish(last, ok), null);
  assert.equal(read().decisionBatch, null);
  assert.deepEqual(Object.keys(read().project.agreement), ['coding', 'debug', 'report']);
});

test('recoverable error advances, quota stops and retry excludes saved decisions', () => {
  const { start, finish, read } = setup();
  let job = finish(start().job, { status: 502, data: { error: 'Malformed reply' } });
  job = finish(job, ok);
  assert.equal(finish(job, { status: 429, data: { error: 'Quota' } }), null);
  job = start('retry').job;
  assert.equal(job.activityId, 'coding');
  assert.equal(finish(job, { status: 502, data: { upstreamStatus: 401, error: 'Bad key' } }), null);
  assert.equal(read().decisionBatch, null);
  assert.equal(finish(start('retry').job, ok).activityId, 'report');
});

test('edits stop queued requests and rule changes discard a late reply', () => {
  const { start, edit, finish, read } = setup();
  const first = start().job;
  edit({ type: 'setPreference', activityId: 'report', category: 'limited', base: 1 });
  assert.equal(finish(first, ok), null);
  const second = start().job;
  edit({ type: 'setRules', rules: 'AI is permitted', base: 1 });
  assert.ok(second.signal.aborted);
  assert.equal(finish(second, ok), false);
  assert.deepEqual(read().project.agreement, {});
  assert.equal(read().decisionBatch, null);
});

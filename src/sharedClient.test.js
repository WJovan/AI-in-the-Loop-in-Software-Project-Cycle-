import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { createSessionStore } from '../server/sessions.js';
import { createSessionHandler } from '../server/sessionHandler.js';
import { createSharedClient, SHARED_SESSION_KEY } from './sharedClient.js';

const HOUR = 60 * 60 * 1000;

function fakeClock(start = Date.UTC(2026, 11, 17, 8)) {
  let time = start;
  const now = () => time;
  now.advance = ms => { time += ms; };
  return now;
}

// Timers that move only when a test calls run(ms); every device in a test shares them.
function fakeTimers() {
  let time = 0;
  let nextId = 1;
  const timers = new Map();
  return {
    now: () => time,
    setTimeout: (callback, delay = 0) => {
      const id = nextId++;
      timers.set(id, { at: time + delay, callback });
      return id;
    },
    clearTimeout: id => { timers.delete(id); },
    run(ms) {
      const end = time + ms;
      for (;;) {
        let next = null;
        for (const [id, timer] of timers) if (timer.at <= end && (!next || timer.at < next.timer.at)) next = { id, timer };
        if (!next) break;
        timers.delete(next.id);
        time = next.timer.at;
        next.timer.callback();
      }
      time = end;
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

// The real store and HTTP routes on a local port, with the server's clock under test control.
async function startServer(t) {
  const now = fakeClock();
  const handler = createSessionHandler({ store: createSessionStore({ now }) });
  const server = createServer((req, res) => handler(req, res, () => { res.writeHead(404); res.end(); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  return { baseUrl: `http://127.0.0.1:${server.address().port}`, now, timers: fakeTimers(), devices: [] };
}

// One browser tab. The log records every request it tries, with the simulated time. Through net
// a test can cut the connection, lose the reply to the next save, or hold back a reply (holdNext).
// saving.most is the largest number of changes that were being sent at the same time.
function device(env, storage = memoryStorage()) {
  const log = [];
  const net = { down: false, loseNextSave: false, hold: null };
  const saving = { now: 0, most: 0 };
  const fetch = async (url, init) => {
    log.push({ method: init.method, op: init.body ? JSON.parse(init.body).op : undefined, at: env.timers.now() });
    if (net.down) throw new TypeError('fetch failed');
    if (init.method === 'PATCH') saving.most = Math.max(saving.most, ++saving.now);
    try {
      const response = await httpFetch(url, init);
      if (init.method === 'PATCH' && net.loseNextSave) {
        net.loseNextSave = false;
        throw new TypeError('fetch failed');
      }
      if (net.hold?.method === init.method) {
        const hold = net.hold;
        net.hold = null;
        hold.reached();
        await hold.released;
      }
      return response;
    } finally {
      if (init.method === 'PATCH') saving.now--;
    }
  };
  const client = createSharedClient({ fetch, storage, baseUrl: env.baseUrl, setTimeout: env.timers.setTimeout, clearTimeout: env.timers.clearTimeout });
  client.start();
  const tab = { client, log, net, saving, storage, state: () => client.getState() };
  env.devices.push(tab);
  return tab;
}

// Holds back the reply to the tab's next request with this method until release() is called.
// reached resolves once the server has handled that request.
function holdNext(tab, method) {
  let release;
  let reach;
  const released = new Promise(resolve => { release = resolve; });
  const reached = new Promise(resolve => { reach = resolve; });
  tab.net.hold = { method, reached: reach, released };
  return { reached, release };
}

// Moves the shared clock forward and waits until every device has finished its requests.
async function tick(env, ms) {
  env.timers.run(ms);
  await Promise.all(env.devices.map(tab => tab.client.settled()));
}

// Member A creates a shared project on one device and member B joins on another.
async function pair(t) {
  const env = await startServer(t);
  const a = device(env);
  const b = device(env);
  await a.client.create({ name: 'Group Project', members: ['Alex', 'Jamie'] });
  await b.client.join(a.state().snapshot.invite.code);
  await tick(env, 1000); // A's next poll shows that B joined
  return { env, a, b };
}

const methods = tab => tab.log.map(entry => entry.method);
const reads = tab => methods(tab).filter(method => method === 'GET').length;
const saves = tab => tab.log.filter(entry => entry.method === 'PATCH').map(entry => entry.op);
const activityIds = tab => tab.state().project.activities.map(activity => activity.id);

test('a second device joins with the invite code and both devices see the same project', async t => {
  const { a, b } = await pair(t);
  assert.equal(a.state().seat, 0);
  assert.equal(b.state().seat, 1);
  for (const tab of [a, b]) assert.equal(tab.state().status, 'synced');
  assert.deepEqual(a.state().snapshot.joined, [true, true]);
  assert.equal(a.state().snapshot.invite, null, 'the invite code is used up');
  assert.deepEqual(a.state().project, b.state().project);
  const { token } = JSON.parse(a.storage.getItem(SHARED_SESSION_KEY));
  assert.ok(!JSON.stringify(a.state()).includes(token), 'the token stays out of the state given to the page');
});

test('both members answer the same activity at the same time without losing either answer', async t => {
  const { env, a, b } = await pair(t);
  assert.equal(a.state().snapshot.revision, b.state().snapshot.revision);
  a.client.setPreference('coding', { category: 'allowed' });
  b.client.setPreference('coding', { category: 'not_allowed' });
  await tick(env, 0);    // both saves, sent from the same version of the project, are answered
  await tick(env, 1000); // each device's next poll shows the other answer
  for (const tab of [a, b]) {
    const [answerA, answerB] = tab.state().project.preferences;
    assert.equal(answerA.coding.category, 'allowed');
    assert.equal(answerB.coding.category, 'not_allowed');
    assert.equal(tab.state().status, 'synced');
  }
});

test('typing is saved once after a pause, together with a policy picked for the same activity', async t => {
  const { env, a } = await pair(t);
  a.client.setPreference('debug', { reason: 'Only' });
  await tick(env, 200);
  a.client.setPreference('debug', { reason: 'Only explanations' });
  assert.equal(a.state().project.preferences[0].debug.reason, 'Only explanations', 'the screen shows the text at once');
  assert.equal(a.state().status, 'saving');
  await tick(env, 399);
  assert.deepEqual(saves(a), [], 'nothing is sent while the member is typing');
  await tick(env, 1);
  assert.deepEqual(saves(a), [{ type: 'setPreference', activityId: 'debug', reason: 'Only explanations', base: 0 }]);
  a.client.setPreference('report', { reason: 'Proofreading only' });
  a.client.setPreference('report', { category: 'limited' });
  await a.client.settled();
  assert.deepEqual(saves(a)[1], { type: 'setPreference', activityId: 'report', reason: 'Proofreading only', category: 'limited', base: 0 });
  assert.equal(a.state().status, 'synced');
});

test('a policy choice is saved at once while the member is still typing another answer', async t => {
  const { env, a } = await pair(t);
  a.client.setPreference('debug', { reason: 'Expl' });
  a.client.setPreference('coding', { category: 'limited' });
  await tick(env, 300);
  a.client.setPreference('debug', { reason: 'Explanations only' });
  a.client.setPreference('report', { category: 'not_allowed' });
  await tick(env, 300);
  assert.deepEqual(saves(a).map(op => op.activityId), ['coding', 'report'], 'the unfinished reason is not sent');
  await tick(env, 100); // 400 ms after the last keystroke
  assert.deepEqual(saves(a).at(-1), { type: 'setPreference', activityId: 'debug', reason: 'Explanations only', base: 0 });
  assert.equal(a.state().status, 'synced');
});

test('changes are sent one at a time, each after the previous one is answered', async t => {
  const { env, a } = await pair(t);
  a.client.setPreference('coding', { category: 'allowed' }); // sent at once
  a.client.setPreference('report', { reason: 'Proofreading only' }); // waits for a pause in typing
  const results = await Promise.all([a.client.addActivity('Testing'), a.client.removeActivity('report')]);
  assert.deepEqual(results, [{ ok: true }, { ok: true }]);
  assert.deepEqual(saves(a).map(op => op.type), ['setPreference', 'addActivity', 'removeActivity']);
  assert.equal(a.saving.most, 1, 'each change is sent after the previous one is answered');
  assert.ok(!activityIds(a).includes('report'));
  assert.equal(a.state().error, null, 'removing an activity with an unsaved answer shows no error');
  await tick(env, 400);
  assert.equal(saves(a).length, 3, 'the unsaved answer for the removed activity is not sent');
  assert.equal(a.state().status, 'synced');
});

test('a late reply never rolls the screen back, and an unchanged project keeps the same object', async t => {
  const { env, a, b } = await pair(t);
  b.client.setPreference('coding', { category: 'limited' });
  await b.client.settled();
  const held = holdNext(a, 'GET');
  env.timers.run(1000); // A's poll is answered with B's change, but the reply is held back
  await held.reached;
  a.client.setRules('Newer rules');
  assert.equal(await a.client.flush(), true); // the save's reply carries a newer revision
  const newest = a.state().snapshot.revision;
  held.release();
  await tick(env, 0);
  assert.equal(a.state().snapshot.revision, newest, 'the late reply has an older revision and is ignored');
  assert.equal(a.state().project.rules, 'Newer rules');
  assert.equal(a.state().project.preferences[1].coding.category, 'limited');
  const view = a.state().project;
  await tick(env, 1000);
  assert.equal(a.state().project, view, 'a poll without changes keeps the same project object');
});

test('edits made offline stay on screen and are saved after the latest version is read', async t => {
  const { env, a, b } = await pair(t);
  a.net.down = true;
  a.client.setRules('No AI for submitted code.');
  await tick(env, 400); // the save fails
  assert.equal(a.state().status, 'offline');
  assert.equal(a.state().project.rules, 'No AI for submitted code.');
  assert.equal(await a.client.flush(), false, 'offline edits cannot be confirmed');
  a.net.down = false;
  a.log.length = 0;
  await tick(env, 600); // the next poll reads first, then saves
  assert.deepEqual(methods(a), ['GET', 'PATCH']);
  assert.equal(a.state().status, 'synced');
  await tick(env, 1000);
  assert.equal(b.state().project.rules, 'No AI for submitted code.');
});

test('while the server cannot be reached, reads are retried after 1, 2 and then every 5 seconds', async t => {
  const { env, a } = await pair(t);
  a.net.down = true;
  const downAt = env.timers.now();
  for (let second = 0; second < 20; second++) await tick(env, 1000);
  const times = a.log.filter(entry => entry.method === 'GET' && entry.at > downAt).map(entry => entry.at);
  assert.deepEqual(times.slice(1).map((at, i) => at - times[i]), [1000, 2000, 5000, 5000, 5000]);
  assert.equal(a.state().status, 'offline');
  a.net.down = false;
  await tick(env, 5000);
  assert.equal(a.state().status, 'synced');
});

test('a save whose reply was lost is neither sent twice nor reported as a conflict', async t => {
  const { env, a } = await pair(t);
  a.net.loseNextSave = true;
  a.client.setPreference('coding', { category: 'limited' });
  await a.client.settled();
  assert.equal(a.state().status, 'offline');
  a.log.length = 0;
  await tick(env, 1000);
  assert.deepEqual(methods(a), ['GET'], 'the read shows that the change was already saved');
  assert.equal(a.state().status, 'synced');
  assert.deepEqual(a.state().conflicts, []);
  assert.equal(a.state().snapshot.project.preferences[0].coding.category, 'limited');
});

test("changing an answer back after a lost reply keeps the member's last choice", async t => {
  const { env, a } = await pair(t);
  a.client.setPreference('coding', { category: 'allowed' });
  assert.equal(await a.client.flush(), true);

  // The server saves the change, but the reply is lost; then the member changes back.
  a.net.loseNextSave = true;
  a.client.setPreference('coding', { category: 'not_allowed' });
  await a.client.settled();
  assert.equal(a.state().status, 'offline');
  a.client.setPreference('coding', { category: 'allowed' });
  await tick(env, 1000);
  assert.equal(a.state().snapshot.project.preferences[0].coding.category, 'allowed');
  assert.equal(a.state().status, 'synced');

  // The change never reaches the server; changing back then needs no save.
  a.net.down = true;
  a.client.setPreference('coding', { category: 'not_allowed' });
  await a.client.settled();
  a.client.setPreference('coding', { category: 'allowed' });
  a.net.down = false;
  a.log.length = 0;
  await tick(env, 1000);
  assert.deepEqual(methods(a), ['GET'], 'nothing is sent');
  assert.equal(a.state().snapshot.project.preferences[0].coding.category, 'allowed');
  assert.equal(a.state().status, 'synced');
});

test('changing an answer back after a lost reply is saved even if a read from before the save arrives late', async t => {
  const { env, a, b } = await pair(t);
  a.client.setPreference('coding', { category: 'allowed' });
  assert.equal(await a.client.flush(), true);
  b.client.setPreference('coding', { category: 'limited' });
  await b.client.settled();

  // A's poll is answered with B's change, but the reply is held back. Meanwhile the server saves
  // A's next change, the reply to that save is lost, and the member changes back.
  const held = holdNext(a, 'GET');
  env.timers.run(1000);
  await held.reached;
  a.net.loseNextSave = true;
  a.client.setPreference('coding', { category: 'not_allowed' });
  assert.equal(await a.client.flush(), false);
  a.client.setPreference('coding', { category: 'allowed' });
  held.release(); // shows A's answer as it was before the lost save
  await tick(env, 0);
  await tick(env, 1000);
  assert.equal(a.state().snapshot.project.preferences[0].coding.category, 'allowed', "the member's last choice is saved");
  assert.equal(a.state().status, 'synced');
});

test('an edit based on a version that changed elsewhere is kept until the member picks a version', async t => {
  const { env, a } = await pair(t);
  // A duplicated browser tab copies session storage, so both tabs act as member A.
  const copy = device(env, memoryStorage({ [SHARED_SESSION_KEY]: a.storage.getItem(SHARED_SESSION_KEY) }));
  await copy.client.settled();

  // The copy starts typing; the other tab saves first, and the copy reads that before its pause ends.
  copy.client.setRules('Version two');
  a.client.setRules('Version one');
  assert.equal(await a.client.flush(), true);
  assert.equal(await copy.client.refresh(), true);
  assert.equal(copy.state().snapshot.project.rules, 'Version one');
  assert.equal(copy.state().project.rules, 'Version two', 'the unsaved text stays on screen');
  await tick(env, 400);
  assert.equal(copy.state().status, 'conflict');
  assert.deepEqual(copy.state().conflicts, ['rules']);
  assert.equal(await copy.client.flush(), false);
  const view = copy.state().project;
  await tick(env, 1000);
  assert.equal(copy.state().project, view, 'a read without changes keeps the same project object while an edit is unsaved');
  assert.equal(copy.client.resolveConflict('rules', 'latest'), true);
  assert.equal(copy.state().project.rules, 'Version one');
  assert.equal(copy.state().status, 'synced');

  // 'mine' saves the copy's text over the latest version.
  a.client.setRules('Version three');
  assert.equal(await a.client.flush(), true);
  copy.client.setRules('Version four');
  assert.equal(await copy.client.flush(), false);
  assert.equal(copy.client.resolveConflict('rules', 'mine'), true);
  assert.equal(await copy.client.flush(), true);
  await tick(env, 1000);
  assert.equal(a.state().project.rules, 'Version four');

  // The same text saved from both tabs is not a conflict.
  a.client.setRules('Same text');
  assert.equal(await a.client.flush(), true);
  copy.client.setRules('Same text');
  assert.equal(await copy.client.flush(), true);
  assert.equal(copy.state().status, 'synced');

  // A conflict ends by itself once the latest version matches the unsaved edit.
  a.client.setRules('Version five');
  assert.equal(await a.client.flush(), true);
  copy.client.setRules('Version six');
  assert.equal(await copy.client.flush(), false);
  a.client.setRules('Version six');
  assert.equal(await a.client.flush(), true);
  assert.equal(await copy.client.refresh(), true);
  assert.deepEqual(copy.state().conflicts, []);
  assert.equal(copy.state().status, 'synced');
});

test('an edit the server refuses stays on screen and is sent again only after it changes', async t => {
  const { env, a } = await pair(t);
  const tooLong = 'x'.repeat(2001); // the page limits reasons to 2,000 characters; the server checks again
  a.client.setPreference('coding', { reason: tooLong });
  assert.equal(await a.client.flush(), false);
  assert.equal(a.state().status, 'rejected');
  assert.deepEqual(a.state().rejected, ['pref:0:coding']);
  assert.match(a.state().error, /2,000 characters/);
  assert.equal(a.state().project.preferences[0].coding.reason, tooLong, 'the text stays on screen');
  const sent = saves(a).length;
  await tick(env, 5000);
  assert.equal(saves(a).length, sent, 'the refused text is not sent again');
  a.client.setPreference('coding', { reason: 'x'.repeat(2000) });
  assert.equal(await a.client.flush(), true);
  assert.equal(a.state().status, 'synced');
  assert.equal(a.state().snapshot.project.preferences[0].coding.reason.length, 2000);
});

test('polling pauses while the page is hidden and runs once even when started twice', async t => {
  const { env, a } = await pair(t);
  const before = reads(a);
  a.client.stop();
  a.client.start();
  a.client.start(); // React StrictMode runs effects twice in development
  await a.client.settled();
  assert.equal(reads(a), before + 1, 'starting twice reads once');
  await tick(env, 1000);
  assert.equal(reads(a), before + 2, 'one poll per second');
  a.client.setVisible(false);
  await tick(env, 5000);
  assert.equal(reads(a), before + 2, 'no polling while hidden');
  a.client.setVisible(true);
  await a.client.settled();
  assert.equal(reads(a), before + 3, 'reads at once when shown again');

  const held = holdNext(a, 'GET');
  env.timers.run(1000);
  await held.reached;
  a.client.setVisible(false);
  held.release();
  await a.client.settled(); // the read ends while the page is hidden
  await tick(env, 5000);
  assert.equal(reads(a), before + 4, 'no polling after a read that ends while the page is hidden');
});

test('a read asked for during another read starts as soon as that read ends', async t => {
  const { env, a } = await pair(t);
  const held = holdNext(a, 'GET');
  env.timers.run(1000); // A's regular poll starts and its reply is held back
  await held.reached;
  const before = reads(a);
  const refreshed = a.client.refresh();
  assert.equal(reads(a), before, 'only one read runs at a time');
  held.release();
  assert.equal(await refreshed, true);
  assert.equal(reads(a), before + 1, 'the read that was asked for ran right after the first one');
});

test('a tab that is not a member, or a project that expired on the server, stops syncing and says why', async t => {
  const { env, a } = await pair(t);
  const stored = JSON.parse(a.storage.getItem(SHARED_SESSION_KEY));
  const stranger = device(env, memoryStorage({ [SHARED_SESSION_KEY]: JSON.stringify({ ...stored, token: 'not-a-member-token' }) }));
  await stranger.client.settled();
  assert.equal(stranger.state().status, 'expired');
  assert.match(stranger.state().error, /no longer a member/);

  env.now.advance(12 * HOUR);
  await tick(env, 1000);
  assert.equal(a.state().status, 'expired');
  assert.match(a.state().error, /no longer available/);
  const requests = [a, stranger].map(tab => tab.log.length);
  await tick(env, 10000);
  assert.deepEqual([a, stranger].map(tab => tab.log.length), requests, 'no more requests are sent');
  assert.equal(a.client.setPreference('coding', { category: 'allowed' }), false, 'edits are no longer accepted');
});

test('a reloaded tab resumes the project from session storage, and leaving forgets it', async t => {
  const { env, a } = await pair(t);
  a.client.setPreference('coding', { category: 'allowed' });
  assert.equal(await a.client.flush(), true);
  const reloaded = device(env, a.storage);
  assert.equal(reloaded.state().status, 'connecting');
  await reloaded.client.settled();
  assert.equal(reloaded.state().status, 'synced');
  assert.equal(reloaded.state().seat, 0);
  assert.deepEqual(reloaded.state().project, a.state().project);

  // Leaving while edits are still waiting: flush reports that they were not all saved.
  const held = holdNext(reloaded, 'PATCH');
  reloaded.client.setPreference('debug', { category: 'limited' });  // sent; the reply is held back
  reloaded.client.setPreference('report', { category: 'limited' }); // waits for its turn
  const flushed = reloaded.client.flush();
  await held.reached;
  reloaded.client.leave();
  assert.equal(await flushed, false);
  held.release();
  await reloaded.client.settled();
  assert.equal(a.storage.getItem(SHARED_SESSION_KEY), null);
  assert.equal(reloaded.state().status, 'idle');
  assert.equal(reloaded.state().project, null);
  const requests = reloaded.log.length;
  await tick(env, 5000);
  assert.equal(reloaded.log.length, requests, 'a tab that left stops polling');
  assert.ok(!saves(reloaded).some(op => op.activityId === 'report'), 'the waiting edit is not sent after leaving');
});

test('leaving while a read is running does not hold up the next shared project', async t => {
  const { env, a } = await pair(t);
  const held = holdNext(a, 'GET');
  env.timers.run(1000);
  await held.reached;
  a.client.leave();
  await a.client.create({ name: 'Second Project', members: ['Alex', 'Jamie'] });
  const before = reads(a);
  env.timers.run(1000);
  assert.equal(reads(a), before + 1, 'the new project is read without waiting for the old read');
  held.release();
  await tick(env, 0);
  assert.equal(a.state().project.name, 'Second Project');
  assert.equal(a.state().status, 'synced');
});

test('an answer for an activity removed on another device is dropped instead of being saved', async t => {
  const { env, a, b } = await pair(t);
  // B's save is sent after the removal and rejected.
  b.client.setPreference('report', { reason: 'Proofreading only' });
  assert.deepEqual(await a.client.removeActivity('report'), { ok: true });
  assert.ok(!activityIds(a).includes('report'));
  await tick(env, 400);
  assert.equal(saves(b).length, 1);
  assert.match(b.state().error, /no longer exists/);
  assert.equal(b.state().status, 'synced');
  assert.ok(!activityIds(b).includes('report'));
  assert.equal(b.state().snapshot.project.preferences[1].report, undefined);

  // B's poll shows the removal before the typing pause ends, so nothing is sent.
  b.client.clearError();
  b.client.setPreference('debug', { reason: 'Explanations only' });
  assert.deepEqual(await a.client.removeActivity('debug'), { ok: true });
  assert.equal(await b.client.refresh(), true);
  assert.match(b.state().error, /was removed on another device/);
  assert.ok(!activityIds(b).includes('debug'));
  await tick(env, 400);
  assert.equal(saves(b).length, 1, 'no save for the removed activity');
  assert.equal(b.state().status, 'synced');
});

test('removing an activity with an unsaved answer shows no error, even if a read arrives before the reply', async t => {
  const { env, a } = await pair(t);
  a.client.setPreference('report', { reason: 'Proofreading only' }); // not saved yet
  const held = holdNext(a, 'PATCH');
  const removed = a.client.removeActivity('report');
  await held.reached; // the server has removed the activity; the reply is held back
  assert.equal(await a.client.refresh(), true); // a read arrives first
  assert.ok(!activityIds(a).includes('report'));
  assert.equal(a.state().error, null);
  held.release();
  assert.deepEqual(await removed, { ok: true });
  await tick(env, 1000);
  assert.equal(a.state().error, null);
  assert.ok(!saves(a).some(op => op.type === 'setPreference'), 'the unsaved answer is not sent');
  assert.equal(a.state().status, 'synced');
});

test('only the creator edits rules and activities, and a lost add is not sent again', async t => {
  const { env, a, b } = await pair(t);
  assert.equal(b.client.setRules('Anything goes'), false);
  assert.equal((await b.client.addActivity('Testing')).ok, false);
  assert.deepEqual(saves(b), [], 'nothing is sent for member B');

  assert.deepEqual(await a.client.addActivity('Data analysis'), { ok: true });
  assert.ok(a.state().project.activities.some(activity => activity.title === 'Data analysis'));
  a.net.loseNextSave = true;
  const lost = await a.client.addActivity('Testing');
  assert.equal(lost.ok, false);
  assert.match(lost.error, /Could not reach the server/);
  a.log.length = 0;
  await tick(env, 1000);
  assert.deepEqual(methods(a), ['GET'], 'the add is not repeated');
  assert.equal(a.state().project.activities.filter(activity => activity.title === 'Testing').length, 1, 'the read shows the activity that did get added');
  assert.equal(a.state().status, 'synced');
});

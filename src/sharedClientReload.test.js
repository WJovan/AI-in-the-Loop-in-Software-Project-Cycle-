import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { createSessionStore } from '../server/sessions.js';
import { createSessionHandler } from '../server/sessionHandler.js';
import { createSharedClient, SHARED_SESSION_KEY, SHARED_EDITS_KEY, SHARED_VIEW_KEY } from './sharedClient.js';

// Unsaved edits and the step a page shows, kept in the tab's storage so that a reload of the page
// loses neither. Clients work against the real store and HTTP routes on a local port.

// Each test fails after 10 seconds, so a request that never ends cannot stop the whole test run.
const test = (name, fn) => nodeTest(name, { timeout: 10000 }, fn);

function fakeClock(start = Date.UTC(2026, 11, 18, 8)) {
  let time = start;
  const now = () => time;
  now.advance = ms => { time += ms; };
  return now;
}

// Timers that move only when a test calls run(ms); every page in a test shares them.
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

// The real store and HTTP routes on a local port. restart() replaces the store, as when the server
// that runs the app restarts and loses its memory.
async function startServer(t) {
  const now = fakeClock();
  const quiet = { error() {}, warn() {}, info() {} };
  const newHandler = () => createSessionHandler({ store: createSessionStore({ now }), logger: quiet });
  let handler = newHandler();
  const server = createServer((req, res) => handler(req, res, () => { res.writeHead(404); res.end(); }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  return { baseUrl: `http://127.0.0.1:${server.address().port}`, timers: fakeTimers(), pages: [], restart() { handler = newHandler(); } };
}

// One page of a browser tab; pages of the same tab share its storage. The log records every
// request the page tries. Through net a test can cut the connection (down) or hold back the reply
// to the page's next request with a given method (see holdNext). close() ends the page, as a reload
// does: its timers stop, it sends nothing more and it no longer writes to the tab's storage.
function openPage(env, storage = memoryStorage(), { down = false } = {}) {
  const log = [];
  const net = { down, hold: null };
  let open = true;
  const pageStorage = {
    getItem: key => storage.getItem(key),
    setItem: (key, value) => { if (open) storage.setItem(key, value); },
    removeItem: key => { if (open) storage.removeItem(key); },
  };
  const fetch = async (url, init) => {
    if (!open) throw new TypeError('the page was closed');
    log.push({ method: init.method, op: init.body ? JSON.parse(init.body).op : undefined });
    if (net.down) throw new TypeError('fetch failed');
    const response = await httpFetch(url, init);
    if (net.hold?.method === init.method) {
      const hold = net.hold;
      net.hold = null;
      hold.reached();
      await hold.released;
    }
    return response;
  };
  const client = createSharedClient({ fetch, storage: pageStorage, baseUrl: env.baseUrl, setTimeout: env.timers.setTimeout, clearTimeout: env.timers.clearTimeout });
  client.start();
  const page = {
    client, log, net, storage,
    state: () => client.getState(),
    isOpen: () => open,
    close() {
      open = false;
      client.stop();
    },
  };
  env.pages.push(page);
  return page;
}

// Holds back the reply to the page's next request with this method until release() is called.
// reached resolves once the server has handled that request.
function holdNext(page, method) {
  let release;
  let reach;
  const released = new Promise(resolve => { release = resolve; });
  const reached = new Promise(resolve => { reach = resolve; });
  page.net.hold = { method, reached: reach, released };
  return { reached, release };
}

// Moves the shared clock forward and waits until every open page has finished its requests.
async function tick(env, ms) {
  env.timers.run(ms);
  await Promise.all(env.pages.filter(page => page.isOpen()).map(page => page.client.settled()));
}

// Member A creates a shared project on one device and member B joins on another.
async function pair(t) {
  const env = await startServer(t);
  const a = openPage(env);
  const b = openPage(env);
  await a.client.create({ name: 'Group Project', members: ['Alex', 'Jamie'] });
  await b.client.join(a.state().snapshot.invite.code);
  await tick(env, 1000); // A's next poll shows that B joined
  return { env, a, b };
}

const saves = page => page.log.filter(entry => entry.method === 'PATCH').map(entry => entry.op);
const keptEdits = page => JSON.parse(page.storage.getItem(SHARED_EDITS_KEY) ?? 'null');

test('answers given offline survive a reload of the page and are saved once the server answers', async t => {
  const { env, a, b } = await pair(t);
  b.net.down = true;
  b.client.setPreference('coding', { category: 'limited' });
  b.client.setPreference('debug', { category: 'allowed' });
  b.client.setPreference('debug', { reason: 'Only to explain errors' });
  await tick(env, 1000); // the saves fail, and the typing pause has passed
  assert.equal(b.state().status, 'offline');
  assert.deepEqual(keptEdits(b).edits.map(([field]) => field), ['pref:1:coding', 'pref:1:debug']);

  // The page reloads while the server still cannot be reached.
  b.close();
  const reloaded = openPage(env, b.storage, { down: true });
  await tick(env, 0);
  assert.equal(reloaded.state().status, 'offline');
  assert.equal(reloaded.client.hasUnsavedEdits(), true);

  reloaded.net.down = false;
  await tick(env, 1000); // the retry reads first, then saves the kept answers
  assert.equal(reloaded.state().status, 'synced');
  assert.equal(reloaded.log[reloaded.log.length - saves(reloaded).length - 1].method, 'GET', 'the latest version is read before saving');
  assert.equal(saves(reloaded).length, 2);
  const answers = reloaded.state().snapshot.project.preferences[1];
  assert.equal(answers.coding.category, 'limited');
  assert.deepEqual(answers.debug, { category: 'allowed', reason: 'Only to explain errors' });
  assert.equal(b.storage.getItem(SHARED_EDITS_KEY), null, 'saved answers are no longer kept');
  await tick(env, 1000);
  assert.equal(a.state().project.preferences[1].debug.reason, 'Only to explain errors');
});

test('a save still on its way when the page reloads is neither lost nor reported as a conflict', async t => {
  const { env, a } = await pair(t);
  const held = holdNext(a, 'PATCH');
  a.client.setRules('No AI');
  env.timers.run(400); // the typing pause ends and the rules are sent
  await held.reached;  // the server has saved them, but the reply is held back
  a.client.setRules('No AI for submitted code'); // typing goes on while the reply is on its way
  a.close();           // the page reloads before the reply arrives
  held.release();

  const reloaded = openPage(env, a.storage);
  await tick(env, 0);
  assert.deepEqual(reloaded.state().conflicts, [], 'the server holds text this tab sent, so this is no conflict');
  assert.equal(reloaded.state().status, 'synced');
  assert.equal(reloaded.state().snapshot.project.rules, 'No AI for submitted code');
});

test('a kept edit for something changed elsewhere in the meantime becomes a conflict instead of overwriting it', async t => {
  const { env, a } = await pair(t);
  a.net.down = true;
  a.client.setRules('Rules typed offline');
  await tick(env, 400); // the save fails
  assert.equal(a.state().status, 'offline');

  // Meanwhile a second tab of member A, as after the browser's "Duplicate tab", saves other rules.
  const other = openPage(env, memoryStorage({ [SHARED_SESSION_KEY]: a.storage.getItem(SHARED_SESSION_KEY) }));
  await tick(env, 0);
  other.client.setRules('Rules from the other tab');
  await tick(env, 400);
  assert.equal(other.state().snapshot.project.rules, 'Rules from the other tab');

  a.close();
  const reloaded = openPage(env, a.storage);
  await tick(env, 0);
  assert.equal(reloaded.state().status, 'conflict');
  assert.deepEqual(reloaded.state().conflicts, ['rules']);
  assert.equal(reloaded.state().project.rules, 'Rules typed offline', 'the kept edit stays on screen');
  assert.equal(reloaded.state().snapshot.project.rules, 'Rules from the other tab', 'the newer rules are not overwritten');

  assert.equal(reloaded.client.resolveConflict('rules', 'mine'), true);
  await tick(env, 0);
  assert.equal(reloaded.state().status, 'synced');
  assert.equal(reloaded.state().snapshot.project.rules, 'Rules typed offline');
});

test('kept edits are restored only for the same project and member, and only if they are valid', async t => {
  const { env, b } = await pair(t);
  const { sessionId } = b.state();
  b.close();
  b.storage.setItem(SHARED_EDITS_KEY, JSON.stringify({ sessionId, seat: 1, edits: [
    ['pref:1:coding', { value: { category: 'limited' }, base: 0 }],
    ['pref:0:debug', { value: { category: 'allowed' }, base: 0 }],        // member A's answer
    ['rules', { value: 'Rules from member B', base: 0 }],                 // only member A edits the rules
    ['pref:1:report', { value: { category: 'sometimes' }, base: 0 }],     // not a policy
    ['pref:1:brainstorm', { value: { reason: 'Fine' }, base: -1 }],       // not a revision
    ['pref:1:debug', { value: { category: 'allowed' }, base: 0, unconfirmed: 'text' }],
    'not an edit',
  ] }));
  const reloaded = openPage(env, b.storage);
  await tick(env, 0);
  assert.deepEqual(saves(reloaded), [{ type: 'setPreference', activityId: 'coding', category: 'limited', base: 0 }]);
  assert.equal(reloaded.state().status, 'synced');

  // Edits kept for another shared project, or for the other member, are ignored and removed.
  for (const kept of [{ sessionId: 'another-project', seat: 1 }, { sessionId, seat: 0 }]) {
    reloaded.close();
    b.storage.setItem(SHARED_EDITS_KEY, JSON.stringify({ ...kept, edits: [['pref:1:report', { value: { category: 'allowed' }, base: 0 }]] }));
    const next = openPage(env, b.storage);
    await tick(env, 1000);
    assert.deepEqual(saves(next), [], JSON.stringify(kept));
    assert.equal(next.client.hasUnsavedEdits(), false);
    next.client.setPreference('brainstorm', { category: 'allowed' });
    await tick(env, 0);
    assert.equal(b.storage.getItem(SHARED_EDITS_KEY), null, 'the stored edits are replaced by this page\'s own');
    next.close();
  }
});

test('the step a page shows is kept for its own shared project only, and leaving forgets it with the kept edits', async t => {
  const { env, a } = await pair(t);
  assert.equal(a.client.getView(), null);
  a.client.saveView({ page: 1, activity: 2 });
  a.close();
  const reloaded = openPage(env, a.storage);
  await tick(env, 0);
  assert.deepEqual(reloaded.client.getView(), { page: 1, activity: 2 });

  const { sessionId } = reloaded.state();
  a.storage.setItem(SHARED_VIEW_KEY, JSON.stringify({ sessionId: 'another-project', view: { page: 3, activity: 0 } }));
  assert.equal(reloaded.client.getView(), null, "another project's step is not used");
  reloaded.client.saveView({ page: 2, activity: 0 });
  assert.deepEqual(JSON.parse(a.storage.getItem(SHARED_VIEW_KEY)), { sessionId, view: { page: 2, activity: 0 } });

  reloaded.net.down = true;
  reloaded.client.setRules('Kept until saved');
  await tick(env, 400);
  assert.notEqual(a.storage.getItem(SHARED_EDITS_KEY), null);
  reloaded.client.leave();
  for (const key of [SHARED_SESSION_KEY, SHARED_EDITS_KEY, SHARED_VIEW_KEY]) assert.equal(a.storage.getItem(key), null, key);
  assert.equal(reloaded.client.getView(), null);
  reloaded.client.saveView({ page: 1, activity: 0 });
  assert.equal(a.storage.getItem(SHARED_VIEW_KEY), null, 'a tab without a shared project keeps no step');
});

test('a project the server no longer has drops the edits kept for it', async t => {
  const { env, b } = await pair(t);
  b.net.down = true;
  b.client.setPreference('coding', { category: 'limited' });
  await tick(env, 0);
  assert.notEqual(b.storage.getItem(SHARED_EDITS_KEY), null);
  env.restart(); // the server loses every shared project
  b.net.down = false;
  await tick(env, 1000);
  assert.equal(b.state().status, 'expired');
  assert.equal(b.storage.getItem(SHARED_EDITS_KEY), null);
  b.close();
  const reloaded = openPage(env, b.storage);
  await tick(env, 0);
  assert.equal(reloaded.state().status, 'expired');
  assert.equal(reloaded.client.hasUnsavedEdits(), false);
});

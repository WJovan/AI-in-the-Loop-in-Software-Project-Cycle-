import { CATEGORIES } from './logic.js';

// Keeps one browser tab in sync with a shared project served by server/sessionHandler.js.
// It does not depend on React; fetch, storage and timers can be replaced in tests.

// Stored per tab in sessionStorage, apart from the single-device project in localStorage.
export const SHARED_SESSION_KEY = 'group09-ai-boundary-board-shared-v1';
// Also per tab: the member's unsaved edits and what the page shows, so that reloading the page
// loses neither (see storeEdits and getView). Closing the tab clears them, like the membership.
export const SHARED_EDITS_KEY = 'group09-ai-boundary-board-shared-edits-v1';
export const SHARED_VIEW_KEY = 'group09-ai-boundary-board-shared-view-v1';

// Field names match the server's per-field revisions.
export const preferenceField = (seat, activityId) => `pref:${seat}:${activityId}`;

const OFFLINE_ERROR = 'Could not reach the server. Check the connection and try again.';
const REMOVED_ACTIVITY = 'An activity you were editing was removed on another device.';
const SAVE_ERROR = 'This change could not be saved.';
const LEFT_ERROR = 'You left the shared project.';
const EXPIRED_ERROR = 'This shared project is no longer available.';
const UNSAVED_ERROR = 'Some of your edits are not saved yet. Resolve the notice about them first.';
const DECISION_ERROR = 'Could not request an AI decision. Please retry.';
const categoryIds = CATEGORIES.map(category => category.id);

function parseField(field) {
  const match = /^pref:([01]):(.+)$/.exec(field);
  return match ? { seat: Number(match[1]), activityId: match[2] } : null;
}

// True when value (the rules text, or the changed parts of one preference) equals current.
function sameValue(field, value, current) {
  if (field === 'rules') return value === current;
  return Object.entries(value).every(([key, part]) => key === 'reason'
    ? (part ?? '') === (current?.reason ?? '')
    : part === current?.[key]);
}

const isSnapshot = value => typeof value?.sessionId === 'string' && Number.isSafeInteger(value.revision)
  && Array.isArray(value.project?.activities) && Array.isArray(value.project?.preferences);

// Reuses the previous array when the items are the same, so the page sees a new array only after a change.
const sameItems = (previous, items) => previous?.length === items.length && items.every((item, i) => previous[i] === item);

// Reading sessionStorage throws in browsers that block storage; the client then works without it.
function tabStorage() {
  try { return globalThis.sessionStorage; } catch { return undefined; }
}

function readSession(storage) {
  try {
    const value = JSON.parse(storage?.getItem(SHARED_SESSION_KEY) ?? 'null');
    if (typeof value?.sessionId === 'string' && typeof value.token === 'string' && (value.seat === 0 || value.seat === 1)) {
      return { sessionId: value.sessionId, seat: value.seat, token: value.token };
    }
  } catch { /* unreadable storage means no saved shared project */ }
  return null;
}

// An edit this member can make: the rules text for member A, or a known policy and/or a reason
// for one of the member's own answers.
function isEditValue(field, value, seat) {
  if (field === 'rules') return seat === 0 && typeof value === 'string';
  if (parseField(field)?.seat !== seat || value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const parts = Object.entries(value);
  return parts.length > 0 && parts.every(([key, part]) => key === 'category' ? categoryIds.includes(part) : key === 'reason' && typeof part === 'string');
}

// The unsaved edits that an earlier page of this tab kept for the same membership. Anything else
// stored under the key, such as edits for another shared project, is ignored.
function readEdits(storage, session) {
  if (!session) return [];
  try {
    const value = JSON.parse(storage?.getItem(SHARED_EDITS_KEY) ?? 'null');
    if (value?.sessionId !== session.sessionId || value.seat !== session.seat || !Array.isArray(value.edits)) return [];
    return value.edits.filter(edit => Array.isArray(edit) && typeof edit[0] === 'string'
      && isEditValue(edit[0], edit[1]?.value, session.seat) && Number.isSafeInteger(edit[1].base) && edit[1].base >= 0
      && (edit[1].unconfirmed === undefined || isEditValue(edit[0], edit[1].unconfirmed, session.seat)));
  } catch { return []; }
}

/**
 * Creates the sync client for one browser tab; use one client per tab. getState() returns:
 * - status, one of:
 *   - idle: this tab has no shared project
 *   - connecting: the project is being read for the first time
 *   - saving: some changes are not confirmed by the server yet
 *   - synced: everything on screen is saved
 *   - offline: the server could not be reached; edits are kept and saved after reconnecting
 *   - conflict: an edit was based on a version that has since changed; call resolveConflict
 *   - rejected: the server refused an edit; it stays on screen and is sent again once it changes
 *   - expired: the project is gone or this tab is no longer a member
 * - project: the latest saved project with this member's unsaved edits on top
 * - snapshot: the latest version confirmed by the server, without unsaved edits. Its
 *   pendingDecision names the activity whose AI decision is being prepared, or is null, and its
 *   decisionErrors holds the latest failed decision of each activity.
 * - conflicts and rejected: the fields in those states, such as 'rules' or preferenceField(seat, id)
 * - error: the latest problem to show the member; it stays until clearError is called
 */
export function createSharedClient({
  fetch: fetchImpl = (url, init) => globalThis.fetch(url, init),
  storage = tabStorage(),
  setTimeout: setTimer = (callback, delay) => globalThis.setTimeout(callback, delay),
  clearTimeout: clearTimer = id => globalThis.clearTimeout(id),
  baseUrl = '',
  pollIntervalMs = 1000,
  saveDelayMs = 400,
  retryDelaysMs = [1000, 2000, 5000],
  requestTimeoutMs = 15000,
} = {}) {
  let session = readSession(storage);
  let snapshot = null;            // the latest project state confirmed by the server
  // Edits the server has not confirmed: field -> { value, version, base, unconfirmed, lostAt }.
  // base is the field's revision when the edit started, so its save fails with 409 if the field
  // changed elsewhere in the meantime. unconfirmed is a value sent for this field whose reply
  // never arrived: the server may hold it. lostAt is the number of reads started by then.
  const drafts = new Map();
  const conflicts = new Set();    // fields whose save failed because the field changed elsewhere first
  const rejected = new Set();     // fields whose value the server refused
  const typing = new Map();       // field -> timer: typed text is saved after a pause
  let draftsVersion = 0;          // changes whenever drafts change, so the merged project is rebuilt only then
  let nextVersion = 1;
  let sending = null;             // the one change being sent: { field, version, value } for an edit, { op } for an activity change
  const commands = [];            // activity changes waiting for their turn: { op, resolve }
  let getPromise = null;
  let readsStarted = 0;
  let lastRead = 0;               // the number of the latest read that succeeded
  let refreshRequest = null;      // a read asked for while another read was still running
  let pollTimer = null;
  let opening = false;
  let running = false;
  let visible = true;
  let offline = false;
  let failures = 0;
  let expired = false;
  let error = null;
  let waiters = [];
  const listeners = new Set();
  const inflight = new Set();
  let cache = { snapshot: null, draftsVersion: -1, project: null };
  let storedEdits;                // the text this page last wrote under SHARED_EDITS_KEY; unset until its first write
  // Unsaved edits kept by this tab's page before it was reloaded. They are sent after the first
  // read, which shows whether the server already has them.
  for (const [field, { value, base, unconfirmed }] of readEdits(storage, session)) {
    drafts.set(field, { value, version: nextVersion++, base, unconfirmed, lostAt: unconfirmed === undefined ? undefined : readsStarted });
  }
  let state = buildState();

  function currentStatus() {
    if (!session) return 'idle';
    if (expired) return 'expired';
    if (offline) return 'offline';
    if (conflicts.size) return 'conflict';
    if (rejected.size) return 'rejected';
    if (!snapshot) return 'connecting';
    return drafts.size || sending || commands.length ? 'saving' : 'synced';
  }

  // The server's project with this member's unsaved edits on top. As in the single-device
  // workflow, an edited input hides the AI decisions that saving it will clear.
  function mergedProject() {
    if (!snapshot) return null;
    if (cache.snapshot === snapshot && cache.draftsVersion === draftsVersion) return cache.project;
    let project = snapshot.project;
    if (drafts.size) {
      project = { ...project, preferences: project.preferences.map(answers => ({ ...answers })), agreement: { ...project.agreement } };
      for (const [field, { value }] of drafts) {
        if (field === 'rules') {
          project.rules = value;
          project.agreement = {};
        } else {
          const { seat, activityId } = parseField(field);
          project.preferences[seat][activityId] = { ...project.preferences[seat][activityId], ...value };
          delete project.agreement[activityId];
        }
      }
    }
    cache = { snapshot, draftsVersion, project };
    return project;
  }

  function buildState(previous) {
    const conflictList = [...conflicts];
    const rejectedList = [...rejected];
    return {
      status: currentStatus(),
      sessionId: session?.sessionId ?? null,
      seat: session?.seat ?? null,
      snapshot,
      project: mergedProject(),
      conflicts: sameItems(previous?.conflicts, conflictList) ? previous.conflicts : conflictList,
      rejected: sameItems(previous?.rejected, rejectedList) ? previous.rejected : rejectedList,
      error,
    };
  }

  // Keeps this member's unsaved edits in the tab's storage, so that a reload of the page does not
  // lose them. A value still being sent is kept as possibly saved, because its request may reach
  // the server even if the page reloads before the reply arrives.
  function storeEdits() {
    const edits = session && !expired ? [...drafts].map(([field, draft]) => [field, {
      value: draft.value,
      base: draft.base,
      unconfirmed: sending?.field === field ? sending.value : draft.unconfirmed,
    }]) : [];
    const text = edits.length ? JSON.stringify({ sessionId: session.sessionId, seat: session.seat, edits }) : null;
    if (text === storedEdits) return;
    storedEdits = text;
    try {
      if (text === null) storage?.removeItem(SHARED_EDITS_KEY);
      else storage?.setItem(SHARED_EDITS_KEY, text);
    } catch { /* storage is blocked or full: the edits are kept on this page only */ }
  }

  function emit() {
    storeEdits();
    const next = buildState(state);
    if (Object.keys(next).some(key => next[key] !== state[key])) {
      state = next;
      for (const listener of [...listeners]) listener();
    }
    checkWaiters();
  }

  // Resolves the promises returned by flush: true once nothing is waiting to be saved,
  // false as soon as something cannot be saved yet.
  function checkWaiters() {
    if (!waiters.length) return;
    if (!session) settleWaiters(true);
    else if (expired || offline || conflicts.size || rejected.size) settleWaiters(false);
    else if (!drafts.size && !sending && !commands.length) settleWaiters(true);
  }
  function settleWaiters(result) {
    const done = waiters;
    waiters = [];
    for (const resolve of done) resolve(result);
  }

  const activityExists = (project, activityId) => project.activities.some(activity => activity.id === activityId);
  const fieldRevision = field => snapshot.fieldRevisions?.[field] ?? 0;
  function serverValue(field) {
    if (field === 'rules') return snapshot.project.rules;
    const { seat, activityId } = parseField(field);
    return snapshot.project.preferences[seat]?.[activityId];
  }
  function stopTyping(field) {
    if (!typing.has(field)) return;
    clearTimer(typing.get(field));
    typing.delete(field);
  }
  function removeDraft(field) {
    if (drafts.delete(field)) draftsVersion++;
    conflicts.delete(field);
    rejected.delete(field);
    stopTyping(field);
  }
  // The edit continues from the saved version given by revision.
  function rebase(draft, revision) {
    if (Number.isSafeInteger(revision)) draft.base = revision;
    draft.unconfirmed = undefined;
  }
  // True while this tab's own request to remove the activity is being sent.
  const removing = activityId => sending?.op?.type === 'removeActivity' && sending.op.activityId === activityId;
  // An edit that matches the saved version is dropped only if this is true. After a lost reply,
  // only a read started later shows whether the server holds the value sent; until one succeeds,
  // the edit is sent instead, and the server's answer settles it.
  const savedValueKnown = draft => draft.unconfirmed === undefined || lastRead > draft.lostAt;

  // Only newer revisions are accepted, so a late reply never rolls the screen back.
  function acceptSnapshot(next) {
    if (!isSnapshot(next) || next.sessionId !== session?.sessionId) return false;
    if (snapshot && next.revision <= snapshot.revision) return false;
    snapshot = next;
    for (const [field, draft] of drafts) {
      if (sending?.field === field) continue;
      const target = parseField(field);
      if (target && !activityExists(snapshot.project, target.activityId)) {
        removeDraft(field);
        if (!removing(target.activityId)) error = REMOVED_ACTIVITY;
      } else if (savedValueKnown(draft) && sameValue(field, draft.value, serverValue(field))) {
        removeDraft(field);
      }
    }
    return true;
  }

  async function request(method, path, { body, token } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
      const response = await fetchImpl(baseUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: globalThis.AbortSignal?.timeout?.(requestTimeoutMs),
      });
      if (response.status === 204) return { status: 204, data: null };
      let data = null;
      try { data = await response.json(); } catch { /* a reply without a JSON body */ }
      return { status: response.status, data };
    } catch {
      return { status: 0, data: null };
    }
  }

  function track(promise) {
    inflight.add(promise);
    const done = () => inflight.delete(promise);
    promise.then(done, done);
    return promise;
  }

  const sessionPath = () => `/api/sessions/${encodeURIComponent(session.sessionId)}`;

  function goOnline() {
    failures = 0;
    if (!offline) return;
    offline = false;
    pump(); // save the edits kept while offline, now that the server answers again
  }
  function goOffline() {
    offline = true;
    failures++;
  }
  function expire(message) {
    expired = true;
    error = message || EXPIRED_ERROR;
    clearPoll();
    failCommands(error);
  }
  function failCommands(message) {
    for (const { resolve } of commands.splice(0)) resolve({ ok: false, error: message });
  }

  function clearPoll() {
    if (pollTimer !== null) clearTimer(pollTimer);
    pollTimer = null;
  }
  function schedulePoll() {
    clearPoll();
    if (!running || !visible || !session || expired || getPromise) return;
    const delay = offline ? retryDelaysMs[Math.min(failures, retryDelaysMs.length) - 1] ?? pollIntervalMs : pollIntervalMs;
    pollTimer = setTimer(() => {
      pollTimer = null;
      runGet();
    }, delay);
  }

  // Reads the project. At most one read runs at a time.
  function runGet() {
    if (getPromise) return getPromise;
    if (!session || expired) return Promise.resolve(false);
    clearPoll();
    const current = session;
    const number = ++readsStarted;
    const since = snapshot ? `?since=${snapshot.revision}` : '';
    const promise = track(request('GET', sessionPath() + since, { token: current.token }).then(({ status, data }) => {
      if (session !== current) return false;
      if (status === 204 || (status === 200 && isSnapshot(data))) {
        lastRead = number;
        if (status === 200) acceptSnapshot(data);
        goOnline();
        if (drafts.size) pump(); // edits kept from before a reload wait for this read
        return true;
      }
      if (status === 401 || status === 404) expire(data?.error);
      else goOffline();
      return false;
    }).finally(() => {
      if (getPromise !== promise) return; // a read for a project this tab has left
      getPromise = null;
      emit();
      if (refreshRequest) {
        const { resolve } = refreshRequest;
        refreshRequest = null;
        resolve(runGet());
      } else {
        schedulePoll();
      }
    }));
    getPromise = promise;
    return promise;
  }

  // Reads the latest version now, or right after a read that is already running.
  function refresh() {
    if (!session || expired) return Promise.resolve(false);
    if (!getPromise) return runGet();
    if (!refreshRequest) {
      let resolve;
      const promise = new Promise(done => { resolve = done; });
      refreshRequest = { promise, resolve };
    }
    return refreshRequest.promise;
  }

  // Sends one change at a time: activity changes first, then edits in the order they were started.
  // Edits wait while offline, so that reconnecting reads first; activity changes fail instead.
  function pump() {
    if (!session || !snapshot || expired || sending) return;
    if (commands.length && !offline) {
      sendCommand(commands.shift());
      return;
    }
    failCommands(OFFLINE_ERROR);
    if (!offline) {
      for (const [field, draft] of drafts) {
        if (conflicts.has(field) || rejected.has(field) || typing.has(field)) continue;
        if (savedValueKnown(draft) && sameValue(field, draft.value, serverValue(field))) {
          removeDraft(field);
          continue;
        }
        saveDraft(field, draft);
        return;
      }
    }
    emit();
  }

  function saveDraft(field, draft) {
    const current = session;
    const op = field === 'rules'
      ? { type: 'setRules', rules: draft.value, base: draft.base }
      : { type: 'setPreference', activityId: parseField(field).activityId, ...draft.value, base: draft.base };
    sending = { field, version: draft.version, value: draft.value };
    emit();
    track(request('PATCH', sessionPath(), { body: { op }, token: current.token }).then(({ status, data }) => {
      if (session !== current) return;
      const sent = sending;
      sending = null;
      if (status === 200) {
        acceptSnapshot(data);
        const latest = drafts.get(field);
        if (latest?.version === sent.version) removeDraft(field);
        else if (latest) rebase(latest, data?.fieldRevisions?.[field]); // typing during the save continues from the saved text
        goOnline();
      } else if (status === 409 && data?.field === field) {
        acceptSnapshot(data.snapshot);
        const latest = drafts.get(field);
        if (latest && sameValue(field, latest.value, data.current)) {
          removeDraft(field);
        } else if (latest && (sameValue(field, sent.value, data.current)
          || (latest.unconfirmed !== undefined && sameValue(field, latest.unconfirmed, data.current)))) {
          rebase(latest, data.fieldRevision); // the server holds a value this tab sent, for example after a lost reply
        } else if (latest) {
          conflicts.add(field);
        }
        goOnline();
      } else if (status === 401) {
        expire(data?.error);
      } else if (status === 404) {
        removeDraft(field);
        error = data?.error || REMOVED_ACTIVITY;
        refresh();
      } else if (status === 0 || status === 429 || status >= 500) {
        const latest = drafts.get(field);
        if (latest) {
          latest.unconfirmed = sent.value; // it may have reached the server
          latest.lostAt = readsStarted;
        }
        goOffline(); // the edit is kept and saved again after the next successful read
      } else {
        if (drafts.get(field)?.version === sent.version) rejected.add(field);
        error = data?.error || SAVE_ERROR;
      }
    }).finally(() => {
      emit();
      pump();
    }));
  }

  // Records an edit. Typed text waits for a pause of delay ms; other changes are sent at once.
  function updateDraft(field, value, delay) {
    const draft = drafts.get(field);
    stopTyping(field);
    // Back to the saved value: nothing to send. Unless that value may be outdated, because a save of
    // this field is running or its reply was lost; then the edit is kept until the server answers.
    if (sending?.field !== field && draft?.unconfirmed === undefined && sameValue(field, value, serverValue(field))) {
      removeDraft(field);
    } else {
      drafts.set(field, { value, version: nextVersion++, base: draft ? draft.base : fieldRevision(field), unconfirmed: draft?.unconfirmed, lostAt: draft?.lostAt });
      draftsVersion++;
      rejected.delete(field); // a changed value is sent again
      if (delay > 0) {
        typing.set(field, setTimer(() => {
          typing.delete(field);
          pump();
        }, delay));
      }
    }
    emit();
    pump();
  }

  // Adding or removing an activity waits only for a change already being sent, not for a typing
  // pause. It is not retried automatically: if a lost request did reach the server, sending it
  // again could add an activity twice.
  function command(op) {
    if (!session || !snapshot || expired) return Promise.resolve({ ok: false, error: 'Open or join a shared project first.' });
    if (session.seat !== 0) return Promise.resolve({ ok: false, error: 'Only the member who created the shared project can change the activities.' });
    if (offline) return Promise.resolve({ ok: false, error: OFFLINE_ERROR });
    const promise = track(new Promise(resolve => commands.push({ op, resolve })));
    emit();
    pump();
    return promise;
  }

  function sendCommand({ op, resolve }) {
    const current = session;
    sending = { op };
    emit();
    track(request('PATCH', sessionPath(), { body: { op }, token: current.token }).then(({ status, data }) => {
      if (session !== current) return resolve({ ok: false, error: LEFT_ERROR });
      let result = { ok: false, error: SAVE_ERROR };
      try {
        if (status === 200) {
          // Accepted while sending still names this change, so edits for an activity it removed are dropped quietly.
          acceptSnapshot(data);
          goOnline();
          result = { ok: true };
        } else {
          const unreachable = status === 0 || status >= 500;
          if (status === 401) expire(data?.error);
          else if (status === 404) refresh();
          else if (unreachable) goOffline();
          result = { ok: false, error: unreachable ? OFFLINE_ERROR : data?.error || SAVE_ERROR };
        }
      } finally {
        sending = null;
        emit(); // the page sees the new state before the caller continues
        resolve(result);
        pump();
      }
    }));
  }

  async function open(path, body, expectedStatus, fallbackError) {
    if (session || opening) throw new Error('Leave the current shared project first.');
    opening = true;
    try {
      const { status, data } = await track(request('POST', path, { body }));
      if (status === 0) throw new Error(OFFLINE_ERROR);
      if (status !== expectedStatus) throw new Error(data?.error || fallbackError);
      if (typeof data?.sessionId !== 'string' || typeof data.token !== 'string' || (data.seat !== 0 && data.seat !== 1) || !isSnapshot(data.snapshot)) {
        throw new Error(fallbackError);
      }
      session = { sessionId: data.sessionId, seat: data.seat, token: data.token };
      try { storage?.setItem(SHARED_SESSION_KEY, JSON.stringify(session)); } catch { /* still usable until this tab closes */ }
      acceptSnapshot(data.snapshot);
      emit();
      schedulePoll();
      return state;
    } finally {
      opening = false;
    }
  }

  const canEdit = () => !!session && !!snapshot && !expired;

  // See flush in the object returned below.
  function flushEdits() {
    const promise = new Promise(resolve => waiters.push(resolve));
    for (const field of [...typing.keys()]) stopTyping(field);
    pump();
    checkWaiters();
    return promise;
  }

  // Saves this member's pending edits before a request that works on the server's copy of the
  // project. Resolves null once everything is saved, otherwise the reason it is not.
  async function saveFirst() {
    const current = session;
    const saved = await flushEdits();
    if (session !== current) return LEFT_ERROR;
    if (saved) return null;
    if (expired) return error || EXPIRED_ERROR;
    return offline ? OFFLINE_ERROR : UNSAVED_ERROR;
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    // Member A creates a shared project; the snapshot includes the invite code for member B.
    create: ({ name, members } = {}) => open('/api/sessions', { name, members }, 201, 'Could not create the shared project.'),
    join: inviteCode => open('/api/sessions/join', { inviteCode }, 200, 'Could not join the shared project.'),

    // Forgets the shared project in this tab. Call flush first to save pending edits.
    leave() {
      session = null;
      snapshot = null;
      for (const field of [...typing.keys()]) stopTyping(field);
      drafts.clear();
      conflicts.clear();
      rejected.clear();
      draftsVersion++;
      sending = null;
      failCommands(LEFT_ERROR);
      getPromise = null; // a read still running belongs to the project being left
      refreshRequest?.resolve(false);
      refreshRequest = null;
      clearPoll();
      offline = false;
      failures = 0;
      expired = false;
      error = null;
      settleWaiters(false); // edits that were still waiting are not saved
      for (const key of [SHARED_SESSION_KEY, SHARED_EDITS_KEY, SHARED_VIEW_KEY]) {
        try { storage?.removeItem(key); } catch { /* nothing was stored */ }
      }
      storedEdits = null;
      emit();
    },

    // Polling runs only between start and stop; both are safe to call repeatedly, as React
    // StrictMode does with effects in development. Edits already made are saved even after stop.
    start() {
      running = true;
      if (session && !expired && pollTimer === null) runGet();
      pump();
    },
    stop() {
      running = false;
      clearPoll();
    },
    // Polling pauses while the page is hidden and reads at once when it is shown again.
    setVisible(isVisible) {
      const next = isVisible !== false;
      if (next === visible) return;
      visible = next;
      if (!visible) clearPoll();
      else if (running) refresh();
    },
    refresh,

    // A policy choice is saved at once; typed text is saved after a pause of saveDelayMs.
    setPreference(activityId, changes = {}) {
      if (!canEdit() || !activityExists(snapshot.project, activityId)) return false;
      const patch = {};
      if (changes.category !== undefined) {
        if (!categoryIds.includes(changes.category)) return false;
        patch.category = changes.category;
      }
      if (changes.reason !== undefined) {
        if (typeof changes.reason !== 'string') return false;
        patch.reason = changes.reason;
      }
      if (!Object.keys(patch).length) return false;
      const field = preferenceField(session.seat, activityId);
      updateDraft(field, { ...drafts.get(field)?.value, ...patch }, patch.category === undefined ? saveDelayMs : 0);
      return true;
    },
    setRules(rules) {
      if (!canEdit() || session.seat !== 0 || typeof rules !== 'string') return false;
      updateDraft('rules', rules, saveDelayMs);
      return true;
    },
    addActivity: title => command({ type: 'addActivity', title }),
    removeActivity: activityId => command({ type: 'removeActivity', activityId }),

    // Asks the server for one activity's AI decision; either member may ask. The server decides
    // from its own copy of the project, so this member's pending edits are saved first. Resolves
    // { ok, error } once the server has accepted or refused the request. The decision reaches both
    // members by polling: snapshot.pendingDecision, then project.agreement or snapshot.decisionErrors.
    // A batch command uses the same acknowledgement and polling path. Stop never waits on edits.
    async requestDecision(activityId, batch, review) {
      if (!canEdit()) return { ok: false, error: 'Open or join a shared project first.' };
      if (!batch && !activityExists(snapshot.project, activityId)) return { ok: false, error: 'This activity no longer exists. It may have been removed on another device.' };
      if (batch?.action !== 'stop') {
        const problem = await saveFirst();
        if (problem) return { ok: false, error: problem };
      }
      const current = session;
      const path = batch ? 'batch' : `decisions/${encodeURIComponent(activityId)}`;
      const { status, data } = await track(request('POST', `${sessionPath()}/${path}`, { body: batch ?? review ?? {}, token: current.token }));
      if (session !== current) return { ok: false, error: LEFT_ERROR };
      let result = { ok: true };
      if (status === 202) {
        acceptSnapshot(data);
        goOnline();
      } else {
        if (status === 0) goOffline();
        else if (status === 401) expire(data?.error);
        else if (status === 404) refresh(); // the activity or the whole project is gone
        result = { ok: false, error: status === 0 ? OFFLINE_ERROR : data?.error || DECISION_ERROR };
      }
      emit();
      return result;
    },

    // Gets the project for the TXT export: saves pending edits, reads the latest version, and checks
    // that no decision is being prepared and every activity has one. Members who export the same
    // revision get the same project, so the same text. Resolves { ok: true, project, revision }
    // or { ok: false, error }.
    async prepareExport() {
      if (!canEdit()) return { ok: false, error: 'Open or join a shared project first.' };
      const problem = await saveFirst();
      if (problem) return { ok: false, error: problem };
      const current = session;
      const read = await refresh();
      if (session !== current) return { ok: false, error: LEFT_ERROR };
      if (!read) return { ok: false, error: expired ? error || EXPIRED_ERROR : OFFLINE_ERROR };
      if (drafts.size || sending || commands.length) return { ok: false, error: 'Your latest edits are still being saved. Export again in a moment.' };
      const latest = snapshot;
      if (latest.pendingDecision) return { ok: false, error: 'An AI decision is still being prepared. Export when it is ready.' };
      const { project } = latest;
      if (!project.activities.length || project.activities.some(activity => !project.agreement[activity.id])) {
        return { ok: false, error: 'Every activity needs an AI decision before the export.' };
      }
      return { ok: true, project, revision: latest.revision };
    },

    // Sends pending edits now, without waiting for a typing pause. Resolves true once nothing is
    // waiting to be saved, or false if something cannot be saved yet (offline, a conflict, a
    // rejected edit, an expired project, or leaving first). An edit for an activity that was
    // removed meanwhile is dropped and reported through error.
    flush: flushEdits,
    // True while an edit or activity change of this tab is not confirmed by the server, for
    // example while offline. Pages use it to warn before leaving.
    hasUnsavedEdits: () => drafts.size > 0 || sending !== null || commands.length > 0,
    // What the page shows, such as the step of the app and the activity being answered. It is kept
    // in the tab's storage for this shared project only, so that a reloaded page can return to it.
    getView() {
      if (!session) return null;
      try {
        const value = JSON.parse(storage?.getItem(SHARED_VIEW_KEY) ?? 'null');
        return value?.sessionId === session.sessionId && value.view && typeof value.view === 'object' ? value.view : null;
      } catch { return null; }
    },
    saveView(view) {
      if (!session) return;
      try { storage?.setItem(SHARED_VIEW_KEY, JSON.stringify({ sessionId: session.sessionId, view })); } catch { /* the step is not kept */ }
    },
    // After a conflict: 'mine' saves this tab's edit over the latest version; 'latest' discards it.
    resolveConflict(field, choice) {
      if (!conflicts.has(field) || (choice !== 'mine' && choice !== 'latest')) return false;
      if (choice === 'latest') {
        removeDraft(field);
      } else {
        conflicts.delete(field);
        rebase(drafts.get(field), fieldRevision(field));
      }
      emit();
      pump();
      return true;
    },
    clearError() {
      if (error === null) return;
      error = null;
      emit();
    },
    // Resolves once no request is running or waiting to be sent. Used by tests.
    async settled() {
      while (inflight.size) await Promise.allSettled([...inflight]);
    },
  };
}

import { MAX_REVIEWS, validChallenge, reviewInput, reviewedDecision } from '../src/challenge.js';
import { stopBatch } from '../src/decisionBatch.js';
import { createHash, randomBytes as cryptoRandomBytes, timingSafeEqual } from 'node:crypto';
import { CATEGORIES, createProject } from '../src/logic.js';

// Shared projects live in this Node process only. Restarting the server clears them.
export const SESSION_LIMITS = Object.freeze({ projectName: 80, memberName: 40, activityTitle: 80, rules: 8000, reason: 2000, activities: 20 });

const HOUR = 60 * 60 * 1000;
const DEFAULTS = {
  roomIdleMs: 12 * HOUR,
  inviteTtlMs: HOUR,
  maxRooms: 50,
  joinFailureLimit: 10,
  joinFailureWindowMs: 10 * 60 * 1000,
  decisionStaleMs: 2 * 60 * 1000,
  sweepIntervalMs: 60 * 1000,
};
// No 0/O, 1/I/L, so codes can be read aloud or copied from a phone screen.
const INVITE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const INVITE_LENGTH = 8;
const categoryIds = CATEGORIES.map(c => c.id);

export class SessionError extends Error {
  constructor(status, message, details = {}) {
    super(message);
    this.name = 'SessionError';
    this.status = status;
    this.details = details;
  }
}

const hashToken = token => createHash('sha256').update(token).digest();
const isText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const isRevision = value => Number.isSafeInteger(value) && value >= 0;
const hasOnly = (object, keys) => Object.keys(object).every(key => keys.includes(key));
const prefKey = (seat, activityId) => `pref:${seat}:${activityId}`;
const formatCode = code => `${code.slice(0, 4)}-${code.slice(4)}`;

export function createSessionStore({ now = Date.now, randomBytes = cryptoRandomBytes, ...options } = {}) {
  const config = { ...DEFAULTS, ...options };
  const rooms = new Map();
  const invites = new Map();
  const joinFailures = new Map();
  let lastSweep = -Infinity;

  const newToken = () => randomBytes(32).toString('base64url');
  function unique(generate, taken) {
    let value;
    do value = generate(); while (taken(value));
    return value;
  }
  function inviteCode() {
    let code = '';
    while (code.length < INVITE_LENGTH) {
      // 248 = 31 * 8: rejecting larger bytes keeps every character equally likely.
      for (const byte of randomBytes(16)) if (byte < 248 && code.length < INVITE_LENGTH) code += INVITE_ALPHABET[byte % INVITE_ALPHABET.length];
    }
    return code;
  }

  const isExpired = (room, time = now()) => room.lastActiveAt + config.roomIdleMs <= time;
  function removeRoom(room) {
    room.pending?.controller.abort();
    if (room.invite) invites.delete(room.invite.code);
    rooms.delete(room.id);
  }
  function expireInvite(room, time = now()) {
    if (!room.invite || room.invite.expiresAt > time) return;
    invites.delete(room.invite.code);
    room.invite = null;
    room.revision++;
  }
  // Cleanup runs while handling requests, so loading the Vite config never starts a timer.
  function sweep() {
    const time = now();
    if (time - lastSweep < config.sweepIntervalMs) return;
    lastSweep = time;
    for (const room of [...rooms.values()]) {
      if (isExpired(room, time)) removeRoom(room);
      else expireInvite(room, time);
    }
    for (const [key, entry] of joinFailures) if (entry.resetAt <= time) joinFailures.delete(key);
  }

  function getRoom(sessionId) {
    sweep();
    const room = typeof sessionId === 'string' ? rooms.get(sessionId) : undefined;
    if (room && !isExpired(room)) return room;
    if (room) removeRoom(room);
    throw new SessionError(404, 'This shared project is no longer available. It may have expired or the server may have restarted.');
  }
  function authorize(sessionId, token) {
    const room = getRoom(sessionId);
    const hash = typeof token === 'string' && token ? hashToken(token) : null;
    const seat = hash ? room.seats.findIndex(s => s && timingSafeEqual(s.tokenHash, hash)) : -1;
    if (seat < 0) throw new SessionError(401, 'This device is no longer a member of the shared project. Join again with a new invite code.');
    room.lastActiveAt = now();
    expireInvite(room);
    return { room, seat };
  }

  function snapshot(room, seat) {
    return {
      sessionId: room.id,
      revision: room.revision,
      seat,
      joined: room.seats.map(Boolean),
      invite: seat === 0 && !room.seats[1] && room.invite ? { code: formatCode(room.invite.code), expiresAt: new Date(room.invite.expiresAt).toISOString() } : null,
      project: structuredClone(room.project),
      fieldRevisions: { ...room.fieldRevisions },
      decisionBatch: room.batch ? { id: room.batch.id, remaining: room.batch.ids.length } : null,
      pendingDecision: room.pending?.activityId ?? null,
      decisionErrors: { ...room.decisionErrors },
    };
  }

  function requireOwner(seat) {
    if (seat !== 0) throw new SessionError(403, 'Only the member who created the shared project can change the rules and activities.');
  }
  function requireActivity(room, activityId) {
    if (typeof activityId !== 'string' || !room.project.activities.some(a => a.id === activityId)) {
      throw new SessionError(404, 'This activity no longer exists. It may have been removed on another device.');
    }
    return activityId;
  }
  const conflict = (room, seat, field, current) => new SessionError(409, 'This was changed on another device. Review the latest version before saving again.',
    { field, current, fieldRevision: room.fieldRevisions[field] ?? 0, snapshot: snapshot(room, seat) });

  // Same rules as the local AI workflow: changed inputs discard the affected decisions.
  function invalidate(room, activityIds) {
    for (const id of activityIds) {
      room.inputRevisions[id] = (room.inputRevisions[id] ?? 0) + 1;
      delete room.project.agreement[id];
      delete room.decisionErrors[id];
    }
    if (room.pending && activityIds.includes(room.pending.activityId)) {
      room.pending.controller.abort();
      room.pending = null;
    }
  }

  const operations = {
    setPreference(room, seat, op) {
      if (!hasOnly(op, ['type', 'activityId', 'category', 'reason', 'base']) || !isRevision(op.base)
        || (op.category === undefined && op.reason === undefined)
        || (op.category !== undefined && !categoryIds.includes(op.category))
        || (op.reason !== undefined && (typeof op.reason !== 'string' || op.reason.length > SESSION_LIMITS.reason))) {
        throw new SessionError(400, 'Choose a valid policy. Keep reasons within 2,000 characters.');
      }
      const activityId = requireActivity(room, op.activityId);
      const key = prefKey(seat, activityId);
      const current = room.project.preferences[seat][activityId];
      if ((room.fieldRevisions[key] ?? 0) !== op.base) throw conflict(room, seat, key, current ?? null);
      const next = { ...current };
      if (op.category !== undefined) next.category = op.category;
      if (op.reason !== undefined) next.reason = op.reason;
      if (current && next.category === current.category && next.reason === current.reason) return false;
      room.project.preferences[seat][activityId] = next;
      room.fieldRevisions[key] = op.base + 1;
      invalidate(room, [activityId]);
      return true;
    },
    setRules(room, seat, op) {
      requireOwner(seat);
      if (!hasOnly(op, ['type', 'rules', 'base']) || typeof op.rules !== 'string' || op.rules.length > SESSION_LIMITS.rules || !isRevision(op.base)) {
        throw new SessionError(400, 'Keep the assignment rules within 8,000 characters.');
      }
      if (room.fieldRevisions.rules !== op.base) throw conflict(room, seat, 'rules', room.project.rules);
      if (op.rules === room.project.rules) return false;
      room.project.rules = op.rules;
      room.fieldRevisions.rules++;
      invalidate(room, room.project.activities.map(a => a.id));
      room.project.agreement = {};
      room.decisionErrors = {};
      return true;
    },
    addActivity(room, seat, op) {
      requireOwner(seat);
      if (!hasOnly(op, ['type', 'title']) || !isText(op.title, SESSION_LIMITS.activityTitle)) throw new SessionError(400, 'Enter an activity name of up to 80 characters.');
      if (room.project.activities.length >= SESSION_LIMITS.activities) throw new SessionError(400, 'A shared project can have up to 20 activities.');
      const id = unique(() => `task-${randomBytes(6).toString('hex')}`, value => room.project.activities.some(a => a.id === value));
      room.project.activities.push({ id, title: op.title.trim(), description: 'Custom activity' });
      room.inputRevisions[id] = 0;
      return true;
    },
    removeActivity(room, seat, op) {
      requireOwner(seat);
      if (!hasOnly(op, ['type', 'activityId'])) throw new SessionError(400, 'Choose an activity to remove.');
      const activityId = requireActivity(room, op.activityId);
      room.project.activities = room.project.activities.filter(a => a.id !== activityId);
      for (const seatIndex of [0, 1]) {
        delete room.project.preferences[seatIndex][activityId];
        delete room.fieldRevisions[prefKey(seatIndex, activityId)];
      }
      invalidate(room, [activityId]);
      delete room.inputRevisions[activityId];
      return true;
    },
  };

  function begin(room, activityId, onlyIfMissing) {
    const id = requireActivity(room, activityId);
    // Any change to the inputs deletes the decision (see invalidate), so a stored one is current.
    if (onlyIfMissing && room.project.agreement[id]) return null;
    if (!room.project.rules.trim()) throw new SessionError(400, 'Enter the assignment rules in Project setup to request a decision.');
    const preferences = room.project.preferences.map(p => p[id]);
    if (!preferences.every(p => categoryIds.includes(p?.category))) throw new SessionError(400, 'Both members need to choose a policy for this activity first.');
    if (room.pending && now() - room.pending.startedAt > config.decisionStaleMs) {
      room.batch = null;
      room.pending.controller.abort();
      room.pending = null;
    }
    const inputRevision = room.inputRevisions[id];
    if (room.pending) {
      if (room.pending.activityId === id && room.pending.inputRevision === inputRevision) return null;
      throw new SessionError(409, 'Another AI decision is in progress. Try again when it finishes.');
    }
    const controller = new AbortController();
    room.pending = { activityId: id, inputRevision, controller, startedAt: now() };
    delete room.decisionErrors[id];
    room.revision++;
    const activity = room.project.activities.find(a => a.id === id);
    const job = {
      sessionId: room.id,
      activityId: id,
      inputRevision,
      signal: controller.signal,
      input: {
        rules: room.project.rules,
        activity: { title: activity.title, description: activity.description || '' },
        preferences: preferences.map(p => ({ category: p.category, reason: p.reason || '' })),
      },
    };
    return job;
  }

  return {
    create({ name, members } = {}) {
      sweep();
      if (!isText(name, SESSION_LIMITS.projectName) || !Array.isArray(members) || members.length !== 2 || !members.every(m => isText(m, SESSION_LIMITS.memberName))) {
        throw new SessionError(400, 'Enter a project name (up to 80 characters) and two member names (up to 40 characters each).');
      }
      if (rooms.size >= config.maxRooms) throw new SessionError(503, 'Too many shared projects are open on this server. Try again later.');
      const time = now();
      const token = newToken();
      const code = unique(inviteCode, value => invites.has(value));
      const project = { ...createProject(name, members[0], members[1]), createdAt: new Date(time).toISOString(), decisionMode: 'ai', rules: '' };
      const room = {
        id: unique(() => randomBytes(16).toString('base64url'), value => rooms.has(value)),
        revision: 1,
        lastActiveAt: time,
        seats: [{ tokenHash: hashToken(token), joinedAt: time }, null],
        invite: { code, expiresAt: time + config.inviteTtlMs },
        project,
        fieldRevisions: { rules: 0 },
        inputRevisions: Object.fromEntries(project.activities.map(a => [a.id, 0])),
        pending: null,
        decisionErrors: {},
      };
      rooms.set(room.id, room);
      invites.set(code, room.id);
      return { sessionId: room.id, seat: 0, token, inviteCode: formatCode(code), snapshot: snapshot(room, 0) };
    },

    join({ inviteCode: input, clientKey = 'unknown' } = {}) {
      sweep();
      const time = now();
      const failures = joinFailures.get(clientKey);
      const activeFailures = failures && failures.resetAt > time ? failures : null;
      if (activeFailures && activeFailures.count >= config.joinFailureLimit) throw new SessionError(429, 'Too many join attempts. Wait a few minutes and try again.');
      const code = typeof input === 'string' ? input.toUpperCase().replace(/[^0-9A-Z]/g, '') : '';
      const room = rooms.get(invites.get(code));
      if (!room || isExpired(room, time) || room.invite?.code !== code || room.invite.expiresAt <= time) {
        const entry = activeFailures ?? { count: 0, resetAt: time + config.joinFailureWindowMs };
        entry.count++;
        joinFailures.set(clientKey, entry);
        throw new SessionError(404, 'This invite code is not valid or has already been used. Ask your teammate for a new code.');
      }
      if (room.seats[1]) throw new SessionError(409, 'This shared project already has two members.');
      const token = newToken();
      room.seats[1] = { tokenHash: hashToken(token), joinedAt: time };
      invites.delete(code);
      room.invite = null;
      room.lastActiveAt = time;
      room.revision++;
      return { sessionId: room.id, seat: 1, token, snapshot: snapshot(room, 1) };
    },

    // Returns null when the caller already has this revision.
    read(sessionId, token, since) {
      const { room, seat } = authorize(sessionId, token);
      return since === room.revision ? null : snapshot(room, seat);
    },

    apply(sessionId, token, op) {
      const { room, seat } = authorize(sessionId, token);
      if (!op || typeof op !== 'object' || Array.isArray(op)) throw new SessionError(400, 'Send one change at a time.');
      const operation = Object.hasOwn(operations, op.type) ? operations[op.type] : null;
      if (!operation) throw new SessionError(400, 'This change is not supported.');
      if (operation(room, seat, op)) {
        room.batch = null;
        room.revision++;
      }
      return snapshot(room, seat);
    },

    // Marks one activity as being decided and returns the exact model input from the server copy.
    // job is null when the same activity and inputs are already being decided, and, with
    // onlyIfMissing, when the activity already has a decision for its current inputs.
    startDecision(sessionId, token, activityId, { onlyIfMissing = false, challenge, revision } = {}) {
      const { room, seat } = authorize(sessionId, token);
      if (challenge !== undefined) {
        const current = room.project.agreement[requireActivity(room, activityId)];
        if (!validChallenge(challenge)) throw new SessionError(400, 'Choose a reason and explain the objection.');
        if (!current || revision !== room.revision || room.pending || room.batch) {
          throw new SessionError(409, 'The project changed or is busy. Review the current decision before trying again.');
        }
        if (current.history?.length >= MAX_REVIEWS) throw new SessionError(409, 'Review limit reached. Ask the instructor.');
        const job = begin(room, activityId, false);
        job.input.review = reviewInput(current, challenge);
        job.seat = seat;
        return { snapshot: snapshot(room, seat), job };
      }
      const job = begin(room, activityId, onlyIfMissing);
      return { snapshot: snapshot(room, seat), job };
    },

    changeBatch(sessionId, token, { action, revision, batchId }) {
      const { room, seat } = authorize(sessionId, token);
      if (action === 'stop') {
        if (!room.batch || batchId !== room.batch.id) throw new SessionError(409, 'This run has already ended.');
        room.batch = null;
        room.revision++;
        return { snapshot: snapshot(room, seat) };
      }
      if (!['all', 'retry'].includes(action)) throw new SessionError(400, 'Unknown batch action.');
      if (room.pending || revision !== room.revision) {
        throw new SessionError(409, 'The project changed or a decision is in progress. Review the latest results and try again.');
      }
      const { activities, preferences, agreement } = room.project;
      const ids = activities.map(a => a.id).filter(id => !agreement[id]
        && preferences.every(member => member[id]?.category)
        && (action === 'all' || room.decisionErrors[id]));
      if (!ids.length) throw new SessionError(400, 'No eligible activities remain.');
      const job = begin(room, ids.shift(), true);
      room.batch = { id: room.revision, ids };
      return { snapshot: snapshot(room, seat), job };
    },

    // Called synchronously after a saved result. Stopping a run leaves its current job intact.
    nextInBatch(job, outcome) {
      const room = rooms.get(job.sessionId);
      if (!room?.batch) return null;
      if (!room.batch.ids.length || stopBatch(outcome.status, outcome.data)) {
        room.batch = null;
        return null;
      }
      return begin(room, room.batch.ids.shift(), true);
    },

    // outcome is the AI result as { status, data }, or { cancelled: true }.
    // Returns false when the result was discarded because the inputs or the project changed.
    finishDecision(job, outcome) {
      const room = rooms.get(job?.sessionId);
      if (!room || room.pending?.controller.signal !== job.signal) return false;
      room.pending = null;
      room.revision++;
      if (outcome?.cancelled || room.inputRevisions[job.activityId] !== job.inputRevision) {
        room.batch = null;
        return false;
      }
      if (outcome?.status === 200) {
        const results = room.project.agreement;
        results[job.activityId] = job.input.review
          ? reviewedDecision(results[job.activityId], { ...job.input.review, seat: job.seat }, outcome.data)
          : outcome.data;
      } else room.decisionErrors[job.activityId] = typeof outcome?.data?.error === 'string' ? outcome.data.error : 'Could not retrieve a decision. Please retry.';
      return true;
    },
  };
}

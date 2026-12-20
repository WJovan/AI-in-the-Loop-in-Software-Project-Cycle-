import { SessionError } from './sessions.js';

const ROUTE_METHODS = { create: ['POST'], join: ['POST'], session: ['GET', 'PATCH'], decision: ['POST'], batch: ['POST'] };
// Logged in place of the real path, which contains the project's ID.
const DECISION_ENDPOINT = '/api/sessions/:id/decisions/:activityId';

function send(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
}

// Same origin rule as the AI endpoint in server/ai.js.
function isSameOrigin(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  try { return !req.headers.origin || new URL(req.headers.origin).host === req.headers.host; } catch { return false; }
}

// Member tokens are accepted only from the Authorization header, never from the URL.
function bearerToken(req) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');
  if (!match) throw new SessionError(401, 'This device has not joined the shared project.');
  return match[1];
}

async function readJson(req, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += Buffer.byteLength(chunk);
    if (size > maxBytes) throw new SessionError(413, 'This change is too large.');
    chunks.push(chunk);
  }
  let data;
  try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { data = null; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new SessionError(400, 'The request could not be read.');
  return data;
}

// ai is the service from createAIService in server/ai.js; without it, decision requests get 503.
// maxEditBytes limits a change (PATCH). It is larger than maxBodyBytes so that any assignment rules
// the page and server/sessions.js accept (8,000 characters) can be saved, even when every character
// takes several bytes in JSON; the store still checks the number of characters.
export function createSessionHandler({ store, ai = null, maxBodyBytes = 16384, maxEditBytes = 65536, logger = console } = {}) {
  // A decision runs after its request has been answered, so it continues when the member who asked
  // closes the page, and both members see the result by polling. The store aborts job.signal when
  // the activity's inputs change or the project is removed, and ignores any result after that.
  async function runDecision(job) {
    const startedAt = Date.now();
    let outcome;
    try {
      outcome = await ai.decide(job.input, { signal: job.signal });
    } catch (error) {
      logger.error('[sessions] Unexpected AI error', error?.message);
      outcome = { status: 502, data: { error: 'AI could not produce a valid suggestion. Please try again.' } };
    }
    const saved = store.finishDecision(job, outcome);
    const nextJob = saved && store.nextInBatch(job, outcome);
    const durationMs = Date.now() - startedAt;
    if (outcome?.cancelled) logger.info('[AI cancelled]', { endpoint: DECISION_ENDPOINT, provider: ai.provider, reason: 'project_changed', durationMs });
    else logger.info('[AI result]', { endpoint: DECISION_ENDPOINT, provider: ai.provider || 'unconfigured', status: outcome?.status, saved, durationMs });
    if (nextJob) await runDecision(nextJob);
  }

  return async (req, res, next) => {
    let url;
    try { url = new URL(req.url ?? '', 'http://localhost'); } catch { return next(); }
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] !== 'api' || parts[1] !== 'sessions') return next();
    const route = parts.length === 2 ? 'create'
      : parts.length === 3 ? (parts[2] === 'join' ? 'join' : 'session')
      : parts.length === 4 && parts[3] === 'batch' ? 'batch'
      : parts.length === 5 && parts[3] === 'decisions' ? 'decision' : null;
    if (!route) return send(res, 404, { error: 'This shared project address does not exist.' });
    const methods = ROUTE_METHODS[route];
    if (!methods.includes(req.method)) return send(res, 405, { error: `Use ${methods.join(' or ')} for this request.` }, { Allow: methods.join(', ') });
    if (!isSameOrigin(req)) return send(res, 403, { error: 'Open the shared project from this app.' });
    if (req.method !== 'GET' && req.headers['content-type']?.split(';')[0] !== 'application/json') return send(res, 415, { error: 'Send the change as JSON.' });
    try {
      if (route === 'session') {
        const token = bearerToken(req);
        if (req.method === 'GET') {
          const since = url.searchParams.has('since') ? Number(url.searchParams.get('since')) : undefined;
          const snapshot = store.read(parts[2], token, since);
          if (!snapshot) {
            res.writeHead(204, { 'Cache-Control': 'no-store' });
            return res.end();
          }
          return send(res, 200, snapshot);
        }
        const body = await readJson(req, maxEditBytes);
        return send(res, 200, store.apply(parts[2], token, body.op));
      }
      // POST /api/sessions/:id/batch starts or stops the shared queue.
      // POST /api/sessions/:id/decisions/:activityId asks for one activity's AI decision; either
      // member may ask. The 202 reply shows the decision as pending; a request for an activity
      // that is already being decided, or already has a decision, starts nothing new.
      if (route === 'decision' || route === 'batch') {
        const token = bearerToken(req);
        const body = await readJson(req, maxBodyBytes);
        if (!ai) throw new SessionError(503, 'AI decisions are not available on this server.');
        let activityId;
        try { if (route === 'decision') activityId = decodeURIComponent(parts[4]); } catch { activityId = null; }
        const { snapshot, job } = route === 'batch'
          ? store.changeBatch(parts[2], token, body)
          : store.startDecision(parts[2], token, activityId, { onlyIfMissing: true, challenge: body.challenge, revision: body.revision });
        send(res, 202, snapshot);
        if (job) runDecision(job).catch(error => logger.error('[sessions] Unexpected AI error', error?.message));
        return;
      }
      const body = await readJson(req, maxBodyBytes);
      if (route === 'create') return send(res, 201, store.create({ name: body.name, members: body.members }));
      return send(res, 200, store.join({ inviteCode: body.inviteCode, clientKey: req.socket?.remoteAddress || 'unknown' }));
    } catch (error) {
      if (error instanceof SessionError) return send(res, error.status, { error: error.message, ...error.details });
      logger.error('[sessions] Unexpected error', error?.message);
      return send(res, 500, { error: 'The shared project request failed. Please try again.' });
    }
  };
}

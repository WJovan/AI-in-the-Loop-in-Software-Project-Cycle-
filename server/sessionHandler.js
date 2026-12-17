import { SessionError } from './sessions.js';

const ROUTE_METHODS = { create: ['POST'], join: ['POST'], session: ['GET', 'PATCH'] };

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

export function createSessionHandler({ store, maxBodyBytes = 16384, logger = console } = {}) {
  return async (req, res, next) => {
    let url;
    try { url = new URL(req.url ?? '', 'http://localhost'); } catch { return next(); }
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] !== 'api' || parts[1] !== 'sessions') return next();
    const route = parts.length === 2 ? 'create' : parts.length === 3 ? (parts[2] === 'join' ? 'join' : 'session') : null;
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
        const body = await readJson(req, maxBodyBytes);
        return send(res, 200, store.apply(parts[2], token, body.op));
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

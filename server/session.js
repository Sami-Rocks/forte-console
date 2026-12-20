import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const digest = value => createHash('sha256').update(value).digest();
const equal = (a, b) => timingSafeEqual(digest(a), digest(b));
const TTL = 8 * 60 * 60;
function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers });
  res.end(JSON.stringify(body));
}
async function jsonBody(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) throw new Error('Invalid content type');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    const bytes = Buffer.from(chunk); size += bytes.length;
    if (size > 4096) throw new Error('Body too large');
    chunks.push(bytes);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function createSessionAuth(env, { secure = true, clock = Date.now } = {}) {
  const username = env.CONSOLE_USERNAME;
  const password = env.CONSOLE_PASSWORD;
  const secret = env.CONSOLE_SESSION_SECRET;
  const configured = Boolean(username && password?.length >= 24 && secret?.length >= 32 && secret !== password &&
    password !== env.FORTE_REPORTING_TOKEN && secret !== env.FORTE_REPORTING_TOKEN);
  const name = secure ? '__Host-forte_session' : 'forte_session';
  const sign = body => createHmac('sha256', secret).update(body).digest('base64url');
  const cookie = (value, maxAge) => name + '=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + maxAge + (secure ? '; Secure' : '');
  const parse = req => (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(name + '='))?.slice(name.length + 1);
  function authenticated(req) {
    if (!configured) return false;
    const value = parse(req);
    if (!value || value.length > 256) return false;
    const parts = value.split('.');
    if (parts.length !== 3 || !/^\d+$/.test(parts[0]) || !/^[A-Za-z0-9_-]{32}$/.test(parts[1])) return false;
    const [exp, nonce, signature] = parts;
    const now = Math.floor(clock() / 1000);
    return +exp > now && +exp <= now + TTL && equal(signature, sign(exp + '.' + nonce));
  }
  const origin = req => env.CONSOLE_ORIGIN || (secure ? 'https://' : 'http://') + req.headers.host;
  let failures = [];
  return {
    configured,
    authenticated,
    require(req, res) {
      if (!configured) { send(res, 503, { error: 'Console authentication is not configured' }); return false; }
      if (!authenticated(req)) { send(res, 401, { error: 'Console sign-in required' }); return false; }
      return true;
    },
    async handle(req, res) {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (!configured) return send(res, 503, { error: 'Console authentication is not configured' });
      if (path === '/api/auth/session') {
        if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' }, { allow: 'GET' });
        return send(res, 200, { authenticated: authenticated(req) });
      }
      if (!['/api/auth/login','/api/auth/logout'].includes(path)) return send(res, 404, { error: 'Unknown auth route' });
      if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' }, { allow: 'POST' });
      if (req.headers.origin !== origin(req)) return send(res, 403, { error: 'Invalid request origin' });
      if (path === '/api/auth/logout') return send(res, 200, { authenticated: false }, { 'set-cookie': cookie('', 0) });
      // Bound password guessing per process. Use one instance or upstream rate limiting for deployments.
      const cutoff = clock() - 5 * 60_000;
      failures = failures.filter(t => t > cutoff);
      if (failures.length >= 20) return send(res, 429, { error: 'Too many sign-in attempts. Try again later.' }, { 'retry-after': '300' });
      let body;
      try { body = await jsonBody(req); }
      catch { return send(res, 400, { error: 'Invalid sign-in request' }); }
      const userValid = typeof body?.username === 'string' && equal(body.username, username);
      const passValid = typeof body?.password === 'string' && equal(body.password, password);
      if (!userValid || !passValid) { failures.push(clock()); return send(res, 401, { error: 'Incorrect username or password' }); }
      const payload = Math.floor(clock() / 1000 + TTL) + '.' + randomBytes(24).toString('base64url');
      return send(res, 200, { authenticated: true }, { 'set-cookie': cookie(payload + '.' + sign(payload), TTL) });
    },
  };
}

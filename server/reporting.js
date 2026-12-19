import { createHash, timingSafeEqual } from 'node:crypto';

const hash = (value) => createHash('sha256').update(value).digest();
export const endpoint = '/api/console/overview';

function send(res, status, value, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers });
  res.end(JSON.stringify(value));
}

export function consoleAuth(env) {
  const user = env.CONSOLE_USERNAME;
  const password = env.CONSOLE_PASSWORD;
  if (!user || !password || password.length < 24 || user.includes(':')) throw new Error('Set CONSOLE_USERNAME and a CONSOLE_PASSWORD of at least 24 characters');
  const expected = hash('Basic ' + Buffer.from(user + ':' + password).toString('base64'));
  return (req, res) => {
    if (timingSafeEqual(expected, hash(req.headers.authorization || ''))) return true;
    send(res, 401, { error: 'Console sign-in required' }, { 'www-authenticate': 'Basic realm="FORTE Console", charset="UTF-8"' });
    return false;
  };
}

export function reportingHandler(env, fetcher = fetch) {
  const base = env.FORTE_API_URL || 'https://forte-backend-436954285663.europe-west2.run.app';
  const token = env.FORTE_REPORTING_TOKEN;
  const upstream = new URL(base);
  if (upstream.username || upstream.password || upstream.search || upstream.hash || !['https:', 'http:'].includes(upstream.protocol)
      || (upstream.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(upstream.hostname))) {
    throw new Error('FORTE_API_URL must use HTTPS (HTTP is permitted only for local testing)');
  }
  return async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== endpoint) return send(res, 404, { error: 'Unknown console API route' });
    if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' }, { allow: 'GET' });
    const days = url.searchParams.get('days') ?? '30';
    const app = url.searchParams.get('app');
    if (!['7', '30', '90'].includes(days) || (app !== null && !/^[a-z0-9-]{1,64}$/.test(app))
        || [...url.searchParams.keys()].some((key) => !['days', 'app'].includes(key))
        || url.searchParams.getAll('days').length > 1 || url.searchParams.getAll('app').length > 1) {
      return send(res, 400, { error: 'Invalid reporting period or app' });
    }
    if (!token) return send(res, 503, { error: 'Reporting credentials are not configured on the console server.' });
    const target = new URL('/api/v1/overview', upstream);
    target.searchParams.set('days', days);
    if (app !== null) target.searchParams.set('app', app);
    try {
      const result = await fetcher(target, {
        headers: { authorization: 'Bearer ' + token, accept: 'application/json' },
        signal: AbortSignal.timeout(15000), redirect: 'error',
      });
      if (!result.ok) {
        const message = result.status === 401 ? 'The console reporting credential was rejected.' : 'FORTE reporting is currently unavailable.';
        return send(res, result.status === 404 ? 404 : 502, { error: message });
      }
      const body = await result.json();
      if (!body?.uptime || !body?.metrics || !Array.isArray(body.alerts)) throw new Error('Invalid reporting response');
      return send(res, 200, body);
    } catch {
      return send(res, 502, { error: 'Unable to reach the FORTE reporting API. Please retry.' });
    }
  };
}

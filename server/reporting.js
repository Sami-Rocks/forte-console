export const endpoint = '/api/console/overview';

function send(res, status, value, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers });
  res.end(JSON.stringify(value));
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
        signal: AbortSignal.timeout(40_000), redirect: 'error',
      });
      if (!result.ok) {
        const message = result.status === 401 ? 'The console reporting credential was rejected.' : 'FORTE reporting is currently unavailable.';
        return send(res, result.status === 404 ? 404 : 502, { error: message });
      }
      const body = await result.json();
      if (!body?.uptime || !body?.metrics || !Array.isArray(body.alerts)) throw new Error('Invalid reporting response');
      if (!Array.isArray(body.metrics.sources)) return send(res, 502, { error: 'FORTE backend is running an outdated reporting revision. Deploy the product-connector backend before using this Console.' });
      return send(res, 200, body);
    } catch {
      return send(res, 502, { error: 'Unable to reach the FORTE reporting API. Please retry.' });
    }
  };
}

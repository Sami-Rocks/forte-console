import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
import { consoleAuth, reportingHandler } from './reporting.js';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const authenticate = consoleAuth(process.env);
if (!process.env.FORTE_REPORTING_TOKEN) throw new Error('FORTE_REPORTING_TOKEN is required');
const report = reportingHandler(process.env);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.json': 'application/json' };

const server = createServer(async (req, res) => {
  if (!authenticate(req, res)) return;
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (pathname.startsWith('/api/')) return report(req, res);
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); return res.end(); }
    const decoded = decodeURIComponent(pathname);
    let path = resolve(root, '.' + decoded);
    if (path !== resolve(root) && !path.startsWith(resolve(root) + sep)) {
      res.writeHead(404); return res.end();
    }
    try { if (!(await stat(path)).isFile()) path = resolve(root, 'index.html'); }
    catch { if (extname(decoded)) { res.writeHead(404); return res.end(); } path = resolve(root, 'index.html'); }
    const content = await readFile(path);
    res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : content);
  } catch { res.writeHead(500); res.end('Console unavailable'); }
});
server.listen(Number(process.env.PORT || 4180), process.env.HOST || '127.0.0.1', () => console.log('FORTE Console server ready'));

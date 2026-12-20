import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { reportingHandler } from './server/reporting.js';
import { createSessionAuth } from './server/session.js';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const report = reportingHandler(env);
  const auth = createSessionAuth(env, { secure: false });
  return {
    plugins: [react(), {
      name: 'forte-reporting',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (!req.url?.startsWith('/api/')) return next();
          // Only a loopback dev server is supported; do not share it on a network.
          if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) {
            res.writeHead(403); return res.end();
          }
          if (req.url.startsWith('/api/auth/')) return auth.handle(req, res);
          if (!auth.require(req, res)) return;
          return report(req, res);
        });
      },
    }],
    server: { host: '127.0.0.1', port: 4180, strictPort: true },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  };
});

# FORTE Console

The console reads the live FORTE reporting backend through a same-origin server proxy. No reporting token is included in the React bundle. The UI never falls back to synthetic figures.

## Local development (Node 24+)

1. Copy `.env.example` to `.env.local` and set `FORTE_REPORTING_TOKEN` from the reporting credential in Google Secret Manager (`forte-reporting-token`, project `forte-551c2`). Do not paste it into chat or prefix the variable with `VITE_`.
2. Run `npm ci`, then `npm run dev`. The dev server binds to loopback at http://127.0.0.1:4180. Never expose Vite directly to the public internet.
3. Run `npm test` and `npm run build`.

An absent or rejected token shows a connection error instead of demo data.

## Production

Run `npm run build` then `npm start` behind HTTPS. The server serves the compiled SPA and proxies only the reporting overview GET endpoint. Configure `FORTE_API_URL`, `FORTE_REPORTING_TOKEN`, and independent `CONSOLE_USERNAME` / `CONSOLE_PASSWORD` secrets (password at least 24 characters). The production server requires human Basic authentication on every route; use a unique random password, never the API reporting token. For Cloud Run, supply `HOST=0.0.0.0` and the platform's `PORT`; inject secrets from Secret Manager. Do not deploy only the static bundle to Firebase Hosting without an authenticated proxy. HTTPS is required when using Basic authentication remotely.

The backend is currently deployed separately. Product ingestion credentials, health URLs and reports must be configured separately before real activity and finance totals appear. Missing data is represented explicitly, and probe success rate is not a time-based uptime SLA.

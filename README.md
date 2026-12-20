# FORTE Console

The Console uses live product reports through a same-origin server proxy. The
browser never receives a backend or product token. Old backend revisions show
an explicit deployment error. A username/password sign-in issues an eight-hour
HttpOnly signed session cookie (Secure in production, SameSite Strict).
Reporting endpoints require the session even in local development. Sign-out
clears the browser cookie; rotating the signing key invalidates issued sessions.
This is a single-admin login; keep one instance for per-process login throttling.

## Local (Node 24+)

In the owner's authenticated Terminal, run `bash scripts/run-local.sh`. Choose
a local password of at least 24 characters. The script securely reads the existing
Forte reporting secret from Google Secret Manager, generates a local session key,
installs dependencies, and starts Vite on `http://localhost:4180`.
No values are printed or written to Git. Alternatively provide the environment
variables in .env.local (ignored by Git). Never prefix a credential with VITE_.

## Production (Cloud Run)

Run `bash scripts/deploy-console.sh` from the repository after verifying the
Forte backend. This creates/reuses a dedicated runtime identity and dedicated
Console secrets; it prompts for a password only when the password secret does
not already exist. Existing secrets are not rotated. The runtime identity is
granted access to these three secrets only. The public service serves the login
page and browser assets; every reporting request requires an authenticated
session. Use HTTPS. Deploy the Dockerfile, not the static dist folder alone.
If a custom domain's forwarded host differs, configure CONSOLE_ORIGIN as the
exact HTTPS origin.

Product finance reports remain separate from Forte cash/profit. Missing values
remain unavailable, and availability statistics reflect only observed checks.

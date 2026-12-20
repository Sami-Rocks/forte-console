#!/usr/bin/env bash
# Credentials remain in this shell's child process, not in any Vite variable or file.
set -euo pipefail
cd "$(dirname "$0")/.."
export CONSOLE_USERNAME="${CONSOLE_USERNAME:-admin}"
if [ -z "${CONSOLE_PASSWORD:-}" ]; then
  read -r -s -p 'Choose a local Console password (24+ characters): ' CONSOLE_PASSWORD
  printf '\n'
fi
if [ "${#CONSOLE_PASSWORD}" -lt 24 ]; then echo 'Console password is too short.' >&2; exit 1; fi
export CONSOLE_PASSWORD
export CONSOLE_SESSION_SECRET="${CONSOLE_SESSION_SECRET:-$(openssl rand -hex 32)}"
export FORTE_REPORTING_TOKEN="$(gcloud secrets versions access latest --secret=forte-reporting-token --project=forte-551c2)"
[ -n "$FORTE_REPORTING_TOKEN" ] || { echo 'Reporting credential unavailable' >&2; exit 1; }
npm ci
exec npm run dev

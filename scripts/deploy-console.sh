#!/usr/bin/env bash
# Run in an authorized owner terminal. Only dedicated Console runtime access is granted.
set -euo pipefail
cd "$(dirname "$0")/.."
project=forte-551c2
identity=forte-console@forte-551c2.iam.gserviceaccount.com
if ! gcloud iam service-accounts describe "$identity" --project "$project" --quiet >/dev/null 2>&1; then
  gcloud iam service-accounts create forte-console --project "$project" --display-name='Forte Console runtime'
fi
# Do not replace secrets that already exist.
if ! gcloud secrets describe forte-console-password --project "$project" --quiet >/dev/null 2>&1; then
  read -r -s -p 'Choose a Console password (24+ characters): ' password; printf '\n'
  [ "${#password}" -ge 24 ] || { echo 'Password too short' >&2; exit 1; }
  printf %s "$password" | gcloud secrets create forte-console-password --project "$project" --data-file=-
  unset password
fi
if ! gcloud secrets describe forte-console-session-secret --project "$project" --quiet >/dev/null 2>&1; then
  openssl rand -hex 32 | tr -d '\n' | gcloud secrets create forte-console-session-secret --project "$project" --data-file=-
fi
for name in forte-reporting-token forte-console-password forte-console-session-secret; do
  gcloud secrets add-iam-policy-binding "$name" --project "$project" --member="serviceAccount:$identity" --role=roles/secretmanager.secretAccessor --quiet >/dev/null
done
gcloud run deploy forte-console --source "$PWD" --project "$project" --region europe-west2 \
  --service-account "$identity" --allow-unauthenticated --max-instances=1 \
  --update-env-vars 'HOST=0.0.0.0,CONSOLE_USERNAME=admin' \
  --update-secrets 'FORTE_REPORTING_TOKEN=forte-reporting-token:latest,CONSOLE_PASSWORD=forte-console-password:latest,CONSOLE_SESSION_SECRET=forte-console-session-secret:latest'
# Public network reachability is needed for the login UI; all reporting requests still require a valid Console session.

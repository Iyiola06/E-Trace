#!/usr/bin/env bash
# Builds and deploys E-TRACE to the Web App created by provision.sh.
# Run in Azure Cloud Shell (or any machine with `az login` done) from the repo root:
#   bash scripts/azure/deploy.sh
# Reads RG and APP from ~/etrace-azure.env, or from the environment.
set -euo pipefail
cd "$(dirname "$0")/../.."
[ -f "$HOME/etrace-azure.env" ] && . "$HOME/etrace-azure.env"
: "${RG:?Set RG (or run provision.sh first)}"
: "${APP:?Set APP (or run provision.sh first)}"

bash scripts/azure/package.sh
echo "Uploading to $APP…"
az webapp deploy -g "$RG" -n "$APP" --src-path etrace-azure.zip --type zip --clean true --restart true -o none
APP_URL="${APP_URL:-https://$APP.azurewebsites.net}"
echo "Waiting for the app to answer (first start can take a few minutes)…"
for i in $(seq 1 60); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$APP_URL/api/health" || true)
  if [ "$code" = "200" ]; then echo "Live: $APP_URL  (health OK)"; exit 0; fi
  sleep 10
done
echo "Deployed, but /api/health did not return 200 yet. Check logs:  az webapp log tail -g $RG -n $APP"
exit 1

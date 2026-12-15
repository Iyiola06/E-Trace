#!/usr/bin/env bash
# Creates the Azure resources for E-TRACE inside ONE existing resource group (your hackathon team's).
# Run in Azure Cloud Shell (Bash), where you are already signed in:
#
#   RG="<your team resource group>" bash scripts/azure/provision.sh
#
# Optional: APP=<globally-unique-name>  LOCATION=<region>  PG_SKU=Standard_B1ms  PLAN_SKU=B1
#           ADMIN_EMAIL=<you@example.com>  (only this address may become the first Super Administrator)
#           (AI extraction on Azure OpenAI is added afterwards by scripts/azure/provision-openai.sh)
#
# Creates (cheapest production-capable tiers):
#   - Azure Database for PostgreSQL Flexible Server, Burstable B1ms, 32 GB, Postgres 16, TLS enforced
#   - App Service plan (Linux, B1) + Web App (Node 22), HTTPS only, health check on /api/health
# Secrets (DB password, SESSION_SECRET) are generated here, stored as App Settings and saved to
# ~/etrace-azure.env (mode 600). They are never printed.
set -euo pipefail

: "${RG:?Set RG to your team resource group name, e.g. RG=team-07-rg}"
az group show -n "$RG" >/dev/null || { echo "Cannot see resource group '$RG'. Check: az account show / Switch directory."; exit 1; }

LOCATION="${LOCATION:-$(az group show -n "$RG" --query location -o tsv)}"
SUFFIX="$(echo "$RG" | md5sum | cut -c1-5)"
APP="${APP:-etrace-$SUFFIX}"
PG="${PG:-$APP-pg}"
PLAN="${PLAN:-$APP-plan}"
DB="etrace"
PG_SKU="${PG_SKU:-Standard_B1ms}"
PLAN_SKU="${PLAN_SKU:-B1}"
PG_ADMIN="etraceadmin"
STATE="$HOME/etrace-azure.env"

# Re-runs keep the same secrets (only the secrets are read back from the saved file).
if [ -f "$STATE" ]; then
  PG_PASS="${PG_PASS:-$(. "$STATE"; echo "${PG_PASS:-}")}"
  SESSION_SECRET="${SESSION_SECRET:-$(. "$STATE"; echo "${SESSION_SECRET:-}")}"
fi
PG_PASS="${PG_PASS:-Et$(openssl rand -hex 20)}"      # upper+lower+digits, URL-safe
SESSION_SECRET="${SESSION_SECRET:-$(openssl rand -hex 32)}"

umask 077
cat > "$STATE" <<STATE_EOF
RG="$RG"
APP="$APP"
PG="$PG"
PLAN="$PLAN"
LOCATION="$LOCATION"
PG_ADMIN="$PG_ADMIN"
PG_PASS="$PG_PASS"
SESSION_SECRET="$SESSION_SECRET"
DATABASE_URL="postgres://$PG_ADMIN:$PG_PASS@$PG.postgres.database.azure.com:5432/$DB"
STATE_EOF
echo "Settings saved to $STATE"
echo "Resource group: $RG   Region: $LOCATION   App: $APP   Database server: $PG"

echo "1/5 PostgreSQL Flexible Server (takes 5-10 minutes)…"
if ! az postgres flexible-server show -g "$RG" -n "$PG" >/dev/null 2>&1; then
  az postgres flexible-server create -g "$RG" -n "$PG" -l "$LOCATION" \
    --tier Burstable --sku-name "$PG_SKU" --storage-size 32 --version 16 \
    --admin-user "$PG_ADMIN" --admin-password "$PG_PASS" \
    --public-access 0.0.0.0 --backup-retention 7 --yes -o none
else
  echo "   exists, keeping it"
fi
az postgres flexible-server db create -g "$RG" -s "$PG" -d "$DB" -o none 2>/dev/null || true

echo "2/5 App Service plan ($PLAN_SKU, Linux)…"
az appservice plan show -g "$RG" -n "$PLAN" >/dev/null 2>&1 || \
  az appservice plan create -g "$RG" -n "$PLAN" -l "$LOCATION" --is-linux --sku "$PLAN_SKU" -o none

echo "3/5 Web App (Node 22)…"
az webapp show -g "$RG" -n "$APP" >/dev/null 2>&1 || \
  az webapp create -g "$RG" -p "$PLAN" -n "$APP" --runtime "NODE:22-lts" -o none

echo "4/5 App settings…"
SETTINGS=(
  "DATABASE_URL=postgres://$PG_ADMIN:$PG_PASS@$PG.postgres.database.azure.com:5432/$DB"
  "PGSSL=true"
  "SESSION_SECRET=$SESSION_SECRET"
  "NODE_ENV=production"
  "ETRACE_DEMO_DATA=${ETRACE_DEMO_DATA:-false}"
  "SCM_DO_BUILD_DURING_DEPLOYMENT=false"
  "WEBSITE_HEALTHCHECK_MAXPINGFAILURES=5"
)
if [ -n "${ADMIN_EMAIL:-}" ]; then SETTINGS+=("ETRACE_ADMIN_EMAIL=$ADMIN_EMAIL"); fi
if [ -n "${GEMINI_API_KEY:-}" ]; then SETTINGS+=("GEMINI_API_KEY=$GEMINI_API_KEY"); fi
az webapp config appsettings set -g "$RG" -n "$APP" --settings "${SETTINGS[@]}" -o none

echo "5/5 Hardening (HTTPS only, TLS 1.2, FTP off, always on, health check)…"
az webapp update -g "$RG" -n "$APP" --https-only true -o none
az webapp config set -g "$RG" -n "$APP" --startup-file "sh startup.sh" \
  --always-on true --min-tls-version 1.2 --ftps-state Disabled --http20-enabled true -o none
az webapp config set -g "$RG" -n "$APP" --generic-configurations '{"healthCheckPath":"/api/health"}' -o none

echo
echo "Done. Next: deploy the code with   bash scripts/azure/deploy.sh"
echo "Then add AI extraction with         bash scripts/azure/provision-openai.sh"
echo "Your app will be at: https://$APP.azurewebsites.net"

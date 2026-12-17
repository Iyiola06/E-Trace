#!/usr/bin/env bash
# Hosts E-TRACE on Azure end to end: database + web app, code deploy, Azure OpenAI extraction.
# Safe to re-run at any time: every step skips what already exists and resumes where it stopped.
#
#   ADMIN_EMAIL="you@example.com" bash scripts/azure/all.sh
#
# RG is detected automatically when you can see exactly one resource group; otherwise pass RG="<name>".
# Optional: ETRACE_DEMO_DATA=true (seed the demo Kano election), SKIP_AI=1, APP, LOCATION, AOAI_LOCATION, MODEL.
set -euo pipefail
cd "$(dirname "$0")/../.."
step() { printf '\n\033[1m=== %s ===\033[0m\n' "$*"; }

step "Step 1/4 · Checking your Azure sign-in"
az account show --query "{Subscription:name, SignedInAs:user.name}" -o table
if [ -f "$HOME/etrace-azure.env" ] && [ -z "${RG:-}" ]; then RG=$(. "$HOME/etrace-azure.env"; echo "${RG:-}"); fi
if [ -z "${RG:-}" ]; then
  mapfile -t GROUPS_SEEN < <(az group list --query "[].name" -o tsv)
  if [ "${#GROUPS_SEEN[@]}" -eq 1 ]; then
    RG="${GROUPS_SEEN[0]}"
    echo "Using your resource group: $RG"
  else
    echo "You can see ${#GROUPS_SEEN[@]} resource groups:"; printf '  %s\n' "${GROUPS_SEEN[@]}"
    echo "Re-run with your team's one, e.g.:  RG=\"<name>\" ADMIN_EMAIL=\"${ADMIN_EMAIL:-you@example.com}\" bash scripts/azure/all.sh"
    exit 1
  fi
fi
if [ -z "${ADMIN_EMAIL:-}" ]; then
  echo "Set ADMIN_EMAIL to your email so nobody else can claim the first Super Administrator account."
  echo "  ADMIN_EMAIL=\"you@example.com\" bash scripts/azure/all.sh"
  exit 1
fi
export RG ADMIN_EMAIL

step "Step 2/4 · Creating the database and web app (about 10 minutes)"
bash scripts/azure/provision.sh
. "$HOME/etrace-azure.env"

step "Step 3/4 · Building and deploying E-TRACE (about 5 minutes)"
bash scripts/azure/deploy.sh

AI_STATUS="skipped (SKIP_AI=1)"
if [ "${SKIP_AI:-}" != "1" ]; then
  step "Step 4/4 · Turning on AI extraction with Azure OpenAI"
  if bash scripts/azure/provision-openai.sh; then
    AI_STATUS="on (Azure OpenAI · ${MODEL:-gpt-4.1-mini})"
  else
    AI_STATUS="NOT on yet: the app works, extraction uses the labelled simulated mode. Fix shown above, then: bash scripts/azure/provision-openai.sh"
  fi
fi

URL="${APP_URL:-https://$APP.azurewebsites.net}"
step "Done"
cat <<SUMMARY
  Your app:        $URL
  Health:          $URL/api/health
  AI extraction:   $AI_STATUS
  Settings saved:  ~/etrace-azure.env (private to you)

  Next:
  1. Open $URL and register with $ADMIN_EMAIL. That account becomes Super Administrator.
  2. Bring your Supabase data across (optional):
       source ~/etrace-azure.env && SOURCE_DATABASE_URL="<Supabase session pooler string>" TARGET_DATABASE_URL="\$DATABASE_URL" npm run db:copy
  3. Automatic deploys from GitHub: docs/AZURE_DEPLOYMENT.md, step 5.
SUMMARY

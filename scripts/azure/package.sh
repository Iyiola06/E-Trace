#!/usr/bin/env bash
# Builds E-TRACE and packs a ready-to-run zip for Azure App Service (Next.js standalone output).
# Output: etrace-azure.zip in the repo root. Used by deploy.sh and the GitHub Actions workflow.
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ "${SKIP_BUILD:-}" != "1" ]; then
  if command -v bun >/dev/null 2>&1; then bun install --frozen-lockfile; else npm install --no-audit --no-fund; fi
  npm run build
fi

rm -rf .azure-deploy etrace-azure.zip
cp -r .next/standalone .azure-deploy
mkdir -p .azure-deploy/.next
cp -r .next/static .azure-deploy/.next/static
cp -r public .azure-deploy/public
cp scripts/azure/startup.sh .azure-deploy/startup.sh
# Never ship local env files.
rm -f .azure-deploy/.env .azure-deploy/.env.*
(cd .azure-deploy && zip -qr ../etrace-azure.zip .)
rm -rf .azure-deploy
echo "Packed etrace-azure.zip ($(du -h etrace-azure.zip | cut -f1))"

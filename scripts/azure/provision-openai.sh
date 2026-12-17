#!/usr/bin/env bash
# Adds Azure OpenAI (Microsoft Foundry) figure extraction to the E-TRACE web app created by provision.sh.
# Run in Azure Cloud Shell from the repo root:
#
#   bash scripts/azure/provision-openai.sh
#
# Optional:
#   AOAI_LOCATION=<region>      First region to try for the AI resource (default: same as the app). If the model is
#                               not offered there, swedencentral and then eastus2 are tried automatically
#                               (change with AOAI_FALLBACK_REGIONS="r1 r2").
#   MODEL=gpt-4.1-mini  MODEL_VERSION=2025-04-14   (vision + strict JSON output; gpt-4.1 / 2025-04-14 is more accurate, costs more)
#   DEPLOY_SKU=GlobalStandard   (cheapest, widest availability; data may be processed in any Azure region.
#                               Use DataZoneStandard or Standard to keep processing in a narrower geography.)
#   CAPACITY=20                 Thousands of tokens per minute.
#   USE_MANAGED_IDENTITY=1      Keyless: the app signs in with its own identity. Needs permission to assign roles;
#                               if your hackathon role cannot, the script tells you and keeps using a key.
# The API key is stored only as an App Setting and is never printed.
set -euo pipefail
[ -f "$HOME/etrace-azure.env" ] && . "$HOME/etrace-azure.env"
: "${RG:?Run provision.sh first (or set RG and APP)}"
: "${APP:?Run provision.sh first (or set RG and APP)}"

BASE_NAME="$APP-ai"   # always from the app name, so re-runs find the same resources
AOAI_LOCATION="${AOAI_LOCATION:-${LOCATION:-$(az group show -n "$RG" --query location -o tsv)}}"
MODEL="${MODEL:-gpt-4.1-mini}"
MODEL_VERSION="${MODEL_VERSION:-2025-04-14}"
DEPLOYMENT="${DEPLOYMENT:-$MODEL}"
DEPLOY_SKU="${DEPLOY_SKU:-GlobalStandard}"
CAPACITY="${CAPACITY:-20}"

# Regions to try, in order: yours first, then two regions with wide model availability.
REGIONS=()
for r in "$AOAI_LOCATION" ${AOAI_FALLBACK_REGIONS:-swedencentral eastus2}; do
  [[ " ${REGIONS[*]} " == *" $r "* ]] || REGIONS+=("$r")
done
DEPLOYED=""
for REGION in "${REGIONS[@]}"; do
  # One resource per region: the first keeps the plain name, others get the region appended.
  if [ "$REGION" = "${REGIONS[0]}" ]; then AOAI="$BASE_NAME"; else AOAI="$BASE_NAME-$REGION"; fi
  echo "Trying $REGION · resource $AOAI · $MODEL $MODEL_VERSION as '$DEPLOYMENT' [$DEPLOY_SKU, ${CAPACITY}K TPM]"

  echo "  1/3 Azure OpenAI resource…"
  if az cognitiveservices account show -g "$RG" -n "$AOAI" >/dev/null 2>&1; then
    echo "      exists, keeping it"
  elif ! az cognitiveservices account create -g "$RG" -n "$AOAI" -l "$REGION" \
         --kind OpenAI --sku S0 --custom-domain "$AOAI" --yes -o none; then
    echo "      could not create the resource in $REGION; trying the next region"
    continue
  fi

  echo "  2/3 Model deployment…"
  if az cognitiveservices account deployment show -g "$RG" -n "$AOAI" --deployment-name "$DEPLOYMENT" >/dev/null 2>&1; then
    echo "      exists, keeping it"; DEPLOYED=1; break
  fi
  if az cognitiveservices account deployment create -g "$RG" -n "$AOAI" \
       --deployment-name "$DEPLOYMENT" --model-name "$MODEL" --model-version "$MODEL_VERSION" \
       --model-format OpenAI --sku-name "$DEPLOY_SKU" --sku-capacity "$CAPACITY" -o none; then
    DEPLOYED=1; break
  fi
  echo "      $MODEL is not available to you in $REGION; trying the next region"
done

if [ -z "$DEPLOYED" ]; then
  echo
  echo "Could not deploy $MODEL in any of: ${REGIONS[*]}."
  echo " - Quota: re-run with CAPACITY=10, or ask the hackathon team on Slack for Azure OpenAI quota."
  echo " - Other regions: re-run with AOAI_FALLBACK_REGIONS=\"francecentral westeurope\"."
  echo " - Another model: re-run with MODEL=gpt-4o MODEL_VERSION=2024-11-20."
  echo "An empty Azure OpenAI resource costs nothing; leftovers can stay or be deleted in the portal."
  exit 1
fi
echo "  Model deployed in $REGION ($AOAI)."

ENDPOINT="https://$AOAI.openai.azure.com/"

echo "  3/3 Connecting the web app…"
AUTH_SETTINGS=()
if [ "${USE_MANAGED_IDENTITY:-}" = "1" ]; then
  PRINCIPAL=$(az webapp identity assign -g "$RG" -n "$APP" --query principalId -o tsv)
  AOAI_ID=$(az cognitiveservices account show -g "$RG" -n "$AOAI" --query id -o tsv)
  if az role assignment create --assignee-object-id "$PRINCIPAL" --assignee-principal-type ServicePrincipal \
       --role "Cognitive Services OpenAI User" --scope "$AOAI_ID" -o none 2>/dev/null; then
    echo "   keyless: managed identity granted 'Cognitive Services OpenAI User'"
    AUTH_SETTINGS=("AZURE_OPENAI_USE_MANAGED_IDENTITY=true")
    az webapp config appsettings delete -g "$RG" -n "$APP" --setting-names AZURE_OPENAI_API_KEY -o none 2>/dev/null || true
  else
    echo "   your role cannot assign roles here; using an API key instead (ask the hackathon team if you need keyless)"
  fi
fi
if [ ${#AUTH_SETTINGS[@]} -eq 0 ]; then
  KEY=$(az cognitiveservices account keys list -g "$RG" -n "$AOAI" --query key1 -o tsv)
  AUTH_SETTINGS=("AZURE_OPENAI_API_KEY=$KEY" "AZURE_OPENAI_USE_MANAGED_IDENTITY=false")
fi
az webapp config appsettings set -g "$RG" -n "$APP" -o none --settings \
  "EXTRACTION_PROVIDER=azure-openai" \
  "AZURE_OPENAI_ENDPOINT=$ENDPOINT" \
  "AZURE_OPENAI_DEPLOYMENT=$DEPLOYMENT" \
  "${AUTH_SETTINGS[@]}"
unset KEY

cat >> "$HOME/etrace-azure.env" <<STATE_EOF
AOAI="$AOAI"
AZURE_OPENAI_ENDPOINT="$ENDPOINT"
AZURE_OPENAI_DEPLOYMENT="$DEPLOYMENT"
STATE_EOF

echo
echo "Done. The app restarts with AI extraction on Azure OpenAI ($DEPLOYMENT)."
echo "Test: open a document in the Evidence Vault → Review → Extract figures. The banner should read 'AI Vision Extraction (Azure OpenAI · …)'."

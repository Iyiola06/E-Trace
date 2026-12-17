# Deploying E-TRACE on Microsoft Azure (AI4Elections Hackathon)

This moves E-TRACE from **Vercel + Supabase** to **Azure App Service + Azure Database for PostgreSQL**,
inside your team's Rise Networks resource group. No application rewrite is needed: E-TRACE already uses
plain Postgres (evidence files included), and Next.js builds a self-contained server.

| Today (Vercel + Supabase)    | On Azure                                                        |
| ---------------------------- | --------------------------------------------------------------- |
| Vercel (hosting)             | **App Service** (Linux, Node 22, plan B1)                        |
| Supabase Postgres            | **Azure Database for PostgreSQL – Flexible Server** (Burstable B1ms, PG 16) |
| Vercel environment variables | App Service **Configuration → Application settings**             |
| Vercel Git deploys           | GitHub Actions workflow `.github/workflows/azure-deploy.yml`     |
| Google Gemini (AI extraction) | **Azure OpenAI** in Microsoft Foundry (`gpt-4.1-mini`, strict JSON output) |

Approximate cost: about US$30/month in total, billed hourly, plus Azure OpenAI pay-per-use (`gpt-4.1-mini` costs a fraction of a US cent per result sheet). These are the cheapest production-capable tiers,
in line with the hackathon's "no high-cost resources" rule.

---

## Fastest way: one line in Cloud Shell (about 20 minutes, mostly waiting)

1. Open <https://portal.azure.com>, switch to the **Rise Networks** directory (profile → **Switch directory**), and open **Cloud Shell** (`>_` in the top bar) in **Bash**.
   If asked about storage, choose **No storage account required**.
2. Paste this, with your own email:

```bash
curl -fsSL https://raw.githubusercontent.com/iyiola06/e-trace/claude/sweet-galileo-k98dz2/scripts/azure/cloudshell.sh | ADMIN_EMAIL="you@example.com" bash
```

It gets the code, then creates the database and web app, deploys E-TRACE, and turns on Azure OpenAI extraction.
If the AI model is not offered in your region, it tries Sweden Central and East US 2 by itself. It ends by printing your app's address.
If you can see more than one resource group, it lists them; paste the line again with `RG="<your team's group>"` added before `ADMIN_EMAIL`.

- **Safe to paste again at any time.** If Cloud Shell disconnects or a step fails, run the same line: finished steps are skipped and it resumes.
- Want the demo Kano election preloaded for judges? Add `ETRACE_DEMO_DATA=true` before `ADMIN_EMAIL`.
- **Register your admin account right away** with the same email. Only that email can become Super Administrator, even if someone else signs up first.
- After the branch is merged, replace `claude/sweet-galileo-k98dz2` in the URL with `main` and add `BRANCH=main` before `ADMIN_EMAIL`.

The sections below are the same work, split into steps, for when you want to run or repeat one part.

## 0. Before you start

1. Accept the invitation (done ✅).
2. Open <https://portal.azure.com>. Click your profile (top right), choose **Switch directory**, and pick **Rise Networks / Default Directory**.
3. Search **Resource groups** and note your team's group name (for example `ai4e-team-07`). You will type it below as `RG`.
4. Open **Cloud Shell**: the `>_` icon in the top bar. Choose **Bash**. If it asks about storage, choose **No storage account required**.
   You are already signed in there, with exactly the permissions the hackathon gave you.

> You may **create resources inside your group**, but you may **not create resource groups**. These scripts only create resources inside `RG`.

## 1. Get the code into Cloud Shell

```bash
git clone https://github.com/iyiola06/e-trace.git && cd e-trace
```

(If the repo is private, create a GitHub personal access token with read access and use
`git clone https://<token>@github.com/iyiola06/e-trace.git`, or upload a zip through Cloud Shell's **Upload** button.)

Install Bun, which the project uses to install packages from its lockfile:

```bash
curl -fsSL https://bun.sh/install | bash && source ~/.bashrc
```

## 2. Create the Azure resources (about 10 minutes)

```bash
RG="<your team resource group>" ADMIN_EMAIL="<your email>" bash scripts/azure/provision.sh
```

Optional additions on the same line: `APP="etrace-yourteam"` (choose the web address), `LOCATION="southafricanorth"` (the Azure region nearest Nigeria; by default the group's own region is used).

This creates:
- the Postgres server `<app>-pg` with database `etrace`, TLS required, 7-day backups;
- the App Service plan and the web app, HTTPS only, TLS 1.2, FTP off, health check on `/api/health`;
- all settings (`DATABASE_URL`, `PGSSL=true`, `SESSION_SECRET`, `NODE_ENV=production`, …).

The generated passwords are **never printed**. They are saved to `~/etrace-azure.env` (readable only by you).
Re-running the script is safe: it keeps the existing resources and secrets.

## 3. Deploy the app

```bash
bash scripts/azure/deploy.sh
```

This builds the app, packs `etrace-azure.zip`, uploads it, and waits until `https://<app>.azurewebsites.net/api/health` answers `200`.
The database tables are created automatically on first start.

## 3b. Turn on AI extraction with Azure OpenAI (about 2 minutes)

```bash
bash scripts/azure/provision-openai.sh
```

This creates an **Azure OpenAI** resource (`<app>-ai`) and deploys **`gpt-4.1-mini`**, a model that can read photos and is forced
to answer in E-TRACE's exact JSON format. It then gives the web app the endpoint and key. The key is stored only as an App Setting and never printed.

- If the model is not offered in your region, the script tries `swedencentral`, then `eastus2`, by itself (change with `AOAI_FALLBACK_REGIONS="…"`).
- For better handwriting accuracy at higher cost: `MODEL=gpt-4.1 bash scripts/azure/provision-openai.sh`.
- For keyless sign-in (no API key at all): `USE_MANAGED_IDENTITY=1 bash scripts/azure/provision-openai.sh`. This needs permission to
  assign roles. If your hackathon role lacks it, the script says so and safely keeps using a key.
- The default `GlobalStandard` deployment may process images in any Azure region. Where data must stay in one geography, use
  `DEPLOY_SKU=DataZoneStandard` (or `Standard`).

**Test it:** sign in → **Evidence Vault** → open a result sheet → **Review** → **Extract figures**. The banner should read
**"AI Vision Extraction (Azure OpenAI · gpt-4.1-mini-…)"**. Every figure is still only a *proposal* until two humans confirm it.
Photos and scans (JPEG/PNG/WebP) are the supported input. If Azure refuses a PDF, the reviewer is told to upload a photo instead.

## 4. Move your existing data from Supabase (skip if you want a fresh start)

1. Supabase → **Connect** → copy the **Session pooler** connection string. It works over IPv4, which Cloud Shell needs; the "Direct" string is IPv6-only.
2. Run:

```bash
source ~/etrace-azure.env
SOURCE_DATABASE_URL="<supabase session pooler string>" TARGET_DATABASE_URL="$DATABASE_URL" npm run db:copy
```

The copy reads from Supabase and **never changes it**. It copies users, the ledger, the audit chain and every evidence file,
then checks row counts and that the **audit-chain hash matches on both sides**. If it is interrupted, run it again: it resumes.
Database triggers keep the audit chain and evidence files tamper-proof on Azure, exactly as on Supabase.

**Clean cut-over:** do one copy now to test. On switch-over day, stop using the Vercel site, run the same command
once more (it only adds what is new), then share the Azure URL.

## 5. Automatic deploys from GitHub (recommended)

So every push to `main` deploys itself, like Vercel did:

1. Allow publish-profile deploys for the app, then download the profile:

```bash
source ~/etrace-azure.env
az resource update -g "$RG" --namespace Microsoft.Web --resource-type basicPublishingCredentialsPolicies --parent "sites/$APP" -n scm --set properties.allow=true -o none
```

```bash
az webapp deployment list-publishing-profiles -g "$RG" -n "$APP" --xml
```

2. GitHub → repo **Settings → Secrets and variables → Actions**:
   - **Secrets** tab → `AZURE_WEBAPP_PUBLISH_PROFILE` = the whole XML output above.
   - **Variables** tab → `AZURE_WEBAPP_NAME` = your app name (`echo $APP`).
3. GitHub → **Actions → Deploy to Azure App Service → Run workflow**. From then on, every push to `main` runs tests, deploys, and checks health.

The workflow stays switched off until `AZURE_WEBAPP_NAME` is set, so it never fails before you are ready.

## 6. Day-to-day management

| Task | Command (Cloud Shell, after `source ~/etrace-azure.env`) |
| --- | --- |
| Live logs | `az webapp log tail -g $RG -n $APP` (first time: `az webapp log config -g $RG -n $APP --docker-container-logging filesystem`) |
| Restart app | `az webapp restart -g $RG -n $APP` |
| Change a setting | `az webapp config appsettings set -g $RG -n $APP --settings GEMINI_API_KEY=...` |
| Pause the database when not in use | `az postgres flexible-server stop -g $RG -n $PG` (Azure restarts it automatically after 7 days) |
| Start the database | `az postgres flexible-server start -g $RG -n $PG` |
| Connect with psql | `psql "$DATABASE_URL"` |
| Allow your laptop to reach the DB | `az postgres flexible-server firewall-rule create -g $RG -n $PG -r my-laptop --start-ip-address <your IP> --end-ip-address <your IP>` |
| Costs | Portal → your resource group → **Cost analysis** |
| AI usage and quota | Portal → `<app>-ai` → **Go to Foundry portal** → Deployments / Metrics |
| Switch AI model | `az webapp config appsettings set -g $RG -n $APP --settings AZURE_OPENAI_DEPLOYMENT=<deployment name>` |

In the portal, all of this is under your resource group: the **App Service** (Overview, Configuration, Log stream, Deployment Center)
and the **Azure Database for PostgreSQL flexible server** (Overview, Networking, Backup and restore).

## 7. Retire Vercel and Supabase (only after Azure is verified)

1. Sign in on the Azure URL with your admin account and check elections, evidence images and the audit log.
2. Vercel → project → **Settings → Pause project** (or delete it once you are sure).
3. Supabase → **Pause project**. Keep it for a week as a fallback, then delete it.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `MissingSubscriptionRegistration` / "namespace not registered" | Only a subscription owner can fix this. Ask the AI4Elections team on Slack to register `Microsoft.Web` and `Microsoft.DBforPostgreSQL`. |
| `AuthorizationFailed` | Your role does not allow that resource type or SKU. Send the exact error to the tech team on Slack. |
| SKU/region "not available" or quota error | Re-run with another region, e.g. `LOCATION=westeurope`, or `PG_SKU=Standard_B2s`. |
| Site shows "Application Error" | `az webapp log tail …`. Usually a missing setting: `DATABASE_URL`, or a `SESSION_SECRET` shorter than 32 characters. |
| `/api/health` returns 503 | The database is stopped or unreachable. Start it and check Networking → "Allow public access from any Azure service". |
| Web app name taken | Re-run provision with `APP=etrace-<something-unique>`. |
| Extraction banner says "Simulated extraction" | The "Fallback reason" line says why. `DEPLOYMENT_NOT_FOUND`: check `AZURE_OPENAI_DEPLOYMENT`. `UPSTREAM_AUTH`: re-run `provision-openai.sh`. `UPSTREAM_RATE_LIMITED`: raise `CAPACITY`. |

## What changed in the code for Azure

- `lib/server/net.ts`: Azure's front end sends the client address as `ip:port`. The port is now stripped, and `x-client-ip` is recognised.
  Without this, login rate limiting would never trigger, because each attempt arrives from a new port. Covered by `lib/server/net.test.ts`.
- `scripts/azure/*`: provisioning, packaging (Next.js standalone + static files + `startup.sh`), and deploy.
- `scripts/copy-db.ts` (`npm run db:copy`): a version-independent, resumable, verified Postgres-to-Postgres copy.
- `.github/workflows/azure-deploy.yml`: push-to-deploy.
- `lib/server/extraction/*`: AI extraction now runs on **Azure OpenAI** through the v1 REST API
  (`https://<resource>.openai.azure.com/openai/v1/chat/completions`, no SDK). Output is forced by a strict JSON schema, auth is by API key or
  App Service managed identity, and refusals, content filtering, truncation, quota and timeouts each give a clear reason.
  Gemini remains as an optional alternate (`EXTRACTION_PROVIDER=gemini`). Covered by `lib/server/extraction/azureOpenAI.test.ts`.
- `scripts/azure/provision-openai.sh`: creates the Azure OpenAI resource and model deployment (with automatic region fallback), and connects the app.
- `scripts/azure/all.sh` + `scripts/azure/cloudshell.sh`: the one-line path above. Detects your resource group and resumes safely when re-run.
- `lib/server/auth.ts`: with `ETRACE_ADMIN_EMAIL` set, that email becomes Super Administrator as long as none exists, even if strangers registered
  first on the fresh public URL. Before, an early stranger sign-up could lock the owner out of admin for good.

Verified locally (and the whole one-line flow was dry-run against an Azure CLI simulator that ran the real package, a real TLS Postgres and a contract-checking Azure OpenAI mock): the packaged zip was started with `startup.sh` exactly as App Service runs it (`PORT=8080`), and
the full API smoke suite passed. Login rate limiting returns 429 after 8 failures with Azure-style `ip:port` headers.
The copy produced byte-identical evidence files, ledger and audit chain, and a re-run added nothing.

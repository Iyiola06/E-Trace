/**
 * Azure OpenAI (Microsoft Foundry) vision extraction over the v1 REST API:
 *   POST https://<resource>.openai.azure.com/openai/v1/chat/completions   (no api-version needed)
 * Body carries the DEPLOYMENT name as `model`. Output is forced to the strict JSON schema.
 * Plain fetch: no SDK dependency.
 *
 * Auth, in order of preference:
 *   - AZURE_OPENAI_API_KEY            -> `api-key` header
 *   - AZURE_OPENAI_USE_MANAGED_IDENTITY=true on App Service -> Entra token from the app's managed identity
 *     (the identity needs the "Cognitive Services OpenAI User" role on the Azure OpenAI resource).
 */
import { EXTRACTION_JSON_SCHEMA, ExtractionError, SYSTEM_INSTRUCTION, USER_PROMPT, type ProviderResult } from './prompt';

export interface AzureOpenAIConfig {
  endpoint: string;
  deployment: string;
  apiKey?: string;
  useManagedIdentity: boolean;
  timeoutMs: number;
}

type Env = Record<string, string | undefined>;
type FetchLike = typeof fetch;

export function azureConfigFromEnv(env: Env = process.env): AzureOpenAIConfig | null {
  const endpoint = env.AZURE_OPENAI_ENDPOINT?.trim();
  if (!endpoint) return null;
  const apiKey = env.AZURE_OPENAI_API_KEY?.trim() || undefined;
  const useManagedIdentity = env.AZURE_OPENAI_USE_MANAGED_IDENTITY === 'true';
  if (!apiKey && !useManagedIdentity) return null;
  return {
    endpoint,
    deployment: env.AZURE_OPENAI_DEPLOYMENT?.trim() || 'gpt-4.1-mini',
    apiKey,
    useManagedIdentity,
    timeoutMs: Number(env.AZURE_OPENAI_TIMEOUT_MS) || 90_000,
  };
}

/** Accepts the endpoint as the portal shows it, with or without a trailing slash or "/openai/v1". */
export function azureChatUrl(endpoint: string): string {
  const base = endpoint
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/openai(\/v1)?$/i, '');
  return `${base}/openai/v1/chat/completions`;
}

export function buildAzureRequestBody(deployment: string, mimeType: string, base64Data: string) {
  const dataUrl = `data:${mimeType};base64,${base64Data}`;
  const documentPart =
    mimeType === 'application/pdf'
      ? { type: 'file', file: { filename: 'result-sheet.pdf', file_data: dataUrl } }
      : { type: 'image_url', image_url: { url: dataUrl, detail: 'high' } };
  return {
    model: deployment,
    messages: [
      { role: 'system', content: SYSTEM_INSTRUCTION },
      { role: 'user', content: [{ type: 'text', text: USER_PROMPT }, documentPart] },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: { name: 'election_result_extraction', strict: true, schema: EXTRACTION_JSON_SCHEMA },
    },
    max_completion_tokens: 8192,
  };
}

// ---- Managed identity (App Service) ------------------------------------------------------------
let cachedToken: { token: string; expiresAt: number } | null = null;

/** Test hook. */
export function resetManagedIdentityCache() {
  cachedToken = null;
}

async function managedIdentityToken(env: Env, fetchImpl: FetchLike): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt - 5 * 60_000 > now) return cachedToken.token;
  const endpoint = env.IDENTITY_ENDPOINT;
  const header = env.IDENTITY_HEADER;
  if (!endpoint || !header) {
    throw new ExtractionError(
      'MANAGED_IDENTITY_UNAVAILABLE',
      'AZURE_OPENAI_USE_MANAGED_IDENTITY is on, but no managed identity is enabled for this app (App Service → Identity → System assigned → On).',
      503
    );
  }
  const url = new URL(endpoint);
  url.searchParams.set('resource', 'https://cognitiveservices.azure.com');
  url.searchParams.set('api-version', '2019-08-01');
  if (env.AZURE_CLIENT_ID) url.searchParams.set('client_id', env.AZURE_CLIENT_ID);
  const res = await fetchImpl(url, { headers: { 'X-IDENTITY-HEADER': header } });
  if (!res.ok) {
    throw new ExtractionError('MANAGED_IDENTITY_FAILED', `Managed identity token request failed (HTTP ${res.status}).`, 503);
  }
  const body = (await res.json()) as { access_token?: string; expires_on?: string | number };
  if (!body.access_token) throw new ExtractionError('MANAGED_IDENTITY_FAILED', 'Managed identity returned no token.', 503);
  const expiresOn = Number(body.expires_on);
  cachedToken = { token: body.access_token, expiresAt: Number.isFinite(expiresOn) ? expiresOn * 1000 : now + 30 * 60_000 };
  return cachedToken.token;
}

// ---- Call ------------------------------------------------------------------------------------
interface ChatResponse {
  model?: string;
  choices?: Array<{ finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }>;
  error?: { code?: string; message?: string };
}

function upstreamMessage(body: ChatResponse | null): string {
  const m = body?.error?.message ?? '';
  return m.length > 300 ? `${m.slice(0, 300)}…` : m;
}

export async function extractWithAzureOpenAI(
  cfg: AzureOpenAIConfig,
  mimeType: string,
  base64Data: string,
  opts: { fetchImpl?: FetchLike; env?: Env } = {}
): Promise<ProviderResult> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cfg.apiKey) headers['api-key'] = cfg.apiKey;
  else headers.Authorization = `Bearer ${await managedIdentityToken(opts.env ?? process.env, fetchImpl)}`;

  let res: Response;
  try {
    res = await fetchImpl(azureChatUrl(cfg.endpoint), {
      method: 'POST',
      headers,
      body: JSON.stringify(buildAzureRequestBody(cfg.deployment, mimeType, base64Data)),
      signal: AbortSignal.timeout(cfg.timeoutMs),
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    throw new ExtractionError(
      timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNREACHABLE',
      timedOut ? 'Azure OpenAI did not answer in time.' : 'Could not reach the Azure OpenAI endpoint.',
      timedOut ? 504 : 502
    );
  }

  const body = (await res.json().catch(() => null)) as ChatResponse | null;
  if (!res.ok) {
    const detail = upstreamMessage(body);
    switch (res.status) {
      case 401:
      case 403:
        throw new ExtractionError('UPSTREAM_AUTH', 'Azure OpenAI rejected the credentials (check AZURE_OPENAI_API_KEY or the managed identity role).', 502);
      case 404:
        throw new ExtractionError('DEPLOYMENT_NOT_FOUND', `Azure OpenAI deployment "${cfg.deployment}" was not found at this endpoint.`, 502);
      case 429:
        throw new ExtractionError('UPSTREAM_RATE_LIMITED', 'Azure OpenAI quota reached. Try again shortly, or raise the deployment capacity.', 429);
      case 400:
        if (body?.error?.code === 'content_filter') {
          throw new ExtractionError('CONTENT_FILTERED', 'Azure content filtering blocked this document.', 422);
        }
        throw new ExtractionError(
          'UPSTREAM_BAD_REQUEST',
          mimeType === 'application/pdf'
            ? `Azure OpenAI could not read this PDF${detail ? ` (${detail})` : ''}. Upload a photo or scan (PNG/JPEG) of the sheet instead.`
            : `Azure OpenAI rejected the request${detail ? `: ${detail}` : '.'}`,
          502
        );
      default:
        throw new ExtractionError('UPSTREAM_ERROR', `Azure OpenAI returned HTTP ${res.status}${detail ? `: ${detail}` : '.'}`, 502);
    }
  }

  const choice = body?.choices?.[0];
  if (choice?.message?.refusal) {
    throw new ExtractionError('MODEL_REFUSED', `The model declined to transcribe this document: ${choice.message.refusal}`, 422);
  }
  if (choice?.finish_reason === 'content_filter') {
    throw new ExtractionError('CONTENT_FILTERED', 'Azure content filtering blocked the model output.', 422);
  }
  if (choice?.finish_reason === 'length') {
    throw new ExtractionError('TRUNCATED', 'The model output was cut off before it finished. Try a clearer or smaller image.', 502);
  }
  const text = (choice?.message?.content ?? '').trim();
  if (!text) throw new ExtractionError('EMPTY_RESPONSE', 'Model returned an empty response.', 502);
  return { text, modelLabel: `Azure OpenAI · ${body?.model || cfg.deployment}` };
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  azureChatUrl,
  azureConfigFromEnv,
  buildAzureRequestBody,
  extractWithAzureOpenAI,
  resetManagedIdentityCache,
  type AzureOpenAIConfig,
} from './azureOpenAI';
import { EXTRACTION_JSON_SCHEMA, ExtractionError } from './prompt';
import { DocumentExtractionSchema } from '../../data/extractionSchema';

// ---- Strict structured-output rules (Azure OpenAI docs) -----------------------------------------
const FORBIDDEN = ['minLength', 'maxLength', 'pattern', 'format', 'minimum', 'maximum', 'multipleOf',
  'patternProperties', 'unevaluatedProperties', 'propertyNames', 'minProperties', 'maxProperties',
  'unevaluatedItems', 'contains', 'minContains', 'maxContains', 'minItems', 'maxItems', 'uniqueItems'];

function walk(node: unknown, path: string, visit: (n: Record<string, unknown>, p: string) => void) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${path}[${i}]`, visit));
  const obj = node as Record<string, unknown>;
  visit(obj, path);
  for (const [k, v] of Object.entries(obj)) walk(v, `${path}.${k}`, visit);
}

test('extraction schema satisfies strict structured-output rules', () => {
  let objects = 0;
  let props = 0;
  walk(EXTRACTION_JSON_SCHEMA, '$', (n, p) => {
    for (const k of FORBIDDEN) assert.ok(!(k in n) || p.endsWith('.properties'), `${p} uses unsupported keyword ${k}`);
    if (n.type === 'object') {
      objects++;
      assert.equal(n.additionalProperties, false, `${p} must set additionalProperties: false`);
      const keys = Object.keys((n.properties ?? {}) as object);
      props += keys.length;
      assert.deepEqual([...(n.required as string[])].sort(), keys.sort(), `${p} must require every property`);
    }
  });
  assert.ok(objects >= 5);
  assert.ok(props <= 100, `at most 100 properties, got ${props}`);
});

// A response that satisfies the JSON schema must also satisfy the app's Zod schema.
const bb = { x: 0.1, y: 0.2, width: 0.3, height: 0.05 };
const t = (value: string | null, confidence = 0.9) => ({ value, confidence, boundingBox: bb });
const n = (value: number | null, confidence = 0.9) => ({ value, confidence, boundingBox: bb });
export const SAMPLE_EXTRACTION = {
  documentType: t('EC8A'),
  layoutSection: t('Polling unit result'),
  pollingUnitName: t('Kofar Wambai Primary School'),
  pollingUnitCode: t('20-05-07-003'),
  accreditedVoters: n(412),
  candidates: [
    { party: t('APC'), candidateName: t(null, 0.2), votes: n(180) },
    { party: t('PDP'), candidateName: t(null, 0.2), votes: n(151) },
  ],
  totalValidVotes: n(331),
  rejectedBallots: n(9),
  statedTotalVotes: n(340),
};

test('sample model output passes the Zod schema', () => {
  assert.ok(DocumentExtractionSchema.safeParse(SAMPLE_EXTRACTION).success);
});

// ---- Config & URL ------------------------------------------------------------------------------
test('config: needs endpoint plus a key or managed identity', () => {
  assert.equal(azureConfigFromEnv({}), null);
  assert.equal(azureConfigFromEnv({ AZURE_OPENAI_ENDPOINT: 'https://x.openai.azure.com/' }), null);
  const c = azureConfigFromEnv({ AZURE_OPENAI_ENDPOINT: 'https://x.openai.azure.com/', AZURE_OPENAI_API_KEY: 'k' });
  assert.equal(c?.deployment, 'gpt-4.1-mini');
  const mi = azureConfigFromEnv({ AZURE_OPENAI_ENDPOINT: 'https://x', AZURE_OPENAI_USE_MANAGED_IDENTITY: 'true', AZURE_OPENAI_DEPLOYMENT: 'gpt-4.1' });
  assert.equal(mi?.useManagedIdentity, true);
  assert.equal(mi?.deployment, 'gpt-4.1');
});

test('chat URL is normalised from any portal endpoint form', () => {
  const want = 'https://etrace-ai.openai.azure.com/openai/v1/chat/completions';
  for (const e of [
    'https://etrace-ai.openai.azure.com',
    'https://etrace-ai.openai.azure.com/',
    'https://etrace-ai.openai.azure.com/openai/v1/',
    'https://etrace-ai.openai.azure.com/openai',
  ]) assert.equal(azureChatUrl(e), want);
  assert.equal(azureChatUrl('https://x.services.ai.azure.com/'), 'https://x.services.ai.azure.com/openai/v1/chat/completions');
});

test('request body: deployment as model, strict json_schema, high-detail image', () => {
  const b = buildAzureRequestBody('gpt-4.1-mini', 'image/jpeg', 'QUJD');
  assert.equal(b.model, 'gpt-4.1-mini');
  assert.equal(b.response_format.type, 'json_schema');
  assert.equal(b.response_format.json_schema.strict, true);
  const user = b.messages[1].content as Array<Record<string, unknown>>;
  assert.deepEqual(user[1], { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,QUJD', detail: 'high' } });
  assert.equal(b.messages[0].role, 'system');
  const pdf = buildAzureRequestBody('d', 'application/pdf', 'UERG').messages[1].content as Array<Record<string, unknown>>;
  assert.equal(pdf[1].type, 'file');
});

// ---- Calls -------------------------------------------------------------------------------------
const cfg: AzureOpenAIConfig = { endpoint: 'https://x.openai.azure.com', deployment: 'gpt-4.1-mini', apiKey: 'secret', useManagedIdentity: false, timeoutMs: 5000 };

function fakeFetch(status: number, body: unknown, seen: Array<{ url: string; init?: RequestInit }> = []) {
  return (async (url: string | URL, init?: RequestInit) => {
    seen.push({ url: String(url), init });
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

test('success: sends api-key, returns JSON text and model label', async () => {
  const seen: Array<{ url: string; init?: RequestInit }> = [];
  const r = await extractWithAzureOpenAI(cfg, 'image/png', 'QUJD', {
    fetchImpl: fakeFetch(200, { model: 'gpt-4.1-mini-2025-04-14', choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(SAMPLE_EXTRACTION) } }] }, seen),
  });
  assert.equal(seen[0].url, 'https://x.openai.azure.com/openai/v1/chat/completions');
  assert.equal((seen[0].init?.headers as Record<string, string>)['api-key'], 'secret');
  assert.equal(r.modelLabel, 'Azure OpenAI · gpt-4.1-mini-2025-04-14');
  assert.deepEqual(JSON.parse(r.text), SAMPLE_EXTRACTION);
});

async function expectCode(p: Promise<unknown>, code: string, status?: number) {
  await assert.rejects(p, (e: unknown) => {
    assert.ok(e instanceof ExtractionError);
    assert.equal(e.code, code);
    if (status) assert.equal(e.status, status);
    assert.ok(!e.message.includes('secret'), 'never leak the key');
    return true;
  });
}

test('failures map to clear codes', async () => {
  await expectCode(extractWithAzureOpenAI(cfg, 'image/png', 'x', { fetchImpl: fakeFetch(401, { error: { message: 'bad key secret' } }) }), 'UPSTREAM_AUTH');
  await expectCode(extractWithAzureOpenAI(cfg, 'image/png', 'x', { fetchImpl: fakeFetch(404, {}) }), 'DEPLOYMENT_NOT_FOUND');
  await expectCode(extractWithAzureOpenAI(cfg, 'image/png', 'x', { fetchImpl: fakeFetch(429, {}) }), 'UPSTREAM_RATE_LIMITED', 429);
  await expectCode(extractWithAzureOpenAI(cfg, 'image/png', 'x', { fetchImpl: fakeFetch(400, { error: { code: 'content_filter' } }) }), 'CONTENT_FILTERED', 422);
  await expectCode(extractWithAzureOpenAI(cfg, 'application/pdf', 'x', { fetchImpl: fakeFetch(400, { error: { message: 'Invalid content type' } }) }), 'UPSTREAM_BAD_REQUEST');
  await expectCode(extractWithAzureOpenAI(cfg, 'image/png', 'x', { fetchImpl: fakeFetch(200, { choices: [{ message: { refusal: 'no' } }] }) }), 'MODEL_REFUSED', 422);
  await expectCode(extractWithAzureOpenAI(cfg, 'image/png', 'x', { fetchImpl: fakeFetch(200, { choices: [{ finish_reason: 'length', message: { content: '{"a"' } }] }) }), 'TRUNCATED');
  await expectCode(extractWithAzureOpenAI(cfg, 'image/png', 'x', { fetchImpl: fakeFetch(200, { choices: [{ finish_reason: 'stop', message: { content: '' } }] }) }), 'EMPTY_RESPONSE');
  const down = (async () => { throw new TypeError('fetch failed'); }) as typeof fetch;
  await expectCode(extractWithAzureOpenAI(cfg, 'image/png', 'x', { fetchImpl: down }), 'UPSTREAM_UNREACHABLE');
});

test('managed identity: fetches a token once, sends Bearer, caches it', async () => {
  resetManagedIdentityCache();
  const seen: Array<{ url: string; init?: RequestInit }> = [];
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const fetchImpl = (async (url: string | URL, init?: RequestInit) => {
    seen.push({ url: String(url), init });
    if (String(url).startsWith('http://169.254.')) {
      return new Response(JSON.stringify({ access_token: 'tok123', expires_on: String(exp) }), { status: 200 });
    }
    return new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: '{}' } }] }), { status: 200 });
  }) as typeof fetch;
  const mi = { ...cfg, apiKey: undefined, useManagedIdentity: true };
  const env = { IDENTITY_ENDPOINT: 'http://169.254.129.4:8081/msi/token', IDENTITY_HEADER: 'hdr' };
  await extractWithAzureOpenAI(mi, 'image/png', 'x', { fetchImpl, env });
  await extractWithAzureOpenAI(mi, 'image/png', 'x', { fetchImpl, env });
  const tokenCalls = seen.filter((s) => s.url.startsWith('http://169.254.'));
  assert.equal(tokenCalls.length, 1);
  assert.match(tokenCalls[0].url, /resource=https%3A%2F%2Fcognitiveservices\.azure\.com/);
  assert.equal((tokenCalls[0].init?.headers as Record<string, string>)['X-IDENTITY-HEADER'], 'hdr');
  assert.equal((seen[1].init?.headers as Record<string, string>).Authorization, 'Bearer tok123');
  resetManagedIdentityCache();
  await expectCode(extractWithAzureOpenAI(mi, 'image/png', 'x', { fetchImpl, env: {} }), 'MANAGED_IDENTITY_UNAVAILABLE', 503);
});

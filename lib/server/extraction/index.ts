/**
 * Chooses the AI extraction provider.
 *   EXTRACTION_PROVIDER=azure-openai | gemini   forces one.
 *   Unset: Azure OpenAI when configured, otherwise Gemini when configured, otherwise none
 *   (the client then falls back to clearly-labelled simulated extraction).
 */
import { azureConfigFromEnv, extractWithAzureOpenAI } from './azureOpenAI';
import { extractWithGemini, geminiConfigured } from './gemini';
import { ExtractionError, type ProviderResult } from './prompt';

export type ProviderName = 'azure-openai' | 'gemini';

export function selectProvider(env: Record<string, string | undefined> = process.env): ProviderName | null {
  const forced = env.EXTRACTION_PROVIDER?.trim().toLowerCase();
  if (forced === 'azure-openai') return azureConfigFromEnv(env) ? 'azure-openai' : null;
  if (forced === 'gemini') return geminiConfigured() ? 'gemini' : null;
  if (azureConfigFromEnv(env)) return 'azure-openai';
  if (geminiConfigured()) return 'gemini';
  return null;
}

export async function extractFigures(mimeType: string, base64Data: string): Promise<ProviderResult & { provider: ProviderName }> {
  const provider = selectProvider();
  if (provider === 'azure-openai') {
    const cfg = azureConfigFromEnv()!;
    return { provider, ...(await extractWithAzureOpenAI(cfg, mimeType, base64Data)) };
  }
  if (provider === 'gemini') return { provider, ...(await extractWithGemini(mimeType, base64Data)) };
  throw new ExtractionError(
    'MISSING_API_KEY',
    'No AI extraction provider is configured (set AZURE_OPENAI_ENDPOINT + AZURE_OPENAI_API_KEY).',
    503
  );
}

export { ExtractionError } from './prompt';

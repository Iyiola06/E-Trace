/** Optional alternate provider: Google Gemini (set GEMINI_API_KEY and EXTRACTION_PROVIDER=gemini, or leave Azure unset). */
import { Type } from '@google/genai';
import { getServerGeminiClient } from '@/lib/gemini';
import { ExtractionError, SYSTEM_INSTRUCTION, TOP_LEVEL_FIELDS, USER_PROMPT, type ProviderResult } from './prompt';

const boundingBoxSchema = {
  type: Type.OBJECT,
  properties: {
    x: { type: Type.NUMBER, description: 'Normalized left coordinate from 0 to 1.' },
    y: { type: Type.NUMBER, description: 'Normalized top coordinate from 0 to 1.' },
    width: { type: Type.NUMBER, description: 'Normalized width from 0 to 1.' },
    height: { type: Type.NUMBER, description: 'Normalized height from 0 to 1.' },
  },
  required: ['x', 'y', 'width', 'height'],
};

const fieldSchema = (valueType: Type) => ({
  type: Type.OBJECT,
  properties: {
    value: { type: valueType, nullable: true },
    confidence: { type: Type.NUMBER, description: 'Confidence score between 0 and 1.' },
    boundingBox: boundingBoxSchema,
  },
  required: ['value', 'confidence', 'boundingBox'],
});

export function geminiConfigured(): boolean {
  return getServerGeminiClient() !== null;
}

export async function extractWithGemini(mimeType: string, base64Data: string): Promise<ProviderResult> {
  const ai = getServerGeminiClient();
  if (!ai) throw new ExtractionError('MISSING_API_KEY', 'GEMINI_API_KEY is not configured.', 503);
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const text = fieldSchema(Type.STRING);
  const num = fieldSchema(Type.INTEGER);
  try {
    const response = await ai.models.generateContent({
      model,
      contents: { parts: [{ inlineData: { mimeType, data: base64Data } }, { text: USER_PROMPT }] },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            documentType: text,
            layoutSection: text,
            pollingUnitName: text,
            pollingUnitCode: text,
            accreditedVoters: num,
            candidates: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: { party: text, candidateName: text, votes: num },
                required: ['party', 'candidateName', 'votes'],
              },
            },
            totalValidVotes: num,
            rejectedBallots: num,
            statedTotalVotes: num,
          },
          required: [...TOP_LEVEL_FIELDS],
        },
      },
    });
    const out = (response.text ?? '').trim();
    if (!out) throw new ExtractionError('EMPTY_RESPONSE', 'Model returned an empty response.', 502);
    return { text: out, modelLabel: `Gemini · ${model}` };
  } catch (err) {
    if (err instanceof ExtractionError) throw err;
    throw new ExtractionError('UPSTREAM_ERROR', err instanceof Error ? err.message : 'Upstream Gemini extraction failed.', 502);
  }
}

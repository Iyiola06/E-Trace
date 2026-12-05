import { buildDictionary, type PhraseLang } from './appPhrases';

const cache = new Map<PhraseLang, Map<string, string>>();
export function dictionaryFor(lang: PhraseLang): Map<string, string> {
  let d = cache.get(lang);
  if (!d) {
    d = buildDictionary(lang);
    cache.set(lang, d);
  }
  return d;
}

/** Translate a text node's value. Whitespace around the phrase is kept; unknown text is returned unchanged. */
export function translateText(raw: string, dict: Map<string, string>): string {
  const core = raw.replace(/\s+/g, ' ').trim();
  if (!core) return raw;
  const hit = dict.get(core);
  if (hit === undefined) return raw;
  const lead = raw.match(/^\s*/)?.[0] ?? '';
  const trail = raw.match(/\s*$/)?.[0] ?? '';
  return lead + hit + trail;
}

'use client';

import { useEffect } from 'react';
import { dictionaryFor, translateText } from '@/lib/i18n/appTranslate';
import type { PhraseLang } from '@/lib/i18n/appPhrases';
import { useCaptureLang } from './useCaptureLang';

const ATTRS = ['placeholder', 'aria-label', 'title'] as const;
const SKIP = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'INPUT']);

/**
 * Translates the visible interface at runtime from a phrase dictionary. English is the source of truth:
 * switching back restores the original text. Unknown text (names, places, figures) is left as-is.
 */
export function AppTranslator() {
  const { lang } = useCaptureLang();

  useEffect(() => {
    document.documentElement.lang = lang === 'pcm' ? 'en-NG' : lang;
    if (lang === 'en') return;
    const dict = dictionaryFor(lang as PhraseLang);
    const originals = new WeakMap<Node, string>();
    const attrOriginals = new WeakMap<Element, Record<string, string>>();
    let applying = false;

    const doText = (n: Text) => {
      if (SKIP.has(n.parentElement?.tagName ?? '')) return;
      const current = n.nodeValue ?? '';
      const orig = originals.get(n);
      const base = orig !== undefined && translateText(orig, dict) === current ? orig : current;
      const out = translateText(base, dict);
      if (out !== current) {
        originals.set(n, base);
        n.nodeValue = out;
      }
    };
    const doElement = (el: Element) => {
      for (const a of ATTRS) {
        const v = el.getAttribute(a);
        if (!v) continue;
        const saved = attrOriginals.get(el) ?? {};
        const base = saved[a] !== undefined && translateText(saved[a], dict) === v ? saved[a] : v;
        const out = translateText(base, dict);
        if (out !== v) {
          attrOriginals.set(el, { ...saved, [a]: base });
          el.setAttribute(a, out);
        }
      }
    };
    const walk = (root: Node) => {
      if (root.nodeType === Node.TEXT_NODE) return doText(root as Text);
      if (root.nodeType !== Node.ELEMENT_NODE) return;
      const el = root as Element;
      if (SKIP.has(el.tagName) && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') return;
      doElement(el);
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      let n: Node | null;
      while ((n = tw.nextNode())) {
        if (n.nodeType === Node.TEXT_NODE) doText(n as Text);
        else doElement(n as Element);
      }
    };
    const run = (fn: () => void) => {
      applying = true;
      try { fn(); } finally { applying = false; }
    };

    run(() => walk(document.body));
    const obs = new MutationObserver((muts) => {
      if (applying) return;
      run(() => {
        for (const m of muts) {
          if (m.type === 'characterData') doText(m.target as Text);
          else if (m.type === 'attributes') doElement(m.target as Element);
          else m.addedNodes.forEach((n) => walk(n));
        }
      });
    });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });

    return () => {
      obs.disconnect();
      // Restore English so switching back (or navigating) never leaves stale translations.
      run(() => {
        const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        let n: Node | null;
        while ((n = tw.nextNode())) {
          if (n.nodeType === Node.TEXT_NODE) {
            const o = originals.get(n);
            if (o !== undefined) (n as Text).nodeValue = o;
          } else {
            const o = attrOriginals.get(n as Element);
            if (o) for (const [k, v] of Object.entries(o)) (n as Element).setAttribute(k, v);
          }
        }
      });
    };
  }, [lang]);

  return null;
}

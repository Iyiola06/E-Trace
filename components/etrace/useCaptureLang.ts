'use client';

import { useCallback, useEffect, useState } from 'react';
import { STRINGS, isLang, type Lang } from '@/lib/i18n/capture';

const KEY = 'etrace_lang';

export function useCaptureLang() {
  const [lang, setLangState] = useState<Lang>('en');
  useEffect(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(KEY) : null;
    if (isLang(saved)) {
      // Restore the saved choice after hydration (reading storage during render would mismatch the server HTML).
      queueMicrotask(() => setLangState(saved));
    }
  }, []);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      window.localStorage.setItem(KEY, l);
    } catch {
      /* private mode: keep in memory */
    }
  }, []);
  return { lang, setLang, t: STRINGS[lang] };
}

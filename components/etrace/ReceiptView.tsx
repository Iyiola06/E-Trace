'use client';

import React, { useState } from 'react';
import { LANGS, type Lang } from '@/lib/i18n/capture';
import { useCaptureLang } from './useCaptureLang';

type Result =
  | { kind: 'found'; receivedOn: string; stage: 'received' | 'under_review' | 'verified' | 'duplicate' }
  | { kind: 'notfound' }
  | { kind: 'invalid' }
  | { kind: 'error' };

/** Public page: no sign-in. A reporter confirms their evidence arrived. Shows only date + coarse status. */
export function ReceiptView() {
  const { lang, setLang, t } = useCaptureLang();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch(`/api/receipt?code=${encodeURIComponent(code)}`);
      if (res.status === 400) setResult({ kind: 'invalid' });
      else if (!res.ok) setResult({ kind: 'error' });
      else {
        const body = await res.json();
        setResult(body.found ? { kind: 'found', receivedOn: body.receivedOn, stage: body.stage } : { kind: 'notfound' });
      }
    } catch {
      setResult({ kind: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--bg-canvas)] px-5 py-8 max-w-md mx-auto">
      <h1 className="text-[28px] font-semibold tracking-tight">{t.receiptTitle}</h1>
      <p className="mt-2 text-[15px] text-[var(--text-muted)]">{t.receiptIntro}</p>
      <label className="block mt-5">
        <span className="text-[13px] text-[var(--text-muted)]">{t.language}</span>
        <select
          aria-label="Language"
          value={lang}
          onChange={(e) => setLang(e.target.value as Lang)}
          className="mt-1.5 w-full rounded-xl bg-[var(--bg-raised)] px-3.5 py-3 text-[16px]"
        >
          {LANGS.map((l) => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
      </label>
      <form onSubmit={check} className="mt-4 space-y-3">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={t.codePlaceholder}
          aria-label={t.receiptLabel}
          autoComplete="off"
          className="w-full rounded-xl bg-[var(--bg-raised)] px-3.5 py-3 text-[18px] font-mono tracking-wider"
        />
        <button
          type="submit"
          disabled={busy || code.trim().length < 8}
          className="w-full rounded-2xl bg-[var(--accent-verified)] py-3.5 text-[16px] font-semibold disabled:opacity-40"
        >
          {t.check}
        </button>
      </form>
      {result && (
        <div role="status" className="mt-5 rounded-xl bg-[var(--bg-raised)] px-4 py-3 text-[16px]">
          {result.kind === 'found' && (
            <>
              <p className="font-semibold">{t.stage[result.stage]}</p>
              <p className="text-[var(--text-muted)]">{t.receivedOn} {result.receivedOn}</p>
            </>
          )}
          {result.kind === 'notfound' && t.notFound}
          {result.kind === 'invalid' && t.invalid}
          {result.kind === 'error' && t.notFound}
        </div>
      )}
      <p className="mt-6 text-[13px] text-[var(--text-muted)]">{t.privacyNote}</p>
    </main>
  );
}

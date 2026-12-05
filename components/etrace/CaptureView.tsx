'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Camera, Check, CloudOff, Loader2, RefreshCw, Trash2, Wifi } from 'lucide-react';
import { LANGS, type Lang } from '@/lib/i18n/capture';
import { useCaptureLang } from './useCaptureLang';
import { observerPseudonym, receiptCode, stripImageMetadata } from '@/lib/data/privacy';
import { useETrace } from './Providers';
import { computeFileSha256 } from '@/lib/data/crypto';
import { compressImageIfLarge } from '@/lib/data/imageCompress';
import { buildCaptureInput } from '@/lib/data/capture';
import type { DocumentCategory } from '@/lib/data/types';

const CATEGORIES: DocumentCategory[] = ['Polling unit result sheet', 'Ward collation', 'LGA collation', 'Observer report', 'Other'];

const fieldCls =
  'w-full rounded-xl bg-[var(--bg-raised)] px-3.5 py-3 text-[16px] text-[var(--text-primary)] border border-transparent focus:border-[var(--focus-ring)] outline-none';

/** Mobile-first, one-thumb capture screen. Works with no signal: the photo is fingerprinted on the device and queued. */
export function CaptureView() {
  const { snapshot, activeElectionId, sessionUser, isOnline, queuedCaptures, syncQueueNow, discardQueuedCapture, captureEvidence } =
    useETrace();
  const [puId, setPuId] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('Polling unit result sheet');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ kind: 'saved' | 'queued' | 'error'; text: string; receipt?: string } | null>(null);
  const [anonymous, setAnonymous] = useState(true);
  const { lang, setLang, t } = useCaptureLang();
  const fileRef = useRef<HTMLInputElement>(null);

  const units = useMemo(() => snapshot.pollingUnits, [snapshot.pollingUnits]);
  const selected = units.find((u) => u.id === puId);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    e.target.value = '';
    if (!raw || !selected || !activeElectionId) return;
    setBusy(true);
    setResult(null);
    try {
      const sized = await compressImageIfLarge(raw);
      // Always drop photo metadata (GPS, device model, time) before the fingerprint is taken.
      const cleaned = await stripImageMetadata(sized.file);
      const file = cleaned.file;
      const compressed = sized.compressed;
      const sha256Hash = await computeFileSha256(file);
      const who = anonymous && sessionUser ? await observerPseudonym(sessionUser.id, activeElectionId) : sessionUser?.name ?? 'Field collector';
      const input = buildCaptureInput({
        electionId: activeElectionId,
        location: {
          label: `${selected.name} (${selected.code})`,
          pollingUnitId: selected.id,
          wardId: selected.wardId,
          lgaId: selected.lgaId,
        },
        category,
        file,
        sha256Hash,
        collectorName: who,
        organization: anonymous ? 'Anonymous field observer' : 'Field capture',
        compressed,
        notes: cleaned.stripped ? 'Image metadata (including location) removed on the device before fingerprinting.' : undefined,
      });
      const receipt = receiptCode(sha256Hash);
      const doc = await captureEvidence(input);
      setResult(
        doc
          ? { kind: 'saved', text: t.saved, receipt }
          : { kind: 'queued', text: t.queued, receipt }
      );
    } catch (err) {
      setResult({ kind: 'error', text: err instanceof Error ? err.message : 'Could not capture this photo.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--bg-canvas)] px-5 py-6 max-w-md mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-[28px] font-semibold tracking-tight">{t.title}</h1>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium ${
            isOnline ? 'bg-[var(--bg-raised)] text-[var(--text-muted)]' : 'bg-amber-100 text-amber-900'
          }`}
          role="status"
        >
          {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <CloudOff className="w-3.5 h-3.5" />}
          {isOnline ? t.online : t.offline}
        </span>
      </div>

      {!sessionUser ? (
        <p className="mt-6 text-[15px] text-[var(--text-muted)]">
          <Link href="/login?next=/capture" className="text-[var(--accent-evidence)]">{t.signIn}</Link>
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="text-[13px] text-[var(--text-muted)]">{t.language}</span>
            <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className={`${fieldCls} mt-1.5`}>
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[13px] text-[var(--text-muted)]">{t.pollingUnit}</span>
            <select aria-label="Polling unit" value={puId} onChange={(e) => setPuId(e.target.value)} className={`${fieldCls} mt-1.5`}>
              <option value="">{t.choose}</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.code} · {u.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[13px] text-[var(--text-muted)]">{t.document}</span>
            <select
              aria-label="Document type"
              value={category}
              onChange={(e) => setCategory(e.target.value as DocumentCategory)}
              className={`${fieldCls} mt-1.5`}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{t.docTypes[c] ?? c}</option>
              ))}
            </select>
          </label>

          <label className="flex items-start gap-3 rounded-xl bg-[var(--bg-raised)] p-3.5">
            <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="mt-1 w-5 h-5" aria-label={t.anonymous} />
            <span>
              <span className="block text-[15px] font-medium">{t.anonymous}</span>
              <span className="block text-[13px] text-[var(--text-muted)]">{t.anonymousHelp}</span>
            </span>
          </label>

          <input ref={fileRef} type="file" accept="image/*,application/pdf" capture="environment" hidden data-testid="capture-input" onChange={onPick} />
          <button
            type="button"
            disabled={!selected || busy}
            onClick={() => fileRef.current?.click()}
            className="w-full rounded-2xl bg-[var(--accent-verified)] py-4 text-[17px] font-semibold disabled:opacity-40 inline-flex items-center justify-center gap-2"
          >
            {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}
            {busy ? t.working : t.takePhoto}
          </button>

          {result && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-[15px] ${
                result.kind === 'queued' ? 'bg-amber-100 text-amber-900' : result.kind === 'error' ? 'bg-red-100 text-red-900' : 'bg-emerald-100 text-emerald-900'
              }`}
            >
              {result.kind === 'saved' && <Check className="inline w-4 h-4 mr-1" />}
              {result.text}
              {result.receipt && (
                <span className="mt-2 block">
                  <span className="block text-[13px]">{t.receiptLabel}</span>
                  <span className="block font-mono text-[22px] font-semibold tracking-wider" data-testid="receipt-code">{result.receipt}</span>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      <p className="mt-6 text-center">
        <Link href="/receipt" className="text-[15px] text-[var(--accent-evidence)]">{t.checkReceipt}</Link>
      </p>

      {queuedCaptures.length > 0 && (
        <section className="mt-8" aria-label="Pending uploads">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-semibold">{t.waiting} ({queuedCaptures.length})</h2>
            <button type="button" onClick={() => void syncQueueNow()} className="inline-flex items-center gap-1 text-[15px] text-[var(--accent-evidence)]">
              <RefreshCw className="w-4 h-4" /> {t.retry}
            </button>
          </div>
          <ul className="mt-3 divide-y divide-[var(--border-hairline)]">
            {queuedCaptures.map((q) => (
              <li key={q.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] truncate">{q.input.locationLabel}</p>
                  <p className={`text-[13px] ${q.status === 'failed' ? 'text-red-700' : 'text-[var(--text-muted)]'}`}>
                    {q.status === 'failed' ? q.lastError ?? t.failed : t.pending}
                  </p>
                </div>
                <button type="button" aria-label="Discard" onClick={() => void discardQueuedCapture(q.id)} className="p-1 text-[var(--text-muted)]">
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

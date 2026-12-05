'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronLeft, Minus, Plus, X } from 'lucide-react';
import { useETrace } from './Providers';
import { NIGERIAN_STATES } from '@/lib/data/nigeria';
import { parseGeographyCsv, type GeoRow } from '@/lib/data/geographyImport';
import type { Election } from '@/lib/data/types';

const TYPES: Election['electionType'][] = ['Governorship', 'Presidential', 'Legislative'];
const STEPS = ['Election', 'Coverage', 'Candidates'] as const;

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between py-3">
      <span className="text-[15px] text-[var(--text-primary)]">{label}</span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(Math.max(1, value - 1))}
          className="w-8 h-8 rounded-full bg-[var(--bg-raised)] flex items-center justify-center hover:brightness-95"
        >
          <Minus className="w-4 h-4" />
        </button>
        <span className="w-6 text-center text-[15px] font-semibold tabular-nums">{value}</span>
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => onChange(Math.min(10, value + 1))}
          className="w-8 h-8 rounded-full bg-[var(--bg-raised)] flex items-center justify-center hover:brightness-95"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

const fieldCls =
  'w-full rounded-xl bg-[var(--bg-raised)] px-3.5 py-3 text-[15px] text-[var(--text-primary)] border border-transparent focus:border-[var(--focus-ring)] outline-none';

export function NewElectionWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { snapshot, createElection } = useETrace();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [type, setType] = useState<Election['electionType']>('Governorship');
  const [stateName, setStateName] = useState('Lagos');
  const [date, setDate] = useState('2027-03-06');
  const [titleEdited, setTitleEdited] = useState<string | null>(null);
  const [lgaCount, setLgaCount] = useState(3);
  const [wardsPerLga, setWardsPerLga] = useState(3);
  const [unitsPerWard, setUnitsPerWard] = useState(3);
  const [lgaNames, setLgaNames] = useState<string[]>([]);
  const [geo, setGeo] = useState<{ name: string; rows: GeoRow[] } | null>(null);
  const [geoErrors, setGeoErrors] = useState<string[]>([]);
  const [candidates, setCandidates] = useState<Array<{ fullName: string; partyCode: string }>>([
    { fullName: '', partyCode: 'APC' },
    { fullName: '', partyCode: 'PDP' },
  ]);

  const state = NIGERIAN_STATES.find((s) => s.name === stateName) ?? NIGERIAN_STATES[0];
  const year = new Date(date).getFullYear() || 2027;
  const suggestedTitle =
    type === 'Presidential'
      ? `Presidential Election ${year}`
      : `${state.name} State ${type} Election ${year}`.replace('Federal Capital Territory State', 'FCT');
  const title = titleEdited ?? suggestedTitle;

  const geoWards = geo ? new Set(geo.rows.map((r) => `${r.lga}|${r.ward}`)).size : 0;
  const geoLgas = geo ? new Set(geo.rows.map((r) => r.lga)).size : 0;
  const totalWards = geo ? geoWards : lgaCount * wardsPerLga;
  const totalUnits = geo ? geo.rows.length : totalWards * unitsPerWard;
  const shownLgas = geo ? geoLgas : lgaCount;
  const parties = useMemo(() => snapshot.parties, [snapshot.parties]);
  const validCandidates = candidates.filter((c) => c.fullName.trim().length > 1);
  const canNext = step === 0 ? title.trim().length > 3 && !!date : step === 1 ? true : validCandidates.length >= 2;

  if (!open) return null;

  const reset = () => {
    setStep(0);
    setTitleEdited(null);
    setLgaNames([]);
    setGeo(null);
    setGeoErrors([]);
  };

  const onGeoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const parsed = parseGeographyCsv(await f.text());
    setGeoErrors(parsed.errors.slice(0, 5));
    setGeo(parsed.rows.length > 0 ? { name: f.name, rows: parsed.rows } : null);
  };

  const submit = () => {
    createElection({
      title,
      electionType: type,
      electionDate: date,
      stateName: state.name,
      stateCode: state.code,
      capital: state.capital,
      lgaCount,
      wardsPerLga,
      unitsPerWard,
      lgaNames: Array.from({ length: lgaCount }, (_, i) => lgaNames[i] ?? ''),
      geography: geo?.rows,
      candidates: validCandidates,
    });
    reset();
    onClose();
    router.push('/overview');
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="New election"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="sheet-enter w-full sm:max-w-[520px] max-h-[92vh] overflow-y-auto bg-[var(--bg-surface)] rounded-t-3xl sm:rounded-3xl shadow-[var(--shadow-pop)]">
        <div className="flex items-center justify-between px-6 pt-5">
          <button
            type="button"
            onClick={() => (step === 0 ? onClose() : setStep(step - 1))}
            className="inline-flex items-center gap-1 text-[15px] text-[var(--accent-evidence)]"
          >
            {step === 0 ? 'Cancel' : (<><ChevronLeft className="w-4 h-4" />Back</>)}
          </button>
          <div className="flex items-center gap-1.5" aria-label={`Step ${step + 1} of 3`}>
            {STEPS.map((s, i) => (
              <span
                key={s}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? 'w-6 bg-[var(--accent-verified)]' : i < step ? 'w-1.5 bg-[var(--accent-verified)]' : 'w-1.5 bg-[var(--border-hairline)]'
                }`}
              />
            ))}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-[var(--text-muted)]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pb-6 pt-4">
          <h2 className="text-[28px] font-semibold tracking-tight">
            {step === 0 ? 'New election' : step === 1 ? 'Coverage' : 'Candidates'}
          </h2>
          <p className="text-[15px] text-[var(--text-muted)] mt-1">
            {step === 0
              ? 'What are you monitoring?'
              : step === 2
              ? 'Add at least two candidates from the ballot.'
              : `${shownLgas} LGAs · ${totalWards} wards · ${totalUnits} polling units`}
          </p>

          {step === 0 && (
            <div className="mt-5 space-y-5">
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-raised)]" role="radiogroup" aria-label="Election type">
                {TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={type === t}
                    onClick={() => setType(t)}
                    className={`rounded-lg py-2 text-[14px] font-medium ${
                      type === t ? 'bg-[var(--bg-surface)] shadow-sm text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <label className="block">
                <span className="text-[13px] text-[var(--text-muted)]">State</span>
                <select value={stateName} onChange={(e) => setStateName(e.target.value)} className={`${fieldCls} mt-1.5`}>
                  {NIGERIAN_STATES.map((s) => (
                    <option key={s.code} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[13px] text-[var(--text-muted)]">Election date</span>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${fieldCls} mt-1.5`} />
              </label>
              <label className="block">
                <span className="text-[13px] text-[var(--text-muted)]">Title</span>
                <input value={title} onChange={(e) => setTitleEdited(e.target.value)} className={`${fieldCls} mt-1.5`} />
              </label>
            </div>
          )}

          {step === 1 && (
            <div className="mt-3">
              <div className="rounded-xl bg-[var(--bg-raised)] p-3.5">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-[15px]">
                    {geo ? `${geo.name} · ${geo.rows.length} units` : 'Import real polling units (CSV)'}
                  </span>
                  <span className="text-[15px] text-[var(--accent-evidence)]">{geo ? 'Replace' : 'Choose file'}</span>
                  <input type="file" accept=".csv,text/csv" hidden data-testid="geo-input" onChange={onGeoFile} />
                </label>
                {geo && (
                  <button type="button" onClick={() => { setGeo(null); setGeoErrors([]); }} className="mt-1 text-[13px] text-[var(--text-muted)]">
                    Remove and use sample structure
                  </button>
                )}
                {geoErrors.length > 0 && (
                  <ul role="alert" className="mt-2 text-[13px] text-red-700 space-y-0.5">
                    {geoErrors.map((m) => <li key={m}>{m}</li>)}
                  </ul>
                )}
                <p className="mt-1 text-[12px] text-[var(--text-muted)]">Columns: lga, ward, pu_name, pu_code, registered_voters</p>
              </div>
              <div className={`divide-y divide-[var(--border-hairline)] ${geo ? 'hidden' : ''}`}>
                <Stepper label="Local governments" value={lgaCount} onChange={setLgaCount} />
                <Stepper label="Wards per LGA" value={wardsPerLga} onChange={setWardsPerLga} />
                <Stepper label="Polling units per ward" value={unitsPerWard} onChange={setUnitsPerWard} />
              </div>
              <details className="mt-4 group">
                <summary className="cursor-pointer text-[15px] text-[var(--accent-evidence)] list-none">
                  Name the LGAs (optional)
                </summary>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {Array.from({ length: lgaCount }, (_, i) => (
                    <input
                      key={i}
                      placeholder={`LGA ${i + 1}`}
                      value={lgaNames[i] ?? ''}
                      onChange={(e) => {
                        const next = [...lgaNames];
                        next[i] = e.target.value;
                        setLgaNames(next);
                      }}
                      className={fieldCls}
                    />
                  ))}
                </div>
              </details>
            </div>
          )}

          {step === 2 && (
            <div className="mt-4 space-y-2.5">
              {candidates.map((c, i) => (
                <div key={i} className="flex gap-2">
                  <select
                    aria-label={`Party for candidate ${i + 1}`}
                    value={c.partyCode}
                    onChange={(e) => setCandidates(candidates.map((x, j) => (j === i ? { ...x, partyCode: e.target.value } : x)))}
                    className={`${fieldCls} !w-[110px] shrink-0`}
                  >
                    {parties.map((p) => (
                      <option key={p.id} value={p.code}>
                        {p.code}
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="Full name"
                    value={c.fullName}
                    onChange={(e) => setCandidates(candidates.map((x, j) => (j === i ? { ...x, fullName: e.target.value } : x)))}
                    className={fieldCls}
                  />
                  {candidates.length > 2 && (
                    <button
                      type="button"
                      aria-label="Remove candidate"
                      onClick={() => setCandidates(candidates.filter((_, j) => j !== i))}
                      className="px-1 text-[var(--text-muted)]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              {candidates.length < 8 && (
                <button
                  type="button"
                  onClick={() => setCandidates([...candidates, { fullName: '', partyCode: parties[candidates.length]?.code ?? 'ADC' }])}
                  className="inline-flex items-center gap-1.5 text-[15px] text-[var(--accent-evidence)] pt-1"
                >
                  <Plus className="w-4 h-4" /> Add candidate
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={!canNext}
            onClick={() => (step < 2 ? setStep(step + 1) : submit())}
            className="mt-7 w-full rounded-xl bg-[var(--accent-verified)] py-3.5 text-[16px] font-semibold disabled:opacity-40 inline-flex items-center justify-center gap-2"
          >
            {step < 2 ? 'Continue' : (<><Check className="w-4 h-4" />Create election</>)}
          </button>
        </div>
      </div>
    </div>
  );
}

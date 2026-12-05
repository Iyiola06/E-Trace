/**
 * CSV import for real electoral geography (e.g. an INEC polling-unit register you are licensed to use).
 * Header row required. Columns (case-insensitive, any order):
 *   lga, ward, pu_name            (required)
 *   pu_code, registered_voters    (optional)
 */
export interface GeoRow {
  lga: string;
  ward: string;
  puName: string;
  puCode?: string;
  registeredVoters?: number;
}

export interface GeoParseResult {
  rows: GeoRow[];
  errors: string[];
}

export const MAX_GEO_ROWS = 5000;

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

export function parseGeographyCsv(text: string): GeoParseResult {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim().length > 0);
  const errors: string[] = [];
  if (lines.length < 2) return { rows: [], errors: ['The file needs a header row and at least one polling unit.'] };
  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[\s-]+/g, '_'));
  const idx = (name: string) => header.indexOf(name);
  const iLga = idx('lga'), iWard = idx('ward'), iName = idx('pu_name');
  if (iLga < 0 || iWard < 0 || iName < 0) {
    return { rows: [], errors: ['Header must include: lga, ward, pu_name (optional: pu_code, registered_voters).'] };
  }
  const iCode = idx('pu_code'), iReg = idx('registered_voters');
  if (lines.length - 1 > MAX_GEO_ROWS) {
    return { rows: [], errors: [`Too many polling units (${lines.length - 1}). Import at most ${MAX_GEO_ROWS} per election.`] };
  }
  const rows: GeoRow[] = [];
  const seenCodes = new Set<string>();
  for (let n = 1; n < lines.length; n++) {
    const c = splitCsvLine(lines[n]);
    const lga = c[iLga]?.trim(), ward = c[iWard]?.trim(), puName = c[iName]?.trim();
    if (!lga || !ward || !puName) { errors.push(`Line ${n + 1}: lga, ward and pu_name are required.`); continue; }
    const puCode = iCode >= 0 ? c[iCode]?.trim() || undefined : undefined;
    if (puCode) {
      if (seenCodes.has(puCode)) { errors.push(`Line ${n + 1}: duplicate pu_code ${puCode}.`); continue; }
      seenCodes.add(puCode);
    }
    let registeredVoters: number | undefined;
    if (iReg >= 0 && c[iReg]) {
      const v = Number(c[iReg].replace(/,/g, ''));
      if (!Number.isInteger(v) || v < 0 || v > 100000) { errors.push(`Line ${n + 1}: registered_voters must be a whole number.`); continue; }
      registeredVoters = v;
    }
    rows.push({ lga, ward, puName, puCode, registeredVoters });
  }
  return { rows, errors };
}

/**
 * Deterministic single-result integrity checks, used for the hackathon evaluation on synthetic data.
 * These FLAG records for human review. They never declare a result false.
 */
export interface ResultRow {
  puId: string;
  registered: number;
  accredited: number;
  votes: number[];
  rejected: number;
}

export type FlagType =
  | 'accredited_exceeds_registered'
  | 'duplicated_from_previous_unit'
  | 'suspicious_round_numbers'
  | 'digit_transposition'
  | 'sum_mismatch';

export interface Flag {
  type: FlagType;
  why: string;
}

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** Evaluates one row. `previous` is the preceding unit in the file (for duplicate detection). */
export function checkRow(row: ResultRow, previous?: ResultRow): Flag[] {
  const flags: Flag[] = [];
  if (row.accredited > row.registered) {
    flags.push({ type: 'accredited_exceeds_registered', why: `${row.accredited} accredited exceeds ${row.registered} registered.` });
  }
  const cast = sum(row.votes) + row.rejected;
  const diff = cast - row.accredited;
  if (previous && row.votes.some((v) => v > 0) && row.votes.every((v, i) => v === previous.votes[i])) {
    flags.push({ type: 'duplicated_from_previous_unit', why: 'Party tallies are identical to the previous unit.' });
  }
  const nonZero = row.votes.filter((v) => v > 0);
  if (nonZero.length >= 4 && nonZero.every((v) => v % 10 === 0)) {
    flags.push({ type: 'suspicious_round_numbers', why: 'Nearly every tally is a multiple of 10.' });
  }
  if (diff !== 0) {
    // A single transposed digit changes a number by a multiple of 9.
    if (diff % 9 === 0) flags.push({ type: 'digit_transposition', why: `Ballots cast differ from accredited by ${diff} (a multiple of 9).` });
    else flags.push({ type: 'sum_mismatch', why: `Ballots cast (${cast}) differ from accredited (${row.accredited}) by ${diff}.` });
  }
  return flags;
}

/** One primary label per flagged row, by evidence strength, for type-attribution scoring. */
export function primaryType(flags: Flag[]): FlagType | 'none' {
  const order: FlagType[] = [
    'accredited_exceeds_registered',
    'duplicated_from_previous_unit',
    'suspicious_round_numbers',
    'digit_transposition',
    'sum_mismatch',
  ];
  for (const t of order) if (flags.some((f) => f.type === t)) return t;
  return 'none';
}

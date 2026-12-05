/**
 * Evaluates the deterministic checks against the #AI4Elections synthetic results and held-out labels.
 * Usage: npx tsx scripts/eval_synthetic.ts <path-to>/data/synthetic [--json]
 * The labels file is used for scoring only, never to set thresholds.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkRow, primaryType, type ResultRow } from '../lib/verification/resultChecks';

const dir = process.argv[2];
if (!dir) {
  console.error('Pass the path to data/synthetic');
  process.exit(1);
}
const parse = (f: string) => {
  const [head, ...lines] = readFileSync(join(dir, f), 'utf8').trim().split(/\r?\n/);
  const cols = head.split(',');
  return lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v])) as Record<string, string>);
};
const results = parse('results_synthetic.csv');
const labels = new Map(parse('anomaly_labels_HELD_OUT.csv').map((r) => [r.pu_id, r.anomaly_type]));

const rows: ResultRow[] = results.map((r) => ({
  puId: r.pu_id,
  registered: +r.registered_voters,
  accredited: +r.accredited_voters,
  votes: ['A', 'B', 'C', 'D', 'E'].map((k) => +r[`votes_${k}`]),
  rejected: +r.rejected_votes,
}));

let tp = 0, fp = 0, fn = 0, tn = 0, typeCorrect = 0;
const perType: Record<string, { n: number; flagged: number; typed: number }> = {};
const failures: string[] = [];
rows.forEach((row, i) => {
  const truth = labels.get(row.puId) ?? 'none';
  const flags = checkRow(row, rows[i - 1]);
  const predicted = primaryType(flags);
  const flagged = flags.length > 0;
  const isAnom = truth !== 'none';
  if (isAnom && flagged) tp++;
  else if (!isAnom && flagged) { fp++; failures.push(`FALSE POSITIVE ${row.puId}: ${flags.map((f) => f.type).join(',')}`); }
  else if (isAnom && !flagged) { fn++; failures.push(`MISSED ${row.puId}: ${truth}`); }
  else tn++;
  if (isAnom) {
    const t = (perType[truth] ??= { n: 0, flagged: 0, typed: 0 });
    t.n++;
    if (flagged) t.flagged++;
    if (predicted === truth) { t.typed++; typeCorrect++; }
    else if (flagged) failures.push(`WRONG TYPE ${row.puId}: truth=${truth} predicted=${predicted}`);
  }
});
const precision = tp / Math.max(1, tp + fp);
const recall = tp / Math.max(1, tp + fn);
const out = {
  rows: rows.length,
  anomalies: tp + fn,
  detection: { tp, fp, fn, tn, precision: +precision.toFixed(3), recall: +recall.toFixed(3), f1: +((2 * precision * recall) / Math.max(1e-9, precision + recall)).toFixed(3) },
  typeAttribution: { correct: typeCorrect, ofAnomalies: tp + fn, accuracy: +(typeCorrect / Math.max(1, tp + fn)).toFixed(3) },
  perType,
  failures,
};
if (process.argv.includes('--json')) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`Rows: ${out.rows}  Injected anomalies: ${out.anomalies}`);
  console.log(`Detection: precision ${out.detection.precision}, recall ${out.detection.recall}, F1 ${out.detection.f1}  (TP ${tp}, FP ${fp}, FN ${fn}, TN ${tn})`);
  console.log(`Type attribution: ${typeCorrect}/${out.anomalies} = ${out.typeAttribution.accuracy}`);
  for (const [k, v] of Object.entries(perType)) console.log(`  ${k.padEnd(32)} n=${v.n}  flagged=${v.flagged}  correct type=${v.typed}`);
  if (failures.length) console.log('\nFailure cases:\n' + failures.slice(0, 40).join('\n'));
}

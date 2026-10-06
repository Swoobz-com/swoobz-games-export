// Cost report from the ONE cumulative ledger: per category, cumulative, the pilot total FROZEN at the GO record, refusal counts, open
// reserves, generated / passed / rejected per category, AND A RECORD-BY-RECORD REPLAY of every cap (genBudget.replayLedger): the final
// state can look fine after a breach was cured, so the replay reports every moment a cap was exceeded and every settle that came in
// above its reserve. Money is integer micro-dollars (BigInt); dollars are display only.
//
//   node scripts/audio/costs.mjs [--json]
//
// EXIT CODES (there is no silent "all limits hold"):
//   0  clean replay: no cap was ever exceeded, no settle ever came in above its reserve
//   8  HISTORICAL: at least one cap WAS exceeded at some line and has since been cured (e.g. by a reallocation), and/or settles above
//      their reserve exist; the FINAL state is inside every cap. Read the replay section.
//   1  OPEN: the final state is outside a cap (or the sub-caps / total / session stop / pilot ceiling are exceeded now)
//   3  the ledger is unreadable
import fs from 'node:fs';
import { readLedgerText } from './lib/ledger.mjs';
import { PRICING } from './lib/pricing.mjs';
import { ALLOCATION_CENTS, CAP_CENTS, MICRO_PER_CENT, PILOT_CEILING_CENTS, parseLedger, replayLedger } from '../../src/audio/tooling/genBudget.ts';

export const EXIT_HISTORICAL = 8;
const json = process.argv.includes('--json');
const text = readLedgerText();
const parsed = parseLedger(text);
if (!parsed.ok) {
  console.error(`ledger unreadable: ${parsed.reason}`);
  process.exit(3);
}
const st = parsed.state;
const replay = replayLedger(text);
if (!replay.ok) {
  console.error(`replay failed: ${replay.reason}`);
  process.exit(3);
}
const usd = (micro) => {
  const m = BigInt(micro);
  const neg = m < 0n;
  const a = neg ? -m : m;
  return `${neg ? '-' : ''}$${a / 1_000_000n}.${(a % 1_000_000n).toString().padStart(6, '0')}`;
};
const cents = (micro) => `${BigInt(micro) / BigInt(MICRO_PER_CENT)}.${(((BigInt(micro) % BigInt(MICRO_PER_CENT)) * 100n) / BigInt(MICRO_PER_CENT)).toString().padStart(2, '0')} c`;
const alloc = (k) => BigInt(ALLOCATION_CENTS[k] + st.deltaCents[k]) * BigInt(MICRO_PER_CENT);

const rec = st.records;
const refusals = rec.filter((r) => r.kind === 'refusal');
const refByRule = {};
for (const r of refusals) refByRule[r.rule] = (refByRule[r.rule] ?? 0) + 1;

const posts = new Map();
for (const r of rec) if (r.kind === 'post') posts.set(`${r.assetId}#${r.round}#${r.cand}#${r.rawSha256}`, r);
const perCat = {};
for (const c of rec.filter((r) => r.kind === 'candidate')) {
  const k = c.category;
  perCat[k] ??= { generated: 0, pass: 0, reject: 0, unposted: 0 };
  perCat[k].generated++;
  const p = posts.get(`${c.assetId}#${c.round}#${c.cand}#${c.rawSha256}`);
  if (!p) perCat[k].unposted++;
  else if (p.verdict === 'pass') perCat[k].pass++;
  else perCat[k].reject++;
}
const bases = {};
for (const r of rec.filter((x) => x.kind === 'settle')) {
  const b = String(r.costBasis ?? 'none').replace(/[0-9.]+/g, '#').slice(0, 90);
  bases[b] = (bases[b] ?? 0) + 1;
}
const models = {};
for (const [id, rs] of st.reserves) {
  const settled = st.settles.get(id);
  const m = (models[rs.model] ??= { requests: 0, micro: 0n });
  if (!id.startsWith('adj-')) m.requests++;
  m.micro += settled !== undefined ? settled : rs.estimateMicro;
}

// ---- the FINAL-state violations (these are OPEN)
const capMicro = BigInt(CAP_CENTS) * BigInt(MICRO_PER_CENT);
const pilotCeilMicro = BigInt(PILOT_CEILING_CENTS) * BigInt(MICRO_PER_CENT);
const open = [];
if (st.totalMicro > capMicro) open.push(`cumulative ${usd(st.totalMicro)} exceeds the cap ${usd(capMicro)}`);
for (const [k, v] of Object.entries(st.byCategoryMicro)) if (v > alloc(k)) open.push(`category ${k} ${usd(v)} exceeds its allocation ${usd(alloc(k))}`);
if (st.sessionStopCents !== null && st.totalMicro > BigInt(st.sessionStopCents) * BigInt(MICRO_PER_CENT)) open.push(`cumulative passes the session stop of ${st.sessionStopCents} cents`);
if (!st.validGo && st.totalMicro > pilotCeilMicro) open.push(`pilot total ${usd(st.totalMicro)} exceeds the ${PILOT_CEILING_CENTS}-cent ceiling with no valid GO`);
for (const b of replay.openBreaches) open.push(`breach still open since line ${b.line}: ${b.rule}${b.category ? ' ' + b.category : ''}`);

const historical = replay.breaches.filter((b) => b.curedAtLine !== null);
const unreconciled = Object.entries(replay.unreconciled).filter(([, n]) => n > 0);
const exitCode = open.length ? 1 : historical.length || replay.overruns.length || unreconciled.length ? EXIT_HISTORICAL : 0;

const report = {
  cumulativeMicro: st.totalMicro.toString(),
  capMicro: capMicro.toString(),
  openReserveMicro: st.openReserveMicro.toString(),
  pilotTotalFrozenAtGoMicro: replay.totalAtGoMicro,
  pilotGoLine: replay.goLine,
  pilotCeilingMicro: pilotCeilMicro.toString(),
  validGo: st.validGo,
  sessionStopCents: st.sessionStopCents,
  perCategory: Object.fromEntries(Object.entries(st.byCategoryMicro).map(([k, v]) => [k, { spentMicro: v.toString(), allocationMicro: alloc(k).toString() }])),
  refusals: { total: refusals.length, byRule: refByRule },
  minimaxRequests: st.minimaxCount,
  candidates: perCat,
  replay: { lines: replay.lines, breaches: replay.breaches, overruns: replay.overruns.length, overrunsByCategory: Object.fromEntries(unreconciled), unreconciled: replay.unreconciled },
  openViolations: open,
  exitCode,
};
if (json) {
  console.log(JSON.stringify(report, null, 1));
  process.exit(exitCode);
}

console.log('AUDIO GENERATION SPEND (one cumulative ledger; integer micro-dollars, dollars for display)\n');
console.log(`cumulative         ${usd(st.totalMicro)}  (${cents(st.totalMicro)})   cap ${usd(capMicro)}`);
console.log(`open reserves      ${usd(st.openReserveMicro)}   (included above: unsettled reserves stay charged)`);
if (replay.goLine !== null) console.log(`pilot total        ${usd(replay.totalAtGoMicro)}  (${cents(replay.totalAtGoMicro)})   FROZEN at the GO record (ledger line ${replay.goLine}); ceiling ${PILOT_CEILING_CENTS} c = ${usd(pilotCeilMicro)}`);
else console.log(`pilot total        ${usd(st.totalMicro)}  (${cents(st.totalMicro)})   no valid GO yet; ceiling ${PILOT_CEILING_CENTS} c = ${usd(pilotCeilMicro)}`);
console.log(`session stop       ${st.sessionStopCents === null ? 'none recorded' : `${st.sessionStopCents} cents (control record)`}`);
console.log(`minimax requests   ${st.minimaxCount}  (limit 1)\n`);
console.log('category      spent                 allocation (after reallocations)   used');
for (const [k, v] of Object.entries(st.byCategoryMicro)) {
  const al = alloc(k);
  const pct = al === 0n ? 0 : Number((v * 10000n) / al) / 100;
  console.log(`${k.padEnd(12)}  ${usd(v).padEnd(20)}  ${usd(al).padEnd(33)}  ${pct.toFixed(2)}%`);
}
console.log(`\nrefusals: ${refusals.length} total  ${JSON.stringify(refByRule)}`);
console.log('\ncandidates per category (generated / passed objective / rejected / not yet posted):');
for (const [k, v] of Object.entries(perCat)) console.log(`  ${k.padEnd(10)} ${v.generated} / ${v.pass} / ${v.reject} / ${v.unposted}`);
console.log('\nper model:');
for (const [k, v] of Object.entries(models)) console.log(`  ${k.padEnd(40)} ${String(v.requests).padStart(5)} requests  ${usd(v.micro)}`);
console.log('\ncost basis of the settles (numbers masked):');
for (const [k, n] of Object.entries(bases)) console.log(`  ${String(n).padStart(4)} x ${k}`);
console.log('\nprice table (scripts/audio/lib/pricing.mjs):');
for (const [k, p] of Object.entries(PRICING)) console.log(`  ${k.padEnd(40)} ${String(p.microPerUnit).padStart(6)} uUSD/${p.unit.padEnd(9)} verified: ${p.verified}`);

console.log(`\n=== REPLAY: every cap re-applied record by record (${replay.lines} ledger lines) ===`);
if (replay.breaches.length === 0) console.log('no cap was ever exceeded.');
for (const b of replay.breaches) {
  console.log(`HISTORICAL BREACH  line ${b.line}  ${b.rule}${b.category ? ' ' + b.category : ''}: peak ${usd(b.spentMicro)} against ${usd(b.limitMicro)}, over by ${usd(b.overByMicro)} (${cents(b.overByMicro)})  ${b.curedAtLine === null ? '*** STILL OPEN ***' : `cured at line ${b.curedAtLine}`}`);
}
if (replay.overruns.length) {
  const by = {};
  let sum = 0n;
  for (const o of replay.overruns) {
    by[o.category] = (by[o.category] ?? 0) + 1;
    sum += BigInt(o.overByMicro);
  }
  console.log(`SETTLES ABOVE THEIR RESERVE: ${replay.overruns.length} ${JSON.stringify(by)}, ${usd(sum)} over in total (first at line ${replay.overruns[0].line}, last at line ${replay.overruns[replay.overruns.length - 1].line})`);
}
for (const [c, n] of unreconciled) console.log(`UNRECONCILED: ${c} has ${n} settle(s) above their reserve and no reconcile record, so new ${c} admissions are refused (R8) until: node scripts/audio/gen.mjs reconcile --category ${c} --authorized-by <x> --reason <t>`);

console.log('');
if (open.length) console.log(`OPEN LIMIT VIOLATIONS:\n  - ${open.join('\n  - ')}`);
if (exitCode === EXIT_HISTORICAL) console.log(`VERDICT: the FINAL state is inside every cap, but the replay found ${historical.length} historical breach(es) and ${replay.overruns.length} settle(s) above their reserve. This is NOT a clean ledger. (exit ${EXIT_HISTORICAL})`);
else if (exitCode === 0) console.log('VERDICT: clean replay: no cap was ever exceeded and no settle came in above its reserve. (exit 0)');
else console.log('VERDICT: OPEN violation(s). (exit 1)');
void fs;
process.exit(exitCode);

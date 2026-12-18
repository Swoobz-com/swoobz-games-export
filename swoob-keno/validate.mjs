/* Gate 2 — properties + mutation battery. `node validate.mjs`
 * Part A: properties of math.js, fair.js, round.js, rank.js (each must hold).
 * Part B: MUTATIONS — a mutated copy of math.js / round.js is loaded and the SAME properties
 *         must catch it. A gate that cannot catch its own mutants measures nothing. */
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { sha256Hex } from './framework/fair.js';

// Pinned server seeds → a deterministic P7 fixture. SEED_PAY makes PICKS_PAY pay (asserted below).
const SEED_PAY = '0000'.repeat(16), SEED_B = 'cd'.repeat(32), PICKS_PAY = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
import * as R from './framework/rank.js';

const here = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
let fails = 0; const bad = m => { fails++; console.log('  FAIL ' + m); };
const ok = (c, m) => { if (!c) bad(m); };

/* ---------- properties, parameterised over the module under test ---------- */
async function properties(M, roundMod, label, fairMod = null) {
  const { deriveDraw, verifyReceipt, rejectionLimit, picksCommit } = fairMod ?? await import('./framework/fair.js');
  const errs = [];
  const t = (c, m) => { if (!c) errs.push(m); };
  try {
    // P1 hit distribution sums to 1 for every n
    for (let n = 1; n <= 10; n++) { let s = 0n; for (let k = 0; k <= n; k++) s += M.hitWays(n, k); t(s === M.TOTAL_DRAWS, `P1 sum n=${n}`); }
    // P2 every RTP in band
    for (let n = 1; n <= 10; n++) { const { num, den } = M.rtpRational(n); t(num >= 9600n * den && num <= 9700n * den, `P2 band n=${n}`); }
    // P3 monotonic pay rows, top > 0
    for (let n = 1; n <= 10; n++) { const row = M.PAYTABLE_BPS[n]; for (let k = 1; k <= n; k++) t(row[k] >= row[k - 1], `P3 mono n=${n}`); t(row[n] > 0n, `P3 top n=${n}`); }
    // P4 settle floors once, house-favoured, linear in wager
    t(M.settlePayout(1n, 1, 1) === 3n, 'P4 floor');
    t(M.settlePayout(1_000_000n, 5, 3) === 3_990_000n, 'P4 5/3');
    t(M.settlePayout(2_000_000n, 5, 3) === 2n * M.settlePayout(1_000_000n, 5, 3), 'P4 linear');
    // P5 fail-closed
    for (const f of [() => M.settlePayout(1n, 0, 0), () => M.settlePayout(1n, 11, 0), () => M.settlePayout(1n, 3, 4), () => M.settlePayout(-1n, 1, 1), () => M.settlePayout(1, 1, 1), () => M.assertPickSet([0, 0]), () => M.assertPickSet([40])]) {
      let threw = false; try { f(); } catch { threw = true; } t(threw, 'P5 fail-closed');
    }
    // P6 countHits
    t(M.countHits([1, 2, 3], [3, 2, 9]) === 2 && M.countHits([], [1]) === 0, 'P6 countHits');
    // P7 round ledger: balance after commit+settle == balance - wager + payout; settle exactly once
    const r = roundMod.createRound({ clientSeed: 'validate', balance: 100n * M.MICRO, wager: 5n * M.MICRO, serverSeeds: [SEED_PAY, SEED_B] });
    await r.ready(); r.setPicks(PICKS_PAY);
    const b0 = r.get().balance; const o = await r.commit();
    t(o.payout > 0n, 'P7 fixture must pay (else the credit check is blind)');
    { const d = new Set(o.drawn); let h = 0; for (const p of o.picks) if (d.has(p)) h++; t(h === o.hits, 'P7 hits recomputed independently'); }
    t(r.get().balance === b0 - o.wager, 'P7 debit');
    t(o.payout === M.settlePayout(o.wager, o.picks.length, o.hits), 'P7 payout = math');
    t(o.multBps === M.PAYTABLE_BPS[o.picks.length][o.hits], 'P7 mult = table');
    await r.settle();
    t(r.get().balance === b0 - o.wager + o.payout, 'P7 credit');
    let twice = false; try { await r.settle(); twice = true; } catch { /* expected */ } t(!twice, 'P7 settle twice refused');
    t(r.get().nonce === 1 && r.get().phase === 'settled', 'P7 nonce/phase');
    t(r.get().serverSeedHashHex !== o.serverSeedHashHex, 'P7 fresh commitment after settle');
    // P8 receipt re-derives; hash matches commitment; money fields are bound; forgeries read MISMATCH
    const money = { countHits: M.countHits, multiplierBps: M.multiplierBps, settlePayout: M.settlePayout };
    const v = await verifyReceipt(o, money); t(v.ok && v.hashOk && v.drawOk && v.moneyOk, 'P8 receipt');
    t(!(await verifyReceipt({ ...o, payout: o.payout + 1n }, money)).ok, 'P8 forged payout caught');
    t(!(await verifyReceipt({ ...o, hits: o.hits + 1 }, money)).ok, 'P8 forged hits caught');
    t(!(await verifyReceipt({ ...o, serverSeedHex: SEED_B }, money)).ok, 'P8 forged server seed caught');
    { const f = await verifyReceipt({ ...o, serverSeedHashHex: 'ff'.repeat(32) }, money); t(!f.ok && !f.hashOk, 'P8 forged commitment hash caught'); }
    t(!(await verifyReceipt({ ...o, serverSeedHex: SEED_B, serverSeedHashHex: await sha256Hex(SEED_B) }, money)).ok, 'P8 re-hashed forged seed still mismatches the draw');
    t(M.MAX_PICKS === 10 && M.MIN_PICKS === 1 && Object.keys(M.PAYTABLE_BPS).length === 10, 'P8b shape constants');
    // P8c the forged card: picks := drawn on the real seeds must NOT verify (picks are in the round key)
    { const forged = { ...o, picks: o.drawn.slice().sort((a, b) => a - b), hits: 10, multBps: M.PAYTABLE_BPS[10][10], payout: M.settlePayout(o.wager, 10, 10) };
      const fv = await verifyReceipt(forged, money); t(!fv.ok && !fv.drawOk, 'P8c forged card (picks=drawn) rejected'); }
    t(!(await verifyReceipt({ ...o, wager: undefined }, money)).ok, 'P8d wager without payout rejected');
    t(Object.values(M.PAYTABLE_BPS).every(Object.isFrozen), 'P8e paytable rows frozen');
    for (const bad of [[1, 1], ['1', 2], [1.5], [-1]]) { let threw = false; try { picksCommit(bad); } catch { threw = true; } t(threw, 'P8f picksCommit rejects ' + JSON.stringify(bad)); }
    t((await sha256Hex(o.serverSeedHex)) === o.serverSeedHashHex, 'P8 hash');
    // P9 no play while drawing; cannot commit with 0 picks or wager > balance
    const r2 = roundMod.createRound({ clientSeed: 'v2', balance: 1n * M.MICRO, wager: 2n * M.MICRO }); await r2.ready();
    r2.setPicks([1]); t(!r2.canCommit(), 'P9 wager>balance'); r2.setWager(1n * M.MICRO); t(r2.canCommit(), 'P9 wager==balance ok');
    r2.clearPicks(); t(!r2.canCommit(), 'P9 zero picks');
    // P10 draw: 10 distinct in [0,40); deterministic; different nonce → different draw (overwhelmingly)
    const base = { serverSeedHex: 'ab'.repeat(32), clientSeed: 'x', nonce: 0, tag: 'T', picks: [1, 2, 3], boardSize: 40, count: 10 };
    const d1 = (await deriveDraw(base)).drawn, d2 = (await deriveDraw(base)).drawn, d3 = (await deriveDraw({ ...base, nonce: 1 })).drawn;
    t(d1.length === 10 && new Set(d1).size === 10 && d1.every(x => x >= 0 && x < 40), 'P10 distinct in range');
    t(d1.join() === d2.join(), 'P10 deterministic'); t(d1.join() !== d3.join(), 'P10 nonce changes draw');
    const d4 = (await deriveDraw({ ...base, tag: 'U' })).drawn; t(d1.join() !== d4.join(), 'P10 tag separates domains');
    const d5 = (await deriveDraw({ ...base, picks: [1, 2, 4] })).drawn; t(d1.join() !== d5.join(), 'P10 picks change the draw');
    // P10c rejection arithmetic: the limit is a multiple of n and leaves fewer than n words unused, for every n the draw uses
    for (let n = 2; n <= 40; n++) { const L = rejectionLimit(n); t(L % n === 0 && L > 65536 - n && L <= 65536, `P10c rejection limit n=${n}`); }
    t(rejectionLimit(65536) === 65536 && rejectionLimit(3) === 65535, 'P10c edges');
    // P10b uniformity smoke: over 2000 draws every number lands between 60% and 140% of expectation
    { const cnt = new Array(40).fill(0); for (let n = 0; n < 2000; n++) { const d = (await deriveDraw({ ...base, nonce: n })).drawn; for (const x of d) cnt[x]++; }
      const exp = 2000 * 10 / 40; t(cnt.every(c => c > exp * 0.6 && c < exp * 1.4), 'P10b uniform (' + Math.min(...cnt) + '..' + Math.max(...cnt) + ' vs ' + exp + ')'); }
    // P11 rank: monotonic, fail-closed, loss-amplified, EV-untouched (rank never appears in math)
    t(R.computeRank(0n) === 0 && R.computeRank(-5n) === 0, 'P11 fail-closed');
    let last = 0; for (let p = 0n; p < 30_000_000_000n; p += 250_000_000n) { const rk = R.computeRank(p); t(rk >= last, 'P11 monotonic'); last = rk; }
    t(R.pointsForRound(1_000_000n, 0n) > R.pointsForRound(1_000_000n, 5_000_000n), 'P11 loss amp');
  } catch (e) { errs.push('threw: ' + (e.message || e)); }
  return errs;
}

/* ---------- Part A ---------- */
console.log('A. properties on the real modules');
{
  const M = await import('./js/math.js'); const roundMod = await import('./js/round.js');
  const errs = await properties(M, roundMod, 'real', await import('./framework/fair.js'));
  errs.forEach(e => bad(e));
  console.log(errs.length ? `  ${errs.length} property failures` : '  all properties hold');
}

/* ---------- Part B: mutations ---------- */
const MUTS = [
  ['math', 'rtp +1 tier', s => s.replace('1:  [0n, 38_600n]', '1:  [0n, 41_000n]')],
  ['math', 'rtp -1 tier', s => s.replace('10: [0n,      0n,      0n,  13_600n', '10: [0n,      0n,      0n,  10_000n')],
  ['math', 'non-monotonic row', s => s.replace('3:  [0n,  9_800n, 30_200n, 100_000n]', '3:  [0n, 30_200n,  9_800n, 100_000n]')],
  ['math', 'round half-up', s => s.replace('return (wagerMicro * multiplierBps(picks, hits)) / ONE_X_BPS;', 'return (wagerMicro * multiplierBps(picks, hits) + ONE_X_BPS / 2n) / ONE_X_BPS;')],
  ['math', 'off-by-one hitWays', s => s.replace('binom(BOARD_SIZE - picks, DRAW_COUNT - k)', 'binom(BOARD_SIZE - picks, DRAW_COUNT - k - 1)')],
  ['math', 'accept 11 picks', s => s.replace('export const MAX_PICKS = 10;', 'export const MAX_PICKS = 11;')],
  ['math', 'countHits ignores last', s => s.replace('for (const p of picks) if (d.has(p)) h++;', 'for (const p of picks.slice(0, -1)) if (d.has(p)) h++;')],
  ['round', 'double credit', s => s.replace('state.balance += state.outcome.payout;', 'state.balance += state.outcome.payout * 2n;')],
  ['round', 'no debit', s => s.replace('state.balance -= state.wager;', '')],
  ['round', 'settle twice allowed', s => s.replace("if (state.phase !== 'draw' || !state.outcome) throw new Error('nothing to settle');", "if (!state.outcome) throw new Error('nothing to settle');")],
  ['round', 'stale commitment reused', s => s.replace('await commitNextServerSeed();\n      emit();\n      return state.outcome;', 'emit();\n      return state.outcome;')],
  ['round', 'payout from table not math', s => s.replace('const payout = M.settlePayout(state.wager, picks.length, hits);', 'const payout = state.wager * multBps / 10_000n + 1n;')],
  ['round', 'commit ignores balance', s => s.replace('state.wager <= state.balance &&', '')],
  ['round', 'hits inflated by one', s => s.replace('const hits = M.countHits(picks, drawn);', 'const hits = Math.min(picks.length, M.countHits(picks, drawn) + 1);')],
  ['fair', 'modulo bias (no rejection)', s => s.replace('export function rejectionLimit(n) { return 65536 - (65536 % n); }', 'export function rejectionLimit(n) { return 65536; }')],
  ['fair', 'hash commitment ignored', s => s.replace('const hashOk = (await sha256Hex(r.serverSeedHex)) === r.serverSeedHashHex;', 'const hashOk = true;')],
  ['fair', 'tag dropped from round key', s => s.replace('return sha256Hex(`${serverSeedHex}:${clientSeed}:${nonce}:${tag}:P${picksCommit(picks)}`);', 'return sha256Hex(`${serverSeedHex}:${clientSeed}:${nonce}:P${picksCommit(picks)}`);')],
  ['fair', 'money fields unbound', s => s.replace('if (money && moneyOk) {', 'if (false) {')],
  ['fair', 'picks dropped from round key', s => s.replace('return sha256Hex(`${serverSeedHex}:${clientSeed}:${nonce}:${tag}:P${picksCommit(picks)}`);', 'return sha256Hex(`${serverSeedHex}:${clientSeed}:${nonce}:${tag}`);')],
  ['math', 'paytable row writable', s => s.replace('for (const row of Object.values(PAYTABLE_BPS)) Object.freeze(row);', '')],
];
console.log('\nB. mutation battery');
const tmp = here + '_mut/';
await rm(tmp, { recursive: true, force: true }); await mkdir(tmp + 'js', { recursive: true }); await mkdir(tmp + 'framework', { recursive: true });
const lf = p => readFile(p, 'utf8').then(x => x.replace(/\r\n/g, '\n'));
const srcMath = await lf(here + 'js/math.js'), srcRound = await lf(here + 'js/round.js'), srcFair = await lf(here + 'framework/fair.js');
const srcOf = f => f === 'math' ? srcMath : f === 'round' ? srcRound : srcFair;
for (const f of ['rank.js', 'store.js']) await writeFile(tmp + 'framework/' + f, await readFile(here + 'framework/' + f));
let caught = 0;
for (let i = 0; i < MUTS.length; i++) {
  const [file, name, fn] = MUTS[i];
  const m = fn(srcOf(file));
  if (m === srcOf(file)) { bad(`mutation "${name}" did not apply (pattern drift)`); continue; }
  // every mutant gets its own module graph: the import specifiers carry ?m=<i> so nothing is served from cache
  await writeFile(tmp + 'js/math.js', file === 'math' ? m : srcMath);
  await writeFile(tmp + 'js/round.js', (file === 'round' ? m : srcRound).replace("'../framework/fair.js'", `'../framework/fair.js?m=${i}'`).replace("'./math.js'", `'./math.js?m=${i}'`));
  await writeFile(tmp + 'framework/fair.js', file === 'fair' ? m : srcFair);
  let errs;
  try {
    const M = await import(pathToFileURL(tmp + 'js/math.js').href + `?m=${i}`);
    const fairMod = await import(pathToFileURL(tmp + 'framework/fair.js').href + `?m=${i}`);
    const roundMod = await import(pathToFileURL(tmp + 'js/round.js').href + `?m=${i}`);
    errs = await properties(M, roundMod, name, fairMod);
  } catch (e) { errs = ['load-time gate threw: ' + (e.message || e)]; }
  const c = errs.length > 0; if (c) caught++; else bad(`mutation NOT caught: ${name}`);
  console.log(`  ${c ? 'caught ' : 'MISSED '} ${file}/${name}${c ? `  ← ${errs.length} propert${errs.length > 1 ? 'ies' : 'y'}: ` + errs.map(e => e.split(' (')[0].slice(0, 34)).join(' | ').slice(0, 120) : ''}`);
}
await rm(tmp, { recursive: true, force: true });
console.log(`  ${caught}/${MUTS.length} mutations caught`);
console.log(fails ? `\nVALIDATE FAIL (${fails})` : '\nVALIDATE OK');
process.exit(fails ? 1 : 0);

/* Gate 2 — properties + mutation battery. `node validate.mjs`
 * Part A: properties of math.js, fair.js, round.js, rank.js (each must hold).
 * Part A also covers the S16 O-risk risk selector (P12a-h: per-risk shape/band/frozen, classic unchanged, unknown risk throws, settle uses the
 *         round's risk, draw identical across risks, determinism, risk locked mid-round, tables pinned).
 * Part B: MUTATIONS — a mutated copy of math.js / round.js is loaded and the SAME properties
 *         must catch it. A gate that cannot catch its own mutants measures nothing. */
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { sha256Hex } from './framework/fair.js';

// Pinned server seeds → a deterministic P7 fixture. SEED_PAY makes PICKS_PAY pay (asserted below).
const SEED_PAY = '0000'.repeat(16), SEED_B = 'cd'.repeat(32), PICKS_PAY = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
import * as R from './framework/rank.js';
/* S16 O-risk: the classic table as it was BEFORE the risk selector (js/math.js 2026-10-19, md5 685c193e…). Pinned here, independent of math.js. */
const CLASSIC_PRE = {
  1: [0, 38600], 2: [0, 19000, 40600], 3: [0, 9800, 30200, 100000], 4: [0, 7800, 17500, 48700, 216000], 5: [0, 2400, 13600, 39900, 160700, 360000],
  6: [0, 0, 9700, 36000, 68200, 160800, 400000], 7: [0, 0, 4600, 29200, 43800, 136400, 302200, 600000],
  8: [0, 0, 0, 21400, 38900, 126600, 214300, 535900, 700000], 9: [0, 0, 0, 15100, 29200, 77900, 146200, 428900, 584900, 850000],
  10: [0, 0, 0, 13600, 21900, 43800, 77900, 165600, 487100, 779500, 1000000],
};
const RISK_NAMES = ['classic', 'low', 'medium', 'high'];
const RISK_PIN = {   // sha256 of JSON [[picks, [cell bps as strings]], ...] per risk
  classic: 'f41af8a1642a1be6651d8d4f8fdd2c361b8530cf92d1b0e2ce929488fd8ad0e3', low: '36bc1e3f56d68f30b60adccac19437559236ad557a46c470613e043ea17e27c0',
  medium: '0080523e0e15fdfe6ac891305db1b156a4d609175fce38d5d81e48dcc7209504', high: '7704ef1910da7635d3203f412b1c35c8317bbb1c8f9aafef45297b3e38b83a98',
};

const here = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
let fails = 0; const bad = m => { fails++; console.log('  FAIL ' + m); };
const ok = (c, m) => { if (!c) bad(m); };

/* ---------- properties, parameterised over the module under test ---------- */
async function properties(M, roundMod, label, fairMod = null, discMod = null) {
  const { deriveDraw, verifyReceipt, rejectionLimit, picksCommit } = fairMod ?? await import('./framework/fair.js');
  const { payDisclosure, payDisclosureText } = discMod ?? await import('./js/pay-disclosure.js');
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
    // ---------- P12 risk selector (S16 O-risk) ----------
    // P12a the four names, every table/row deep-frozen, monotone, top > 0, exact RTP in band, cells on the 0.01x grid
    t(Array.isArray(M.RISKS) && M.RISKS.join() === RISK_NAMES.join() && Object.isFrozen(M.RISKS) && M.DEFAULT_RISK === 'classic', 'P12a risk names / default');
    t(!!M.PAYTABLES_BPS && Object.isFrozen(M.PAYTABLES_BPS) && Object.keys(M.PAYTABLES_BPS).join() === RISK_NAMES.join(), 'P12a tables frozen + keyed');
    for (const risk of RISK_NAMES) {
      const tb = M.PAYTABLES_BPS?.[risk];
      t(!!tb && Object.isFrozen(tb) && Object.keys(tb).length === 10, `P12a ${risk} frozen/shape`);
      if (!tb) continue;
      for (let n = 1; n <= 10; n++) {
        const row = tb[n]; t(Object.isFrozen(row) && row.length === n + 1, `P12a ${risk} row ${n} frozen/len`);
        for (let k = 1; k <= n; k++) t(row[k] >= row[k - 1], `P12a ${risk} mono n=${n}`);
        t(row[n] > 0n, `P12a ${risk} top n=${n}`);
        t(row.every(v => typeof v === 'bigint' && v >= 0n && v % 100n === 0n), `P12a ${risk} cells n=${n}`);
        let num = 0n; for (let k = 0; k <= n; k++) num += M.hitWays(n, k) * row[k];   // RTP recomputed here, not via rtpRational
        t(num >= 9600n * M.TOTAL_DRAWS && num <= 9700n * M.TOTAL_DRAWS, `P12a ${risk} band n=${n}`);
        const rr = M.rtpRational(n, risk); t(rr.num === num && rr.den === M.TOTAL_DRAWS, `P12a ${risk} rtpRational n=${n}`);
        for (let k = 0; k <= n; k++) t(M.multiplierBps(n, k, risk) === row[k], `P12a ${risk} multiplierBps n=${n}`);
      }
    }
    // P12b classic byte-identical to the pre-risk table, and PAYTABLE_BPS is (still) the classic table
    t(M.PAYTABLES_BPS?.classic === M.PAYTABLE_BPS, 'P12b classic alias');
    for (let n = 1; n <= 10; n++) t(M.PAYTABLE_BPS[n].map(String).join() === CLASSIC_PRE[n].map(String).join(), `P12b classic row ${n} unchanged`);
    t(M.settlePayout(1_000_000n, 5, 3) === M.settlePayout(1_000_000n, 5, 3, 'classic'), 'P12b omitted risk = classic');
    // P12h every table pinned by digest (the values a verifier re-derived in output/s16-ui/O-risk/verify-pack/derive-tables.mjs): any cell change is caught
    for (const risk of RISK_NAMES) { const tb = M.PAYTABLES_BPS?.[risk]; if (!tb) continue;
      t((await sha256Hex(JSON.stringify(Object.entries(tb).map(([n, row]) => [n, row.map(String)])))) === RISK_PIN[risk], `P12h ${risk} table pinned`); }
    // P12c an unknown risk throws, everywhere
    for (const badRisk of ['x', 'HIGH', '', null, 0, 'toString', '__proto__', 'constructor', 'hasOwnProperty']) {
      for (const f of [() => M.multiplierBps(1, 1, badRisk), () => M.settlePayout(1n, 1, 1, badRisk), () => M.rtpRational(1, badRisk), () => M.assertRisk(badRisk), () => roundMod.createRound({ risk: badRisk })]) {
        let threw = false; try { f(); } catch { threw = true; } t(threw, 'P12c unknown risk throws: ' + String(badRisk));
      }
    }
    { const rx = roundMod.createRound({ clientSeed: 'v12c' }); let threw = false; try { rx.setRisk('x'); } catch { threw = true; } t(threw && rx.get().risk === 'classic', 'P12c setRisk unknown throws'); }
    // P12d settle uses the ROUND's risk; the outcome/receipt carry it; the receipt binds it. P12e the draw is identical for every risk.
    const byRisk = {};
    for (const risk of RISK_NAMES) {
      const rr = roundMod.createRound({ clientSeed: 'validate', balance: 100n * M.MICRO, wager: 5n * M.MICRO, serverSeeds: [SEED_PAY, SEED_B], risk });
      await rr.ready(); rr.setPicks(PICKS_PAY);
      t(rr.get().risk === risk, `P12d state risk ${risk}`);
      const b = rr.get().balance; const oo = await rr.commit();
      t(oo.risk === risk, `P12d outcome carries risk ${risk}`);
      t(oo.multBps === M.PAYTABLES_BPS?.[risk]?.[oo.picks.length]?.[oo.hits], `P12d mult = ${risk} table`);
      t(oo.payout === (oo.wager * M.PAYTABLES_BPS?.[risk]?.[oo.picks.length]?.[oo.hits]) / 10_000n, `P12d payout = ${risk} table (recomputed)`);
      await rr.settle();
      t(rr.get().balance === b - oo.wager + oo.payout, `P12d ledger ${risk}`);
      const vv = await verifyReceipt(oo, money); t(vv.ok && vv.moneyOk, `P12d receipt verifies ${risk}`);
      byRisk[risk] = oo;
    }
    { const os = RISK_NAMES.map(k => byRisk[k]);
      t(new Set(os.map(o2 => String(o2.multBps))).size === 4, 'P12d fixture discriminates the four tables (else the settle check is blind)');
      t(os.every(o2 => o2.drawn.join() === os[0].drawn.join() && o2.roundKeyHex === os[0].roundKeyHex && o2.tag === os[0].tag && o2.hits === os[0].hits), 'P12e draw identical across risks');
      // a receipt that claims another risk (money re-derived for that risk) still verifies the draw, but a risk swap without the money reads MISMATCH
      const swapped = { ...byRisk.classic, risk: 'high' }; t(!(await verifyReceipt(swapped, money)).ok, 'P12d risk swap on a receipt caught');
      t(!(await verifyReceipt({ ...byRisk.high, risk: undefined }, money)).ok, 'P12d risk stripped from a high receipt caught');
      t(!(await verifyReceipt({ ...byRisk.high, risk: 'bogus' }, money)).ok, 'P12d unknown risk on a receipt = MISMATCH (no throw)'); }
    // P12f determinism: same seed + picks + risk = same outcome and payout
    for (const risk of ['low', 'high']) {
      const mk = async () => { const rq = roundMod.createRound({ clientSeed: 'validate', balance: 100n * M.MICRO, wager: 5n * M.MICRO, serverSeeds: [SEED_PAY, SEED_B], risk }); await rq.ready(); rq.setPicks(PICKS_PAY); return rq.commit(); };
      const a = await mk(), b2 = await mk();
      t(a.drawn.join() === b2.drawn.join() && a.hits === b2.hits && a.multBps === b2.multBps && a.payout === b2.payout && a.risk === b2.risk, `P12f deterministic ${risk}`);
    }
    // P12g the risk is locked from commit until next(): refused in 'draw' and 'settled', the outcome keeps its risk, free again after next()
    { const rl = roundMod.createRound({ clientSeed: 'validate', balance: 100n * M.MICRO, wager: 5n * M.MICRO, serverSeeds: [SEED_PAY, SEED_B], risk: 'low' });
      await rl.ready(); rl.setPicks(PICKS_PAY); t(rl.setRisk('medium') === true && rl.get().risk === 'medium', 'P12g setRisk while picking');
      const ol = await rl.commit();
      t(rl.setRisk('high') === false && rl.get().risk === 'medium', 'P12g risk locked in draw');
      const sl = await rl.settle();
      t(sl.risk === 'medium' && sl.multBps === M.PAYTABLES_BPS?.medium?.[10]?.[sl.hits] && ol.risk === 'medium', 'P12g settled with the committed risk');
      t(rl.setRisk('high') === false && rl.get().risk === 'medium', 'P12g risk locked in settled');
      rl.next(); t(rl.setRisk('high') === true && rl.get().risk === 'high', 'P12g free again after next()'); }
    // P13 (S16 O-risk F1) the help footnote's numbers are DERIVED: per risk the disclosed RTP range CONTAINS every pick count's exact RTP and is tight to
    //     the 0.01 % grid, the biggest pay is the real largest cell, `where` lists the first hit count that pays it per pick count, and the rendered text
    //     carries exactly those numbers. index.html carries NO typed RTP / biggest-pay figure (it is filled from the table at run time).
    for (const risk of RISK_NAMES) {
      const d = payDisclosure(M, risk); let lo = null, hi = null, top = 0n; const where = [];
      for (let n = 1; n <= 10; n++) {
        const { num, den } = M.rtpRational(n, risk);
        t(num >= d.rtpMinBps * den && num <= d.rtpMaxBps * den, `P13 ${risk} n=${n} RTP inside the disclosed range`);
        lo = lo === null || num / den < lo ? num / den : lo; hi = hi === null || (num + den - 1n) / den > hi ? (num + den - 1n) / den : hi;
        for (const c of M.PAYTABLES_BPS[risk][n]) if (c > top) top = c;
      }
      t(d.rtpMinBps === lo && d.rtpMaxBps === hi, `P13 ${risk} range is tight (${d.rtpMinBps}-${d.rtpMaxBps} vs ${lo}-${hi} bps)`);
      t(d.maxBps === top, `P13 ${risk} biggest pay is the largest cell`);
      for (let n = 1; n <= 10; n++) { const f = M.PAYTABLES_BPS[risk][n].findIndex(c => c === top); if (f >= 0) where.push(`${f} of ${n}`); }
      t(d.where.join() === where.join() && where.length > 0, `P13 ${risk} where-list (${d.where.join('|')})`);
      const txt = payDisclosureText(M, risk, risk), pc = b => `${b / 100n}.${String(b % 100n).padStart(2, '0')}`;
      t(txt.includes(`${pc(lo)}% to ${pc(hi)}%`) && txt.includes(`biggest pay ${top / 10_000n}x your bet`) && d.where.every(w => txt.includes(w)), `P13 ${risk} text carries the derived numbers`);
    }
    { const html = await readFile(here + 'index.html', 'utf8'); const note = html.match(/<p class="footnote">40 numbers.*?<\/p>/s)?.[0] ?? '';
      t(note.includes('id="payNote"') && !/\d+(\.\d+)?\s*%/.test(note) && !/biggest pay\s*\d/.test(note), 'P13 index.html footnote has no typed RTP / biggest-pay figure'); }
    // P14 (S16 O-risk F1) verifyReceipt: ONLY the unknown-risk RangeError reads MISMATCH; any other throw out of the money binder surfaces (not swallowed)
    { const rq = roundMod.createRound({ clientSeed: 'validate', balance: 100n * M.MICRO, wager: 5n * M.MICRO, serverSeeds: [SEED_PAY, SEED_B], risk: 'high' });
      await rq.ready(); rq.setPicks(PICKS_PAY); await rq.commit(); const rb = await rq.settle();
      const p11 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], bad11 = { ...rb, picks: p11 }; bad11.hits = M.countHits(p11, (await deriveDraw(bad11)).drawn);
      let threw = false; try { await verifyReceipt(bad11, { countHits: M.countHits, multiplierBps: M.multiplierBps, settlePayout: M.settlePayout }); } catch (e) { threw = e instanceof RangeError; }
      t(threw, 'P14 a malformed receipt (11 picks, hits consistent) surfaces its error, it is not swallowed into MISMATCH'); }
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
  ['math', 'round half-up', s => s.replace('return (wagerMicro * multiplierBps(picks, hits, risk)) / ONE_X_BPS;', 'return (wagerMicro * multiplierBps(picks, hits, risk) + ONE_X_BPS / 2n) / ONE_X_BPS;')],
  ['math', 'off-by-one hitWays', s => s.replace('binom(BOARD_SIZE - picks, DRAW_COUNT - k)', 'binom(BOARD_SIZE - picks, DRAW_COUNT - k - 1)')],
  ['math', 'accept 11 picks', s => s.replace('export const MAX_PICKS = 10;', 'export const MAX_PICKS = 11;')],
  ['math', 'countHits ignores last', s => s.replace('for (const p of picks) if (d.has(p)) h++;', 'for (const p of picks.slice(0, -1)) if (d.has(p)) h++;')],
  ['round', 'double credit', s => s.replace('state.balance += state.outcome.payout;', 'state.balance += state.outcome.payout * 2n;')],
  ['round', 'no debit', s => s.replace('state.balance -= state.wager;', '')],
  ['round', 'settle twice allowed', s => s.replace("if (state.phase !== 'draw' || !state.outcome) throw new Error('nothing to settle');", "if (!state.outcome) throw new Error('nothing to settle');")],
  ['round', 'stale commitment reused', s => s.replace('await commitNextServerSeed();\n      emit();\n      return state.outcome;', 'emit();\n      return state.outcome;')],
  ['round', 'payout from table not math', s => s.replace('const payout = M.settlePayout(state.wager, picks.length, hits, risk);', 'const payout = state.wager * multBps / 10_000n + 1n;')],
  ['round', 'commit ignores balance', s => s.replace('state.wager <= state.balance &&', '')],
  ['round', 'hits inflated by one', s => s.replace('const hits = M.countHits(picks, drawn);', 'const hits = Math.min(picks.length, M.countHits(picks, drawn) + 1);')],
  ['fair', 'modulo bias (no rejection)', s => s.replace('export function rejectionLimit(n) { return 65536 - (65536 % n); }', 'export function rejectionLimit(n) { return 65536; }')],
  ['fair', 'hash commitment ignored', s => s.replace('const hashOk = (await sha256Hex(r.serverSeedHex)) === r.serverSeedHashHex;', 'const hashOk = true;')],
  ['fair', 'tag dropped from round key', s => s.replace('return sha256Hex(`${serverSeedHex}:${clientSeed}:${nonce}:${tag}:P${picksCommit(picks)}`);', 'return sha256Hex(`${serverSeedHex}:${clientSeed}:${nonce}:P${picksCommit(picks)}`);')],
  ['fair', 'money fields unbound', s => s.replace('if (money && moneyOk) {', 'if (false) {')],
  ['fair', 'picks dropped from round key', s => s.replace('return sha256Hex(`${serverSeedHex}:${clientSeed}:${nonce}:${tag}:P${picksCommit(picks)}`);', 'return sha256Hex(`${serverSeedHex}:${clientSeed}:${nonce}:${tag}`);')],
  ['math', 'paytable row writable', s => s.replace('for (const row of Object.values(PAYTABLE_BPS)) Object.freeze(row);', '')],
  // S16 O-risk mutations
  ['math', 'risk cell out of band (high 1 pick up)', s => s.replace('  1:  [         0n,    38_600n],', '  1:  [         0n,    41_000n],')],
  ['math', 'risk cell out of band (medium 3 picks down)', s => s.replace('[         0n,         0n,    27_100n,   490_000n]', '[         0n,         0n,    17_100n,   490_000n]')],
  ['math', 'risk cell out of band (low 0-hit up)', s => s.replace('  1:  [     6_900n,    18_000n],', '  1:  [     9_900n,    18_000n],')],
  ['math', 'risk table writable', s => s.replace('const freezeTable = t => { for (const row of Object.values(t)) Object.freeze(row); return Object.freeze(t); };', 'const freezeTable = t => t;')],
  ['math', 'risk row writable (table frozen)', s => s.replace('const freezeTable = t => { for (const row of Object.values(t)) Object.freeze(row); return Object.freeze(t); };', 'const freezeTable = t => Object.freeze(t);')],
  ['math', 'non-monotonic risk row', s => s.replace('[         0n,         0n,         0n,    97_400n, 2_530_000n]', '[         0n,         0n,    97_400n,         0n, 2_530_000n]')],
  ['math', 'unknown risk falls back to classic', s => s.replace("if (typeof risk !== 'string' || !RISKS.includes(risk)) throw new RangeError('unknown risk');", '').replace('return PAYTABLES_BPS[risk][picks];', 'return (Object.hasOwn(PAYTABLES_BPS, risk) ? PAYTABLES_BPS[risk] : PAYTABLE_BPS)[picks];')],
  ['math', 'risk cell nudged inside the band', s => s.replace(' 2_442_800n,10_000_000n]', ' 2_442_900n,10_000_000n]')],
  ['math', 'tables swapped (high pays low)', s => s.replace('high: freezeTable(HIGH_BPS)', 'high: freezeTable(LOW_BPS)')],
  ['round', 'settle ignores risk', s => s.replace('const multBps = M.multiplierBps(picks.length, hits, risk);\n      const payout = M.settlePayout(state.wager, picks.length, hits, risk);', 'const multBps = M.multiplierBps(picks.length, hits);\n      const payout = M.settlePayout(state.wager, picks.length, hits);')],
  ['round', 'payout ignores risk (mult right)', s => s.replace('const payout = M.settlePayout(state.wager, picks.length, hits, risk);', 'const payout = M.settlePayout(state.wager, picks.length, hits);')],
  ['round', 'risk switchable mid-round', s => s.replace("if (state.phase !== 'pick') return false;\n      state.risk = risk;", 'state.risk = risk;')],
  ['round', 'risk read at settle, not commit', s => s.replace("risk = state.risk;   // the round's risk", "risk = 'classic';   // the round's risk").replace('state.outcome = Object.freeze({ ...state.outcome, settled: true });', 'state.outcome = Object.freeze({ ...state.outcome, risk: state.risk, settled: true });')],
  ['round', 'outcome drops risk', s => s.replace('picks, drawn, hits, risk, multBps,', 'picks, drawn, hits, multBps,')],
  ['round', 'draw depends on risk', s => s.replace('tag: TAG, picks, boardSize: M.BOARD_SIZE', "tag: risk === 'classic' ? TAG : TAG + ':' + risk, picks, boardSize: M.BOARD_SIZE")],
  ['round', 'unknown risk accepted at create', s => s.replace('  M.assertRisk(risk0);   // an unknown risk throws, also at creation\n', '')],
  ['fair', 'risk unbound in receipt', s => s.replace('money.multiplierBps(r.picks.length, hits, r.risk)', 'money.multiplierBps(r.picks.length, hits)').replace('money.settlePayout(r.wager, r.picks.length, hits, r.risk)', 'money.settlePayout(r.wager, r.picks.length, hits)')],
  // S16 O-risk F1 mutations
  ['fair', 'receipt catch swallows every throw', s => s.replace("if (!(e instanceof RangeError) || e.message !== 'unknown risk') throw e;", '')],
  ['disc', 'rtp high end floored (range misses the top row)', s => s.replace('const floor = num / den, ceil = (num + den - 1n) / den;', 'const floor = num / den, ceil = num / den;')],
  ['disc', 'rtp low end ceilinged', s => s.replace('const floor = num / den, ceil = (num + den - 1n) / den;', 'const floor = (num + den - 1n) / den, ceil = (num + den - 1n) / den;')],
  ['disc', 'biggest pay ignores the 10-pick row', s => s.replace('for (const cell of M.payRow(n, risk)) if (cell > maxBps) maxBps = cell;', 'if (n < M.MAX_PICKS) for (const cell of M.payRow(n, risk)) if (cell > maxBps) maxBps = cell;')],
  ['disc', 'biggest pay typed (1000x for every risk)', s => s.replace('return { rtpMinBps: rtpMin, rtpMaxBps: rtpMax, maxBps, where };', 'return { rtpMinBps: rtpMin, rtpMaxBps: rtpMax, maxBps: 10_000_000n, where };')],
  ['disc', 'where-list drops the 9-of-9 row', s => s.replace('if (first >= 0) where.push', 'if (first >= 0 && n !== 9) where.push')],
];
console.log('\nB. mutation battery');
const tmp = here + '_mut/';
await rm(tmp, { recursive: true, force: true }); await mkdir(tmp + 'js', { recursive: true }); await mkdir(tmp + 'framework', { recursive: true });
const lf = p => readFile(p, 'utf8').then(x => x.replace(/\r\n/g, '\n'));
const srcMath = await lf(here + 'js/math.js'), srcRound = await lf(here + 'js/round.js'), srcFair = await lf(here + 'framework/fair.js');
const srcDisc = await lf(here + 'js/pay-disclosure.js');
const srcOf = f => f === 'math' ? srcMath : f === 'round' ? srcRound : f === 'disc' ? srcDisc : srcFair;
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
  await writeFile(tmp + 'js/pay-disclosure.js', file === 'disc' ? m : srcDisc);
  let errs;
  try {
    const M = await import(pathToFileURL(tmp + 'js/math.js').href + `?m=${i}`);
    const fairMod = await import(pathToFileURL(tmp + 'framework/fair.js').href + `?m=${i}`);
    const roundMod = await import(pathToFileURL(tmp + 'js/round.js').href + `?m=${i}`);
    const discMod = await import(pathToFileURL(tmp + 'js/pay-disclosure.js').href + `?m=${i}`);
    errs = await properties(M, roundMod, name, fairMod, discMod);
  } catch (e) { errs = ['load-time gate threw: ' + (e.message || e)]; }
  const c = errs.length > 0; if (c) caught++; else bad(`mutation NOT caught: ${name}`);
  console.log(`  ${c ? 'caught ' : 'MISSED '} ${file}/${name}${c ? `  ← ${errs.length} propert${errs.length > 1 ? 'ies' : 'y'}: ` + errs.map(e => e.split(' (')[0].slice(0, 34)).join(' | ').slice(0, 120) : ''}`);
}
await rm(tmp, { recursive: true, force: true });
console.log(`  ${caught}/${MUTS.length} mutations caught`);
console.log(fails ? `\nVALIDATE FAIL (${fails})` : '\nVALIDATE OK');
process.exit(fails ? 1 : 0);

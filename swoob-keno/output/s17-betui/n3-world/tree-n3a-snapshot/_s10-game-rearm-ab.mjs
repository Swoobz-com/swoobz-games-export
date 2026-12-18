// S10 M2 · V62 re-arm (orchestrator ruling r13, HIT-RULES-D14 S8.47) on the REAL game, ported from _s9-rearm-ab.mjs.
//  · normal: re-arm when every board / fx effect is done (pre-S9 rule, no fixed floor): 0 <= re-arm - end of the last finite board
//    effect (Web + CSS animations on the tiles and the fx layer, impact surfaces, the ceremony end) <= two 60 Hz frames + 5 ms
//  · reduced motion: re-arm = ceremony end (the settle on a no-win round) + ONE module-const tail (RM_REARM_TAIL 30 ms):
//    -1 <= re-arm - (end + 30) <= one frame + 16 ms
//  · parity: |median(re-arm - settle) RM - median normal| <= 50 ms per view and round type
// Rounds: 3 hits won (seed lastHit, ceremony) and 2 hits no win (seed noWin, no ceremony); desktop + phone 393; RUNS each (default 3).
// Also prints the normal drain (re-arm - ceremony end) pooled, and its median rounded to 5 ms (the RM tail's source; 30 ms today,
// re-set from the real-device A/B, overview §5 c).
// Must-fail control: --re-arm-ms forced to 300 ms (normal) -> re-arm 300 ms after the effects -> FAIL.
// Timing only counts with CPU < 60 % before AND after; else RESULT INVALID (exit 2). Run: node _s10-game-rearm-ab.mjs
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const FRAME = 1000 / 60, TAIL = 30, RUNS = +(process.env.RUNS || 3);
const cpu0 = H.cpu();
const server = await H.ensureServer();
const { browser, close } = await H.launch('rearm');
const r1 = x => Math.round(x * 10) / 10;
const med = a => { const s = a.slice().sort((p, q) => p - q); return s[s.length >> 1]; };

async function once(vp, rm, seed, css = null, turbo = false) {
  const { page, pageErrors } = await H.openGame(browser, { url: H.gameUrl(seed), vp, rm, css, turbo });
  const r = await H.pickAndPlay(page, H.PICKS, { timeout: 40000 });
  await page.close();
  const T = r.trace, rearm = H.byType(T, 'rearm')[0].at, settle = H.byType(T, 'settle')[0].at, cend = H.byType(T, 'ceremony-end')[0].end;
  const commit = H.byType(T, 'commit')[0].at;
  const ends = [cend, ...r.waapi.filter(w => w.cell != null && w.finite && !w.loop && w.end != null && w.created > commit).map(w => w.end),
    ...r.anims.filter(a => a.finite && a.end != null && a.cell != null).map(a => a.end), ...r.impacts.map(i => i.removed ?? Infinity)];
  return { rearm, settle, cend, fxEnd: Math.max(...ends), errs: r.errors.concat(pageErrors) };
}
const drains = [];
try {
  for (const turbo of [false, true]) for (const [vn, vp] of [['desktop', H.VIEWS.desktop], ['phone393', H.VIEWS.phone393]]) for (const [rname, seed] of [['3 hits won', H.SEEDS.lastHit], ['2 hits no win', H.SEEDS.noWin]]) {
    const vname = vn + (turbo ? ' TURBO' : '');
    const N = [], M = [];
    for (let i = 0; i < RUNS; i++) { N.push(await once(vp, false, seed, null, turbo)); M.push(await once(vp, true, seed, null, turbo)); }
    if ([...N, ...M].some(x => !Number.isFinite(x.fxEnd))) { R.fault(`re-arm ${vname} ${rname}`, 'an impact surface was still attached at the end'); continue; }
    N.forEach(x => drains.push(x.rearm - x.cend));
    const nLate = N.map(x => r1(x.rearm - x.fxEnd)), mLate = M.map(x => r1(x.rearm - (x.cend + TAIL)));
    const par = med(M.map(x => x.rearm - x.settle)) - med(N.map(x => x.rearm - x.settle));
    const errs = [...N, ...M].flatMap(x => x.errs);
    R.verdict(nLate.every(d => d >= 0 && d <= 2 * FRAME + 5) && !errs.length, `V62 re-arm ${vname} ${rname} normal: when every effect is done, no floor`, `re-arm - last effect end ${JSON.stringify(nLate)} ms (0 .. ${r1(2 * FRAME + 5)})`);
    R.verdict(mLate.every(d => d >= -1 && d <= FRAME + 16) && M.every(x => x.rearm >= x.fxEnd - 1), `V62 re-arm ${vname} ${rname} reduced motion: ceremony end + ${TAIL} ms, never before an effect`, `re-arm - (end + ${TAIL}) ${JSON.stringify(mLate)} ms (-1 .. ${r1(FRAME + 16)})`);
    R.verdict(Math.abs(par) <= 50, `V62 re-arm ${vname} ${rname} parity RM vs normal (re-arm - settle)`, `median RM - normal ${r1(par)} ms (bound 50)`);
  }
  const k = await once(H.VIEWS.desktop, false, H.SEEDS.lastHit, ':root{--re-arm-ms:300ms}'), kl = k.rearm - k.fxEnd;
  R.verdict(kl >= 0 && kl <= 2 * FRAME + 5, 'V62 re-arm control: --re-arm-ms forced to 300 ms (normal) (must FAIL)', `re-arm - last effect end ${r1(kl)} ms`, true);
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); }
await H.sleep(5000);
const cpu1 = H.cpu(), cpuOk = cpu0 < 60 && cpu1 < 60;
R.out.forEach(l => console.log(l));
const md = drains.length ? med(drains) : NaN;
console.log(`normal drain (re-arm - ceremony end), pooled ${drains.length} runs: median ${r1(md)} ms -> rounded to 5 ms: ${Math.round(md / 5) * 5} ms (RM_REARM_TAIL is ${TAIL})`);
console.log(`server: ${server} · CPU before ${cpu0} % after ${cpu1} % -> timing ${cpuOk ? 'COUNTS' : 'DOES NOT COUNT (box busy)'}`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : cpuOk ? 'RESULT PASS (every line passes, the must-fail control fails)' : 'RESULT INVALID (CPU): timing not counted');
process.exit(R.fails ? 1 : cpuOk ? 0 : 2);

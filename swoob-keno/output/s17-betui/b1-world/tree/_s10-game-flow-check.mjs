// S10 M1 · the round-flow gates ported from the preview to the REAL game's trace() bus:
//   _s8-play-picks-check.mjs  -> PLAY with the player's OWN picks: 10 shots fire on those picks, the picks stay on the card
//   V49 burst (HIT-RULES-D14 S8.29/.30) -> all 10 results received at the commit; start-to-start >= step (one-sided, from the
//       shot starts); order = received order; 10/10 shown; cell + hit flag of every shot byte-equal to the round record
//   V50 late result -> DEV-only receipt stall (?probeLate=4:2000, the preview's opts.lateIndex/lateMs, draw.js:394): shot 5 starts
//       within 16 ms of its receipt, later shots each >= step after the previous one, no interval < step, no catch-up
//   V51 drain -> the settle is never earlier than actual last landing + settle point + gap; autoplay's next commit is never
//       earlier than re-arm + --autoplay-gap-ms; the record never holds more than 10 entries
//   V52 channel separation -> round record, settlement and receipt byte-identical normal vs reduced motion vs a hidden tab
//       mid-round; the receipt re-verifies in node from the money modules (framework/fair.js, js/math.js, read-only)
// Must-fail controls (a control that passes = INSTRUMENT FAULT):
//   K1 --shot-step-ms forced to 100 ms (CSS) -> V49 start-to-start >= 340 FAILS
//   K2 the byte-equality instrument against a DIFFERENT seeded round -> V52 equality FAILS
//   K3 (M2, verotty m3) the game is given DIFFERENT clicks (tiles 2 6 10) than the instrument expects (the 7 picks) -> play-picks FAILS
//   F1 (M2, verotty m4) S8.29 floor rule 3: with --shot-step-ms forced to 100 ms the game still keeps >= 150 ms between visual shot
//      starts (--shot-floor-ms); must-fail: the M1 snapshot (no floor, same art + vendor via the /snap/ server) gives 100 -> FAILS.
//      M3: the VISIBLE start of a shot on the rig path is its muzzle flash: the rig queues the fire clip with its planned start S =
//      fire - lead and catches up clip time, so the flash shows at max(the planned fire time, the rig's actual clip start); those
//      gaps must stay >= 150 - one 60 Hz frame (the rig starts clips on its frame tick). The JS timer moment (scheduledAt + drift) is
//      printed as information: shot 1's timer runs ~26 ms late behind the commit work in turbo's 40 ms first-shot delay, inside the lead.
// M3 · TURBO (the player's TURBO tap after load; HIT-RULES-D14 §2.2, S8.29), desktop + phone 393:
//   V49-T start-to-start >= 150 (the turbo step, = the floor) · V51-T settle >= actual last landing + 220 / 180 + 120 ·
//   V50-T the late result, then 150 apart · V52-T the record + settlement byte-equal to the NORMAL round of the same seed (A10:
//   turbo is presentation only) and to reduced motion in turbo · F1-T with --shot-step-ms forced to 100 ms in html.turbo the visual
//   starts stay >= 150 (control: the M1 snapshot in turbo, 100 -> FAILS) · V33 turbo round budgets commit -> re-arm: a 10-hit round
//   (DEV forceDraw, picks 1-10 drawn 1-10) within [1800, 2900] ms, the 3-hit seed and a 0-hit seed >= 1800 ms (the round floor)
// Timing lines count only with CPU < 60 % before AND after (else RESULT INVALID, exit 2).
// Run from swoob-keno/:  node _s10-game-flow-check.mjs
import { pathToFileURL } from 'node:url';
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const FLOOR = 150, STEP = 340, GAP_AUTO = 450, SETTLE_HIT = 330, SETTLE_MISS = 300, SETTLE_GAP = 200;
const TURBO = Object.freeze({ STEP: 150, SETTLE_HIT: 220, SETTLE_MISS: 180, SETTLE_GAP: 120, ROUND_MIN: 1800, ROUND_MAX_10: 2900 });   // §2.2 turbo column + floor
const NO_PAY = '0d88e7126ec62fc313315929ae8bc777cf7e82d89dff7bd9c52549e7ddfeeb12';   // DEV seed, the 7 H.PICKS: 0 hits (seed-search)
const cpu0 = H.cpu();
const server = await H.ensureServer();
await H.ensureSnapServer();
const { browser, close } = await H.launch('flow');
const Mm = await import(pathToFileURL(H.HERE + '/js/math.js').href);
const { verifyReceipt } = await import(pathToFileURL(H.HERE + '/framework/fair.js').href);
const r1 = x => Math.round(x * 10) / 10;

async function round(vp, { rm = false, extra = '', css = null, seed = H.SEEDS.lastHit, hideMidRound = false, picks = H.PICKS, url = null, turbo = false } = {}) {
  const { page, pageErrors } = await H.openGame(browser, { url: url || H.gameUrl(seed, extra), vp, rm, css, turbo });
  let hidden = null;
  if (hideMidRound) {   // V52: a hidden tab mid-round (another tab to the front during the draw, then back)
    void (async () => { await page.waitForFunction(() => window.__rec.trace.filter(t => t.type === 'landing').length >= 3, { timeout: 20000 });
      const other = await browser.newPage(); await other.bringToFront(); await H.sleep(50); hidden = await page.evaluate(() => document.visibilityState);
      await H.sleep(700); await page.bringToFront(); await other.close(); })().catch(e => { hidden = 'error ' + e.message; });
  }
  const r = await H.pickAndPlay(page, picks, { timeout: 40000 });
  // the held result shows chests / spent boats; the picks stay in the round state, visible on the PLAY button ("PLAY 7 picks")
  // and re-drawn on the next tap: both are read (the label, then one tap on a free tile and the picked set without it)
  const cardAfter = await page.evaluate(() => document.getElementById('play').textContent.replace(/\s+/g, ' ').trim());
  const free = [...Array(40).keys()].find(i => !picks.includes(i));
  await page.click(`#board .cell[data-index="${free}"]`); await H.sleep(250);
  const redrawn = await page.evaluate(f => [...document.querySelectorAll('#board .cell.picked')].map(c => +c.dataset.index).filter(i => i !== f).sort((a, b) => a - b), free);
  await page.close();
  return { ...r, errors: r.errors.concat(pageErrors), hidden, cardAfter, redrawn };
}
function flow(r, S = { SETTLE_HIT, SETTLE_MISS, SETTLE_GAP }) {
  const T = r.trace, commit = H.byType(T, 'commit')[0], shots = H.byType(T, 'shot-start'), lands = H.byType(T, 'landing');
  const settled = JSON.parse(H.byType(T, 'round-settled')[0].record);
  const starts = shots.map(s => s.scheduledAt), fired = shots.map(s => s.scheduledAt + s.driftMs);
  const gaps = starts.slice(1).map((s, i) => r1(s - starts[i])), jsGaps = fired.slice(1).map((s, i) => r1(s - fired[i]));
  // the visible start per shot: rig path = max(planned fire time, the rig's actual fire-clip start); procedural path = the JS moment
  const rf = (r.rig || []).filter(x => x.kind === 'fire' && x.fireAt != null).sort((a, b) => a.fireAt - b.fireAt);
  const vis = rf.length === shots.length ? rf.map(x => Math.max(x.fireAt, x.now)) : fired;
  const firedGaps = vis.slice(1).map((s, i) => r1(s - vis[i]));
  const recKey = commit.record.map(e => `${e.k}:${e.n}:${e.hit}`).join(' ');
  const shotKey = shots.map(s => `${s.drawIndex}:${s.cellIndex}:${s.hit}`).join(' ');
  const landKey = lands.slice().sort((a, b) => a.drawIndex - b.drawIndex).map(l => `${l.drawIndex}:${l.cellIndex}:${l.hit}`).join(' ');
  const outKey = settled.drawn.map((n, k) => `${k}:${n}:${settled.picks.includes(n)}`).join(' ');
  const tLast = Math.max(...lands.map(l => l.landingAt)), lastLand = lands.find(l => l.landingAt === tLast);
  const settleAt = H.byType(T, 'settle')[0].at, settleMin = tLast + (lastLand.hit ? S.SETTLE_HIT : S.SETTLE_MISS) + S.SETTLE_GAP;
  const roundMs = H.byType(T, 'rearm')[0] ? H.byType(T, 'rearm')[0].at - commit.at : null;
  return { commit, shots, lands, settled, starts, fired, gaps, firedGaps, jsGaps, visFrom: rf.length === shots.length ? 'rig' : 'js', recKey, shotKey, landKey, outKey, settleAt, settleMin, tLast, roundMs,
    burst: new Set(commit.record.map(e => e.at)).size === 1, n: commit.record.length,
    key: JSON.stringify({ commit: commit.record.map(({ k, n, hit }) => ({ k, n, hit })), settled: H.byType(T, 'round-settled')[0].record }) };
}
async function receiptOk(settled) {
  const o = { ...settled, wager: BigInt(settled.wager), payout: BigInt(settled.payout), multBps: BigInt(settled.multBps) };
  const v = await verifyReceipt(o, { countHits: Mm.countHits, multiplierBps: Mm.multiplierBps, settlePayout: Mm.settlePayout });
  return !!(v && v.ok);
}

try {
  const keys = {}, normalRound = {};
  for (const [vname, vp] of [['desktop', H.VIEWS.desktop], ['phone393', H.VIEWS.phone393]]) {
    const a = await round(vp), f = flow(a);
    // play-picks (own picks, no CLEAR, no scripted picks)
    const want = JSON.stringify([...H.PICKS].sort((x, y) => x - y));
    const own = JSON.stringify(f.commit.picks) === want, kept = /PLAY ?7 picks/i.test(a.cardAfter) && JSON.stringify(a.redrawn) === want;
    R.verdict(own && kept && f.shots.length === 10 && f.lands.length === 10 && !a.errors.length, `play-picks ${vname}: PLAY draws with the player's own 7 picks, 10 shots fire, the picks stay on the card`,
      `commit picks ${f.commit.picks.join(' ')} · after the round: PLAY label "${a.cardAfter}", picked tiles on the next tap ${a.redrawn.join(' ')} · shots ${f.shots.length} · landings ${f.lands.length}${a.errors.length ? ' · errors ' + a.errors.join(' | ') : ''}`);
    { const k = await round(vp, { picks: [1, 5, 9] }), fk = flow(k);   // K3: real different clicks; the instrument still expects the 7 picks
      const ok = JSON.stringify(fk.commit.picks) === want && /PLAY ?7 picks/i.test(k.cardAfter);
      R.verdict(ok, `K3 ${vname} the game gets the clicks 2 6 10, the own-picks instrument expects ${H.PICKS.map(n => n + 1).join(' ')} (must FAIL)`, `commit picks ${fk.commit.picks.join(' ')} · PLAY label "${k.cardAfter}"`, true); }
    // V49 burst
    const v49 = f.burst && f.n === 10 && f.gaps.every(g => g >= STEP - 0.5) && f.recKey === f.shotKey && f.recKey === f.landKey && f.recKey === f.outKey;
    R.verdict(v49, `V49 ${vname} burst: all 10 received at the commit, start-to-start >= ${STEP}, received order, 10/10 shown, cell + hit flag = record`,
      `received at one instant ${f.burst} · record ${f.n} · start gaps ${JSON.stringify([...new Set(f.gaps)])} · fired gaps min ${Math.min(...f.firedGaps)} max ${Math.max(...f.firedGaps)} · record = shots ${f.recKey === f.shotKey} = landings ${f.recKey === f.landKey} = outcome ${f.recKey === f.outKey}`);
    // V51 settle anchor (actual last landing) + queue depth
    R.verdict(f.settleAt >= f.settleMin - 0.5 && f.n <= 10, `V51 ${vname} settle never before actual last landing + settle point + gap; queue depth <= 10`, `settle - (last landing + ${SETTLE_HIT}/${SETTLE_MISS} + ${SETTLE_GAP}) = ${r1(f.settleAt - f.settleMin)} ms · depth ${f.n}`);
    // V50 late result
    const l = await round(vp, { extra: '&probeLate=4:2000' }), g = flow(l), recv4 = g.commit.record[4].at;
    const s4 = g.starts[4] - recv4, fired4 = g.fired[4] - recv4, after = g.gaps.slice(4);
    R.verdict(s4 >= -0.5 && s4 <= 16 && fired4 <= 16 && g.gaps.every(x => x >= STEP - 0.5) && after.every(x => Math.abs(x - STEP) <= 16) && g.recKey === g.landKey,
      `V50 ${vname} result 5 received 2000 ms after the commit: shot 5 starts on receipt, then ${STEP} apart, no catch-up, no interval < step`,
      `shot 5 planned start - receipt ${r1(s4)} ms, fired - receipt ${r1(fired4)} ms · start gaps ${JSON.stringify(g.gaps)} · record = landings ${g.recKey === g.landKey}`);
    // V52 channel separation: normal vs RM vs hidden tab
    const m = await round(vp, { rm: true }), fm = flow(m), h = await round(vp, { hideMidRound: true }), fh = flow(h);
    const rOk = await receiptOk(f.settled);
    const hiddenRan = h.hidden === 'hidden';
    if (!hiddenRan) R.skip(`V52 ${vname} hidden-tab variant`, `the tab did not report hidden (${h.hidden}); its record is still compared`);
    R.verdict(f.key === fm.key && f.key === fh.key && rOk, `V52 ${vname} round record + settlement + receipt byte-identical normal / reduced motion / hidden tab mid-round; receipt verifies`,
      `normal = RM ${f.key === fm.key} · normal = hidden-tab ${f.key === fh.key} (visibility seen: ${h.hidden}) · receipt verifyReceipt ok ${rOk} · ${f.key.length} bytes`);
    keys[vname] = f.key; normalRound[vname] = f.roundMs;
    // K1 must-fail: step forced to 100 ms
    const k = await round(vp, { css: ':root{--shot-step-ms:100ms}' }), fk = flow(k);
    R.verdict(fk.gaps.every(x => x >= STEP - 0.5), `K1 ${vname} V49 with --shot-step-ms forced to 100 ms (must FAIL)`, `start gaps ${JSON.stringify([...new Set(fk.gaps)])}`, true);
    R.verdict(fk.gaps.every(x => x >= FLOOR - 0.5) && fk.firedGaps.every(x => x >= FLOOR - 16.7), `F1 ${vname} floor: --shot-step-ms forced to 100 ms, visual shot starts stay >= ${FLOOR} ms apart (S8.29 rule 3)`, `visible-start gaps (${fk.visFrom}) min ${Math.min(...fk.firedGaps)} · JS timer gaps min ${Math.min(...fk.jsGaps)} (info) · planned start gaps ${JSON.stringify([...new Set(fk.gaps)])} · fired gaps min ${Math.min(...fk.firedGaps)}`);
    { const m1 = await round(vp, { css: ':root{--shot-step-ms:100ms}', url: H.snapUrl('s10-m1-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`) }), fm1 = flow(m1);
      R.verdict(fm1.gaps.every(x => x >= FLOOR - 0.5), `F1 control ${vname}: the M1 snapshot (no floor) with --shot-step-ms 100 ms (must FAIL)`, `planned start gaps ${JSON.stringify([...new Set(fm1.gaps)])}`, true); }
  }
  // ---- TURBO ----
  const TS = { SETTLE_HIT: TURBO.SETTLE_HIT, SETTLE_MISS: TURBO.SETTLE_MISS, SETTLE_GAP: TURBO.SETTLE_GAP };
  for (const [vname, vp] of [['desktop', H.VIEWS.desktop], ['phone393', H.VIEWS.phone393]]) {
    const a = await round(vp, { turbo: true }), f = flow(a, TS);
    const v49 = f.burst && f.n === 10 && f.gaps.every(g => g >= TURBO.STEP - 0.5) && f.recKey === f.shotKey && f.recKey === f.landKey && f.recKey === f.outKey;
    R.verdict(v49 && !a.errors.length, `V49-T ${vname} TURBO burst: all 10 received at the commit, start-to-start >= ${TURBO.STEP}, received order, 10/10 shown, record = shots`,
      `start gaps ${JSON.stringify([...new Set(f.gaps)])} · fired gaps min ${Math.min(...f.firedGaps)} max ${Math.max(...f.firedGaps)} · record = shots = landings = outcome ${f.recKey === f.shotKey && f.recKey === f.landKey && f.recKey === f.outKey}`);
    R.verdict(f.settleAt >= f.settleMin - 0.5, `V51-T ${vname} TURBO settle never before actual last landing + ${TURBO.SETTLE_HIT}/${TURBO.SETTLE_MISS} + ${TURBO.SETTLE_GAP}`, `settle - bound ${r1(f.settleAt - f.settleMin)} ms`);
    const l = await round(vp, { turbo: true, extra: '&probeLate=4:2000' }), g = flow(l, TS), recv4 = g.commit.record[4].at;
    const s4 = g.starts[4] - recv4, fired4 = g.fired[4] - recv4, after = g.gaps.slice(4);
    R.verdict(s4 >= -0.5 && s4 <= 16 && fired4 <= 16 && g.gaps.every(x => x >= TURBO.STEP - 0.5) && after.every(x => Math.abs(x - TURBO.STEP) <= 16),
      `V50-T ${vname} TURBO result 5 received 2000 ms after the commit: shot 5 on receipt, then ${TURBO.STEP} apart, no catch-up`,
      `shot 5 planned start - receipt ${r1(s4)} ms, fired - receipt ${r1(fired4)} ms · start gaps ${JSON.stringify(g.gaps)}`);
    const m = await round(vp, { turbo: true, rm: true }), fm = flow(m, TS);
    R.verdict(f.key === keys[vname] && fm.key === keys[vname], `V52-T ${vname} TURBO round record + settlement byte-identical to the NORMAL round of the same seed and to TURBO reduced motion (A10: presentation only)`,
      `turbo = normal ${f.key === keys[vname]} · turbo RM = normal ${fm.key === keys[vname]} · ${f.key.length} bytes`);
    const k = await round(vp, { turbo: true, css: 'html.turbo{--shot-step-ms:100ms}' }), fk = flow(k, TS);
    R.verdict(fk.gaps.every(x => x >= FLOOR - 0.5) && fk.firedGaps.every(x => x >= FLOOR - 16.7), `F1-T ${vname} TURBO floor: --shot-step-ms forced to 100 ms in html.turbo, visual shot starts stay >= ${FLOOR} ms apart`,
      `planned start gaps ${JSON.stringify([...new Set(fk.gaps)])} · visible-start gaps (${fk.visFrom}) min ${Math.min(...fk.firedGaps)} · JS timer gaps min ${Math.min(...fk.jsGaps)} (info)`);
    { const m1 = await round(vp, { turbo: true, css: 'html.turbo{--shot-step-ms:100ms}', url: H.snapUrl('s10-m1-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`) }), fm1 = flow(m1, TS);
      R.verdict(fm1.gaps.every(x => x >= FLOOR - 0.5), `F1-T control ${vname}: the M1 snapshot (no floor) in TURBO with --shot-step-ms 100 ms (must FAIL)`, `planned start gaps ${JSON.stringify([...new Set(fm1.gaps)])}`, true); }
    // V33 turbo round budgets (commit -> re-arm)
    const TEN = [...Array(10).keys()];
    const t10 = await round(vp, { turbo: true, picks: TEN, url: H.gameUrl(H.SEEDS.lastHit, '&forceDraw=' + TEN.map(i => i + 1).join(',')) }), f10 = flow(t10, TS);
    const hits10 = f10.settled.hits, t0 = await round(vp, { turbo: true, seed: NO_PAY }), f0 = flow(t0, TS);
    R.verdict(hits10 === 10 && f10.roundMs >= TURBO.ROUND_MIN && f10.roundMs <= TURBO.ROUND_MAX_10 && f.roundMs >= TURBO.ROUND_MIN && f0.settled.hits === 0 && f0.roundMs >= TURBO.ROUND_MIN,
      `V33 ${vname} TURBO round budgets commit -> re-arm: 10-hit in [${TURBO.ROUND_MIN}, ${TURBO.ROUND_MAX_10}], 3-hit and 0-hit >= ${TURBO.ROUND_MIN} (the floor)`,
      `10-hit (${hits10} hits) ${r1(f10.roundMs)} ms · 3-hit ${r1(f.roundMs)} ms · 0-hit (${f0.settled.hits} hits) ${r1(f0.roundMs)} ms · normal 3-hit for reference ${r1(normalRound[vname])} ms`);
  }
  // K2 must-fail: the byte-equality instrument against a different seeded round
  { const o = await round(H.VIEWS.desktop, { seed: H.SEEDS.lastMiss }), fo = flow(o);
    R.verdict(fo.key === keys.desktop, 'K2 V52 byte-equality instrument against a DIFFERENT seeded round (lastMiss vs lastHit): must FAIL', `equal ${fo.key === keys.desktop}`, true); }
  // V51 autoplay: next commit >= re-arm + --autoplay-gap-ms (two rounds, then the player's STOP)
  { const { page, pageErrors } = await H.openGame(browser, { url: H.gameUrl(H.SEEDS.lastHit), vp: H.VIEWS.desktop });
    for (const n of H.PICKS) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(60); }
    await page.click('#auto'); await page.select('#autoRounds', '10'); await page.select('#autoLoss', '25'); await H.sleep(200);
    await page.click('#play');
    await page.waitForFunction(() => window.__rec.trace.filter(t => t.type === 'commit').length >= 2, { timeout: 30000 });
    await page.click('#play');   // STOP
    await page.waitForFunction(() => window.__rec.trace.filter(t => t.type === 'round-settled').length >= 2, { timeout: 30000 });
    const T = await page.evaluate(() => window.__rec.trace); await page.close();
    const rearm0 = H.byType(T, 'rearm')[0].at, commit1 = H.byType(T, 'commit')[1].at;
    R.verdict(commit1 >= rearm0 + GAP_AUTO - 0.5 && !pageErrors.length, `V51 autoplay: next commit >= re-arm + ${GAP_AUTO} ms`, `commit 2 - re-arm 1 = ${r1(commit1 - rearm0)} ms`); }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
await H.sleep(5000);
const cpu1 = H.cpu(), cpuOk = cpu0 < 60 && cpu1 < 60;
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · CPU before ${cpu0} % after ${cpu1} % -> timing ${cpuOk ? 'COUNTS' : 'DOES NOT COUNT (box busy)'}`);
console.log(R.notRun.length ? 'NOT RUN / NIET UITGEVOERD (never counted as PASS): ' + R.notRun.join(' · ') : 'NOT RUN / NIET UITGEVOERD: none');
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : cpuOk ? 'RESULT PASS (every line passes, every must-fail control fails)' : 'RESULT INVALID (CPU): timing not counted');
process.exit(R.fails ? 1 : cpuOk ? 0 : 2);

// S10 M1 + M2 · INT-C1-T (HIT-RULES-D14 S8.48 rev 4.3): the ceremony is anchored on the ACTUAL last landing, on the REAL game.
// Per run (seeded round, board 40, 10 shots, 7 picks; the last three shots hit; four picked-missed boats):
//   (1)  first lid effective start - actual last landing >= 593 ms (610 - one 60 Hz frame)
//   (1b) first lid effective start <= max(actual last landing + 610, end of the relevant effects R-E1..R-E4) + one frame (no double wait);
//        in the effect-past-the-gap case the lid starts at that effect's end (within one frame), not at effect end + 593
//   (2)  the ceremony (chest stagger) order equals the no-block control of the same view + mode
//   (3)  the round record (commit record + settled outcome incl. seeds, receipt fields) is byte-equal to that control
//   (i)  M2 (verotty m2): the lid start is ALSO taken from an independent stamp, the first frame whose computed style shows the
//        lid moving (normal: the lid strip leaves its closed frame, which the first 30 ms ladder slot still shows, so the stamp
//        minus 30 ms; reduced motion: the lid2 crossfade opacity > 0.01; old DOM: the chest-opening class mutation). The stamp must
//        agree with the animation's startTime within [-2 ms, one frame + 2 ms] and pass (1) on its own.
// Runs: desktop 1440x900 and phone 393x852, normal and reduced motion, a 150 ms and a separate 300 ms synchronous main-thread
// block just before the last landing, plus the no-block control; and one case where a relevant effect runs past the gap (the
// R-E1 wreck strip of every hit authored at 1000 ms by a gate-side shim, normal, both views). M3: the whole matrix runs again in
// TURBO (the player's TURBO tap after load): designed gap 420 ms (220 + 120 + 80, §2.2), bound 403.3; first ladder slot 20 ms; C1
// runs in both modes. Reduced motion lands on the NORMAL
// landing time since M2 (m7), so the block is timed from fire + flight in both modes.
// Instrument: the actual landings are the game's own landing-handler stamps (trace landing.landingAt); the effect end is
// measured by the gate itself (every Web Animation and CSS animation the page creates, with its end on the document timeline;
// impact surfaces with their removal times and rects). A relevant surface still attached when the capture ends = INVALID
// (M2, verotty m1: never an Infinity bound).
// Must-fail controls (a control that passes = INSTRUMENT FAULT = FAIL):
//   C1  the game with its DEV-only ?anchorProbe=scheduled (the anchor on the SCHEDULED landing), 150 ms block -> (1) FAILS
//   C2  the frozen REFERENCE-r15 standalone (scheduled anchor, verotty r15: 402 game-ms), 150 ms block -> (1) FAILS
//   C3  the pre-S10 game, PROCEDURAL cannon (output/pre-s10-inbouw as it is), no block -> (1b) FAILS (settle -> sinks -> stop -> lid)
//   C3s the pre-S10 game on the SPINE path (its code over the live art + vendor, /snap/ server), no block -> (1b) FAILS
// Timing counts only with CPU < 60 % (5-sample mean) before AND after; otherwise RESULT INVALID (exit 2), never PASS.
// Run from swoob-keno/:  node _s10-anchor-check.mjs        (starts serve.mjs on 5330 itself when nothing listens there)
import { pathToFileURL } from 'node:url';
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const FRAME = 1000 / 60;
// the designed gap and the first lid-ladder slot per mode, from the SPEC (never read back from the game): normal 330 + 200 + 80 = 610,
// slot 180 / 6 = 30; turbo (§2.2, S10 M3) 220 + 120 + 80 = 420, slot 120 / 6 = 20
const MODE = { normal: { GAP: 610, SLOT: 30 }, turbo: { GAP: 420, SLOT: 20 } };
let GAP = 610, MIN_SEP = GAP - FRAME, SLOT = 30;
const setMode = turbo => { ({ GAP, SLOT } = MODE[turbo ? 'turbo' : 'normal']); MIN_SEP = GAP - FRAME; };
const cpu0 = H.cpu();
const server = await H.ensureServer();
await H.ensureSnapServer();
const { browser, close } = await H.launch('anchor');
const r1 = x => Math.round(x * 10) / 10;

// the block: on shot 10's start, a synchronous busy loop from 20 ms before its expected landing (fire + flight, both modes)
const BLOCK = { fn: ms => { if (!ms) return; addEventListener('swoob:presentation-trace', e => { const d = e.detail; if (d.type !== 'shot-start' || d.drawIndex !== 9) return;
  const cs = getComputedStyle(document.documentElement);
  const expected = d.scheduledAt + parseFloat(cs.getPropertyValue('--shell-start-ms')) + parseFloat(cs.getPropertyValue('--shell-flight-ms'));
  setTimeout(() => { const t = performance.now(); while (performance.now() - t < ms) { /* main-thread block */ } }, Math.max(0, expected - 20 - performance.now())); }); } };
// the effect-past-the-gap shim: every hit's wreck strip (R-E1) authored at 1000 ms instead of 150 ms
const LONG_WRECK = { fn: () => { const o = Element.prototype.animate; Element.prototype.animate = function (kf, opt) {
  if (this.matches && this.matches('.cell.hit .wreck .strip') && opt && typeof opt === 'object') opt = { ...opt, duration: 1000 };
  return o.call(this, kf, opt); }; } };

function measure(r, { legacy = false } = {}) {
  const lands = H.byType(r.trace, 'landing');
  const stamp = l => (legacy ? l.at : l.landingAt);
  if (lands.length !== 10 || lands.some(l => !Number.isFinite(stamp(l)))) return { invalid: `landings ${lands.length}, stamps ${lands.map(stamp).join(',')}` };
  const tLast = Math.max(...lands.map(stamp));
  const hits = r.hits;
  const lidTr = H.byType(r.trace, 'lid'), rm = lidTr.length > 0 && lidTr.every(l => l.reduced);
  // the lid's effective start per chest: new DOM = the Web Animation on the lid strip (normal) / lid2 (RM); old DOM = gfx-chest-open
  let starts = [];
  if (!legacy) starts = r.waapi.filter(w => w.lid && w.start != null && (rm ? /lid2/.test(w.cls) : /strip/.test(w.cls))).map(w => ({ cell: w.cell, start: w.start }));
  else starts = r.anims.filter(a => a.name === 'gfx-chest-open' && Number.isFinite(a.startTime)).map(a => ({ cell: a.cell, start: a.startTime }));
  const byCell = {}; starts.forEach(s => { if (byCell[s.cell] == null || s.start < byCell[s.cell]) byCell[s.cell] = s.start; });
  const order = Object.keys(byCell).map(Number).sort((a, b) => byCell[a] - byCell[b]);
  if (!order.length) return { invalid: 'no lid start found' };
  const first = byCell[order[0]];
  // the independent stamp for the same (first) chest
  const vis = legacy ? (r.mut.filter(m => m.cell === order[0]).map(m => m.at)[0] ?? null) : r.lidVisible[order[0]];
  if (vis == null) return { invalid: 'no independent lid stamp (visible poll / class mutation) for the first chest ' + order[0] };
  const visStart = legacy ? vis : vis - (rm ? 0 : SLOT);
  // the gate's own relevant-effects end (R-E1 / R-E3: finite, non-loop animations on chest tiles that started before the first lid;
  // R-E2 impacts lent to a chest tile; R-E4 splashes whose surface overlaps a chest tile), each with its end on the performance.now() clock
  const chestRects = hits.map(n => r.cellRects[n]);
  const e1 = legacy
    ? r.anims.filter(a => hits.includes(a.cell) && a.finite && !/gfx-chest-open|gfx-chest-coins|gfx-raft-glow|gfx-ceremony-clock/.test(a.name) && a.startTime != null && a.startTime < first).map(a => ({ what: 'R-E1 ' + a.name + '@' + a.cell, end: a.end }))
    : r.waapi.filter(w => hits.includes(w.cell) && w.finite && !w.loop && !w.ceremony && w.start != null && w.start < first).map(w => ({ what: 'R-E1/3 ' + w.cls + '@' + w.cell, end: w.end }));
  const e2 = r.impacts.filter(i => hits.includes(i.cell) && i.added < first).map(i => ({ what: 'R-E2 impact@' + i.cell, end: i.removed }));
  const splashes = r.impacts.filter(i => !hits.includes(i.cell) && i.added < first);
  const e4 = splashes.filter(i => chestRects.some(c => H.overlap(i.rect, c))).map(i => ({ what: 'R-E4 splash@' + i.cell, end: i.removed }));
  const open = [...e2, ...e4].filter(e => e.end == null);
  if (open.length) return { invalid: 'relevant surface(s) still attached at the end of the capture: ' + open.map(e => e.what).join(', ') };
  const effects = [...e1, ...e2, ...e4], worst = effects.reduce((m, e) => (e.end > m.end ? e : m), { what: '-', end: -Infinity });
  const bound = Math.max(tLast + GAP, worst.end);
  const shotAt = Object.fromEntries(H.byType(r.trace, 'shot-start').map(s => [s.drawIndex, s.scheduledAt]));
  const lateness = lands.map(l => (legacy ? null : r1(l.landingAt - l.scheduledLanding)));
  const record = JSON.stringify({ commit: (H.byType(r.trace, 'commit')[0] || {}).record?.map(({ k, n, hit }) => ({ k, n, hit })), settled: (H.byType(r.trace, 'round-settled')[0] || {}).record });
  const ov = i => Math.max(0, ...chestRects.map(c => { const w = Math.min(i.rect[2], c[2]) - Math.max(i.rect[0], c[0]), h = Math.min(i.rect[3], c[3]) - Math.max(i.rect[1], c[1]); return w > 0 && h > 0 ? w * h : 0; }));
  return { tLast, first, vis, visStart, visDelta: visStart - first, rm, sep: first - tLast, visSep: visStart - tLast, bound, over: first - bound, order, worst, effects: effects.length, e4: e4.length, splashN: splashes.length,
    splashOverlapPx: Math.max(0, ...splashes.map(ov)), shotAt,
    lateness, lastLate: legacy ? null : lateness[lands.indexOf(lands.find(l => stamp(l) === tLast))], record, errors: r.errors, gameEffectsEnd: (H.byType(r.trace, 'lid-anchor')[0] || {}).effectsEnd, gameWaited: (H.byType(r.trace, 'lid-anchor')[0] || {}).waited };
}
const stampOk = m => m.visDelta >= -2 && m.visDelta <= FRAME + 2 && m.visSep >= MIN_SEP - 2;
const line = (m, extra = '') => m.invalid ? 'INVALID ' + m.invalid : `last landing late ${m.lastLate ?? 'n/a'} ms · last landing -> first lid ${r1(m.sep)} ms (>= ${r1(MIN_SEP)}) · first lid - max(landing + ${GAP}, effects end) ${r1(m.over)} ms (<= ${r1(FRAME)}) · independent stamp: ${m.rm ? 'lid2 visible' : m.legacy ? 'class mutation' : 'lid strip moves - ${SLOT} ms'} ${r1(m.visSep)} ms after the landing (vs startTime ${m.visDelta >= 0 ? '+' : ''}${r1(m.visDelta)} ms) · effects end ${Number.isFinite(m.worst.end) ? r1(m.worst.end - m.tLast) : '-'} ms after the landing (${m.worst.what}, ${m.effects} relevant, R-E4 ${m.e4} of ${m.splashN} splashes, max splash-on-chest-tile overlap ${Math.round(m.splashOverlapPx)} CSS px²)` +
  ` · order ${m.order.join('/')}${extra}${m.errors.length ? ' · page errors ' + m.errors.join(' | ') : ''}`;

async function gameRun(vp, rm, block, { url = H.gameUrl(H.SEEDS.lastHit), shim = null, legacy = false, turbo = false } = {}) {
  const { page, pageErrors } = await H.openGame(browser, { url, vp, rm, turbo, onNewDoc: { fn: BLOCK.fn, arg: block } });
  if (shim) { await page.evaluate(shim.fn); }
  const hz = await H.rafHz(page);
  const r = await H.pickAndPlay(page, H.PICKS, { timeout: 40000 });
  r.errors = r.errors.concat(pageErrors);
  await page.close();
  const m = measure(r, { legacy }); m.legacy = legacy;
  return { m, hz };
}
async function refRun(vp, block) {   // C2: the frozen REFERENCE-r15 standalone, its own event hook (read-only file, opened in a browser)
  const page = await browser.newPage(); await page.setViewport(vp);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  // the block is timed from the shot's PLANNED start (landing = start + 320), so a late 'shot' event cannot push it past the landing
  await page.evaluateOnNewDocument(ms => { window.__ev = []; window.__s8Event = (k, d) => { window.__ev.push({ k, n: d && d.n, kk: d && d.k, at: d && d.at, landing: d && d.landing });
    if (ms && k === 'shot' && d.k === 9) setTimeout(() => { const t = performance.now(); while (performance.now() - t < ms) { /* block */ } }, Math.max(0, d.start + 320 - 20 - performance.now())); }; }, block);
  await page.goto(pathToFileURL(H.HERE + '/output/REFERENCE-r15/keno-s8-motions.html').href, { waitUntil: 'load' }); await H.sleep(1500);
  const res = await page.evaluate(async () => { [14, 20, 27, 33, 38].forEach(n => window.__s8.placeBoat(n)); await new Promise(r => setTimeout(r, 600)); await window.S8draw.run();
    const lands = window.__ev.filter(e => e.k === 'land'), tLast = Math.max(...lands.map(e => e.at));
    const starts = [...document.querySelectorAll('.lid .strip')].flatMap(s => s.getAnimations().map(a => a.startTime + a.effect.getTiming().delay)).filter(Number.isFinite).sort((a, b) => a - b);
    return { tLast, first: starts[0], late: lands.map(e => +(e.at - e.landing).toFixed(1)), n: starts.length }; });
  await page.close();
  return res;
}

const base = {};
try {
  for (const turbo of [false, true]) {
  setMode(turbo);
  const tt = turbo ? ' TURBO' : '';
  for (const [vname, vp] of [['desktop', H.VIEWS.desktop], ['phone393', H.VIEWS.phone393]]) {
    for (const rm of [false, true]) {
      const mode = rm ? 'RM' : 'normal', key = vname + tt + ' ' + mode;
      const c = await gameRun(vp, rm, 0, { turbo }); base[key] = c.m;
      if (c.m.invalid) { R.fault(`INT-C1-T ${key} control`, c.m.invalid); continue; }
      R.verdict(c.m.sep >= MIN_SEP && c.m.over <= FRAME && stampOk(c.m) && !c.m.errors.length, `INT-C1-T ${key} no block (control run)`, line(c.m, ` · ${Math.round(c.hz)} Hz`));
      for (const block of [150, 300]) {
        const b = await gameRun(vp, rm, block, { turbo });
        if (b.m.invalid) { R.fault(`INT-C1-T ${key} ${block} ms`, b.m.invalid); continue; }
        const orderOk = JSON.stringify(b.m.order) === JSON.stringify(c.m.order), recOk = b.m.record === c.m.record;
        const late = b.m.lastLate != null && b.m.lastLate >= block * 0.8;
        if (!late) R.fault(`INT-C1-T ${key} ${block} ms`, `the injected block did not make the last landing late (measured ${b.m.lastLate} ms)`);
        R.verdict(b.m.sep >= MIN_SEP && b.m.over <= FRAME && stampOk(b.m) && orderOk && recOk && late && !b.m.errors.length, `INT-C1-T ${key} ${block} ms block before the last landing`,
          line(b.m, ` · order = control ${orderOk} · round record byte-equal to control ${recOk}`));
      }
    }
    const e = await gameRun(vp, false, 0, { shim: LONG_WRECK, turbo });
    if (e.m.invalid) R.fault(`INT-C1-T ${vname}${tt} effect past the gap`, e.m.invalid);
    else {
      const past = e.m.worst.end > e.m.tLast + GAP, atEnd = e.m.first >= e.m.worst.end - 1 && e.m.first - e.m.worst.end <= FRAME, noSum = e.m.first < e.m.worst.end + MIN_SEP;
      if (!past) R.fault(`INT-C1-T ${vname}${tt} effect past the gap`, `the injected effect ended ${r1(e.m.worst.end - e.m.tLast)} ms after the landing, not past the ${GAP} ms gap`);
      R.verdict(past && atEnd && noSum && e.m.sep >= MIN_SEP && e.m.over <= FRAME && stampOk(e.m) && JSON.stringify(e.m.order) === JSON.stringify(base[vname + tt + ' normal'].order) && !e.m.errors.length,
        `INT-C1-T ${vname}${tt} normal, a relevant effect runs past the gap (R-E1 wreck strip 1000 ms): the lid starts at that effect's end`, line(e.m, ` · lid - effect end ${r1(e.m.first - e.m.worst.end)} ms (0 .. ${r1(FRAME)}; a sum would be >= ${r1(MIN_SEP)}) · game's own trace: effects end +${r1(e.m.gameEffectsEnd - e.m.tLast)} ms, waited ${(e.m.gameWaited || []).length}`));
    }
  }
  }
  // must-fail controls (C1 in both modes; C2 / C3 / C3s have no turbo)
  setMode(true);
  { const k = await gameRun(H.VIEWS.desktop, false, 150, { turbo: true, url: H.gameUrl(H.SEEDS.lastHit, '&anchorProbe=scheduled') });
    if (k.m.invalid) R.fault('C1 turbo', k.m.invalid);
    else R.verdict(k.m.sep >= MIN_SEP, 'C1 INT-C1-T desktop TURBO normal 150 ms block with the anchor on the SCHEDULED landing (game DEV ?anchorProbe=scheduled): (1) must FAIL', line(k.m), true); }
  setMode(false);
  { const k = await gameRun(H.VIEWS.desktop, false, 150, { url: H.gameUrl(H.SEEDS.lastHit, '&anchorProbe=scheduled') });
    if (k.m.invalid) R.fault('C1', k.m.invalid);
    else R.verdict(k.m.sep >= MIN_SEP, 'C1 INT-C1-T desktop normal 150 ms block with the anchor on the SCHEDULED landing (game DEV ?anchorProbe=scheduled): (1) must FAIL', line(k.m), true); }
  { const f = await refRun(H.VIEWS.desktop, 150), sep = f.first - f.tLast;
    if (!Number.isFinite(sep) || !f.n) R.fault('C2', 'REFERENCE-r15 capture invalid ' + JSON.stringify(f));
    else if (!(f.late[f.late.length - 1] >= 150 * 0.8)) R.fault('C2', `the injected block did not make the last landing late (lateness ${JSON.stringify(f.late)}): the control did not run`);
    else R.verdict(sep >= MIN_SEP, 'C2 INT-C1-T REFERENCE-r15 standalone (scheduled anchor), desktop, 150 ms block: (1) must FAIL', `landing lateness ${JSON.stringify(f.late)} · last landing -> first lid (strip startTime + delay) ${r1(sep)} ms (verotty r15: 402 game-ms)`, true); }
  const forced = H.DRAWS.lastHit.map(n => n + 1).join(',');
  for (const [tag, url, what] of [['C3', `${H.BASE}/output/pre-s10-inbouw/index.html?forceDraw=${forced}`, 'PROCEDURAL cannon (its vendor/ is not in the snapshot)'],
    ['C3s', H.snapUrl('pre-s10-inbouw', `?forceDraw=${forced}`), 'SPINE path (its code over the live art + vendor)']]) {
    const p = await gameRun(H.VIEWS.desktop, false, 0, { url, legacy: true });
    if (p.m.invalid) { R.fault(tag, p.m.invalid); continue; }
    R.verdict(p.m.over <= FRAME, `${tag} INT-C1-T pre-S10 game, ${what}, desktop normal, no block: (1b) no double wait must FAIL`, line(p.m), true);
  }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
await H.sleep(5000);
const cpu1 = H.cpu(), cpuOk = cpu0 < 60 && cpu1 < 60;
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · CPU before ${cpu0} % after ${cpu1} % -> timing ${cpuOk ? 'COUNTS' : 'DOES NOT COUNT (box busy)'} · frame bound ${r1(FRAME)} ms (one 60 Hz frame)`);
console.log(R.notRun.length ? 'NOT RUN / NIET UITGEVOERD (never counted as PASS): ' + R.notRun.join(' · ') : 'NOT RUN / NIET UITGEVOERD: none');
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : cpuOk ? 'RESULT PASS (every line passes, every must-fail control fails)' : 'RESULT INVALID (CPU): timing not counted');
process.exit(R.fails ? 1 : cpuOk ? 0 : 2);

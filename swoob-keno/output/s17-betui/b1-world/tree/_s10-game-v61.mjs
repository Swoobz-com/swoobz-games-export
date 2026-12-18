// S10 M1 · V61 (WCAG 2.2 SC 2.3.1 / 2.3.2 flash count, HIT-RULES-D14 V61 + V61-INSTR) on the REAL game, reduced motion on.
// Game-side runner of the preview's reference instrument: it IMPORTS _wcag-flash.mjs (the counter, PNG decoder, area field,
// synthetic controls) and _s10-vclock.mjs (the virtual clock VCLOCK and DT) unchanged; only the round driver is new, because the
// preview's roundCapture() is bound to the preview's globals. One full round per capture: the virtual clock is installed before
// any game script, the player's picks are tapped, PLAY is pressed, and the page is stepped at 1000/60 ms with one whole-viewport
// screenshot per step, every device pixel, frame 0 = the frame before the commit, until the re-arm trace + 200 ms.
// FAIL at >= 7 general or >= 7 red transitions at any pixel in any half-open [t, t + 1000) window (strict per pixel; the area
// is information only). Runs: desktop 1440x900 and phone 393x852 (seeded round: 3 hits incl. the last shot, 4 picked-unhit,
// 7 drawn); desktop with a 150 ms and a 300 ms VIRTUAL main-thread stall just before the last landing (INT-C1-T's "and V61
// passes": virtual time jumps, no timer runs during it, every overdue timer then runs late, as after a real block).
// Instrument (V61-INSTR, Tim 2026-09-26): a crash, invalid capture data or a must-fail control that does not fire = INSTRUMENT
// FAULT = FAIL; a skipped measurement is NOT RUN, never PASS. Must-fail controls through the SAME page pipeline: (a) an opaque
// white square pulsed 4 times in 1 s over tile 21 -> general count FAILS; (b) isoluminant saturated red <-> grey 128 -> red count
// FAILS. Plus the counter's own synthetic controls (_wcag-flash.mjs controls()).
// Also printed (INFO): the V60 motion-effect counts under reduced motion (the verdict is _s10-game-rm-check.mjs since M2).
// M3 · TURBO: the RM round again at turbo cadence (the player's TURBO tap), strict.
// M3 · INT-C3-T (HIT-RULES-D14 INT-C3; the softer muzzle, art/s10-muzzle/new3 wired into art/r3/rig/v2): the FINAL frames in NORMAL
// motion, desktop + phone 393, at normal and at turbo cadence, and with an OS switch into reduced motion mid-draw (+100 ms into
// shot 5). Each capture reports the two success criteria SEPARATELY:
//   SC 2.3.2 (AAA, "three flashes"): count only -> FAIL at >= 7 transitions at any pixel in any [t, t + 1000) window;
//   SC 2.3.1 (A, "three flashes or below threshold"): FAILS only when the count fails AND the concurrently failing area in one window
//            reaches 25 % of the 10-degree field (_wcag-flash.mjs areaEscape, general and red); the verdict line is SC 2.3.1.
//   SC 2.3.2 is reported (PASS / FAIL with its numbers) and is not the gate bound for normal motion (INT-C3-T: report both).
//   Reference: the same rounds on the M2b build (the old muzzle, /snap/ server), information only.
// Area controls through the same pipeline: (a) the tile pulse must FAIL 2.3.2 but PASS 2.3.1 (small area); (c) a FULL-VIEWPORT white
// pulse 4 times in 1 s must FAIL 2.3.1 (area > 25 %).
// Frames are never written (streamed into the counter); nothing lands in OneDrive. Timing-independent (virtual clock): no CPU gate.
// Run from swoob-keno/:  node _s10-game-v61.mjs
import { VCLOCK, DT } from './_s10-vclock.mjs';
import { FlashCounter, decodePNG, fieldFor, areaEscape, controls as wcagControls } from './_wcag-flash.mjs';
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const server = await H.ensureServer();
const NO_SNAP = !!process.env.NO_SNAP;   // S17 r2: skip the M2b reference rounds (information only) and their second port
if (!NO_SNAP) await H.ensureSnapServer();
const { browser, close } = await H.launch('v61');
const r1 = x => Math.round(x * 10) / 10;

async function capture({ vp, inject = null, stallMs = 0, seed = H.SEEDS.lastHit, picks = H.PICKS, rm = true, turbo = false, flip = null, url = null }) {
  const page = await browser.newPage(); await page.setViewport(vp);
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) { /* no storage */ } });
  await page.evaluateOnNewDocument(VCLOCK);
  await page.evaluateOnNewDocument(H.RECORDER);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: rm ? 'reduce' : 'no-preference' }]);
  const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await page.goto(url || H.gameUrl(seed), { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural|procedural-fallback)$/.test(document.documentElement.dataset.rig || ''), { timeout: 20000 });
  if (turbo) { await page.evaluate(() => document.getElementById('turbo').click()); await page.waitForFunction(() => document.documentElement.classList.contains('turbo'), { timeout: 5000 }); }
  for (const n of picks) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(60); }
  await H.sleep(900);
  const vt0 = await page.evaluate(inj => {
    const vt = window.__V.go();
    if (inj) {   // the spec's in-page must-fail controls: 4 square pulses inside one second (250 ms period, from +400 ms), tile 21
      const c = document.querySelector('#board .cell[data-index="20"]'), r = c.getBoundingClientRect(), e = document.createElement('div');
      e.style.cssText = `position:fixed;left:${r.left + 0.2 * r.width}px;top:${r.top + 0.2 * r.height}px;width:${0.6 * r.width}px;height:${0.6 * r.height}px;z-index:99999;pointer-events:none`;
      if (inj === 'white-full') e.style.cssText = 'position:fixed;inset:0;z-index:99999;pointer-events:none';   // (c) the whole viewport
      document.body.appendChild(e);
      const W = inj === 'white' || inj === 'white-full', A = W ? { opacity: 0 } : { backgroundColor: 'rgb(128, 128, 128)' }, B = W ? { opacity: 1 } : { backgroundColor: 'rgb(255, 0, 0)' };
      if (inj === 'white' || inj === 'white-full') { e.style.background = '#fff'; e.style.opacity = '0'; } else e.style.background = 'rgb(128, 128, 128)';
      e.animate([{ ...A, offset: 0 }, { ...A, offset: 0.5 }, { ...B, offset: 0.5 }, { ...B, offset: 1 }], { duration: 250, iterations: 4, delay: 400 });
    }
    return vt; }, inject);
  let counter = null, W = 0, H0 = 0, frames = 0, rearmAt = null, t = 0, stalled = !stallMs, stallAt = null, flipped = !flip, flipAt = null;
  const shot = async tt => { const png = decodePNG(Buffer.from(await page.screenshot({ optimizeForSpeed: true, captureBeyondViewport: false })));
    if (!counter) { W = png.w; H0 = png.h; const idx = new Int32Array(W * H0); for (let i = 0; i < idx.length; i++) idx[i] = i; counter = new FlashCounter(idx, { K: 16, KR: 16 }); }
    counter.push(png.data, png.ch, tt); frames++; };
  await shot(-DT);                                                      // the before-effect frame
  await page.evaluate(() => { document.getElementById('play').click(); });
  for (let f = 0; f < 900; f++) {
    if (!stalled) {   // a virtual main-thread block from 20 ms before the last landing (reduced motion lands on the fire frame)
      const due = await page.evaluate(() => { const s = window.__rec.trace.find(x => x.type === 'shot-start' && x.drawIndex === 9); return s ? s.scheduledAt : null; });
      if (due != null) { const vnow = await page.evaluate(() => window.__V.vt);
        if (vnow + DT >= due - 20) { if (due - 20 > vnow) await page.evaluate(dt => window.__V.step(dt), due - 20 - vnow);
          stallAt = await page.evaluate(ms => { window.__V.vt += ms; return window.__V.vt; }, stallMs) - vt0; stalled = true; } }
    }
    if (!flipped) {   // INT-C3-T: the OS switch into reduced motion at +flip.ms into shot flip.shot (the change event runs on the real loop)
      const due = await page.evaluate(k => { const s = window.__rec.trace.find(x => x.type === 'shot-start' && x.drawIndex === k); return s ? s.scheduledAt : null; }, flip.shot);
      if (due != null) { const vnow = await page.evaluate(() => window.__V.vt);
        if (vnow + DT >= due + flip.ms) { if (due + flip.ms > vnow) await page.evaluate(dt => window.__V.step(dt), due + flip.ms - vnow);
          await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await H.sleep(100);
          if (await page.evaluate(() => document.documentElement.dataset.rm) !== '1') await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));   // lost CDP event: the game's own self-heal
          flipAt = await page.evaluate(() => window.__V.vt) - vt0; flipped = true; } }
    }
    const vt = await page.evaluate(dt => window.__V.step(dt), DT); t = +(vt - vt0).toFixed(3);
    await shot(t);
    if (rearmAt == null) { const ra = await page.evaluate(() => { const e = window.__rec.trace.find(x => x.type === 'rearm'); return e ? e.at : null; }); if (ra != null) rearmAt = ra - vt0; }
    if (rearmAt != null && t >= rearmAt + 200) break;
  }
  counter.finish();
  const info = await page.evaluate(() => ({ look: document.documentElement.dataset.look || 'off', trace: window.__rec.trace, impacts: window.__rec.impacts.length, anims: window.__rec.anims.map(a => a.name), verrs: window.__V.errs.slice(0, 5),
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, rigStarts: (window.__swoobRig && window.__swoobRig.dev ? window.__swoobRig.dev.starts.map(s => s.clip) : []) }));
  await page.close();
  const T = info.trace, lands = H.byType(T, 'landing'), shots = H.byType(T, 'shot-start'), lids = H.byType(T, 'lid');
  const tLast = lands.length ? Math.max(...lands.map(l => l.landingAt)) : NaN, lid0 = lids.length ? Math.min(...lids.map(l => l.at)) : NaN;
  const clock = { shots: shots.length, lands: lands.length, lids: lids.length, rearmAt, errs: info.verrs.concat(errs), reducedAtEnd: info.reduced, sep: lid0 - tLast,
    lastLate: lands.length ? r1(tLast - (shots.find(s => s.drawIndex === lands.find(l => l.landingAt === tLast).drawIndex) || {}).scheduledAt) : NaN, stallAt, flipAt, expectRM: rm || !!flip };
  clock.look = info.look; if (H.LOOK && info.look !== H.LOOK) clock.errs.push(`look ${info.look} loaded, ${H.LOOK} expected`);
  clock.ok = clock.shots === 10 && clock.lands === 10 && rearmAt != null && !clock.errs.length;
  const v60 = { rigClips: info.rigStarts.reduce((m, c) => (m[c] = (m[c] || 0) + 1, m), {}), impactSurfaces: info.impacts,
    animations: info.anims.reduce((m, c) => (m[c] = (m[c] || 0) + 1, m), {}) };
  console.log(`[capture] ${vp.width}x${vp.height} look=${info.look} rm=${rm} turbo=${turbo} inject=${inject || '-'} frames=${frames}`);
  return { counter, W, H: H0, dpr: W / vp.width, frames, roundMs: t, clock, v60, vp };
}
function judge(C, name) {
  const why = [];
  if (!C || !C.counter || !C.frames) why.push('missing capture');
  else { const s0 = C.counter.stats(), T = C.counter.times;
    if (s0.px <= 0 || T.length < 60) why.push(`empty series (${s0.px} px, ${T.length} frames)`);
    if (s0.nanSamples) why.push(`${s0.nanSamples} NaN samples`);
    if (s0.badTimes) why.push(`${s0.badTimes} NaN / non-monotonic timestamps`);
    const off = T.slice(2).map((t, i) => t - T[i + 1]).filter(d => Math.abs(d - DT) > 0.01 && !((C.clock.stallAt != null || C.clock.flipAt != null) && d > DT)).length;   // the one stall jump / the step to the flip moment is allowed
    if (off) why.push(`${off} frame steps off the 1000/60 ms grid`);
    if (!C.clock.ok) why.push('incomplete round ' + JSON.stringify(C.clock));
    if (C.clock.reducedAtEnd !== C.clock.expectRM) why.push(`reduced motion ${C.clock.reducedAtEnd ? '' : 'not '}active at the end (expected ${C.clock.expectRM})`); }
  if (why.length) { R.fault('capture ' + name, why.join('; ')); return { valid: false, s: {} }; }
  const s = C.counter.stats(), k = C.dpr, at = i => (i >= 0 ? `(${Math.round((i % C.W) / k)}, ${Math.round(Math.floor(i / C.W) / k)}) CSS` : '-');
  let area = '';
  if (!s.pass) { const f = fieldFor(C.vp.width, C.vp.height, k), g = areaEscape(C.counter.failIv, C.counter.idx, C.W, C.H, f.dev), rr = areaEscape(C.counter.rFailIv, C.counter.idx, C.W, C.H, f.dev);
    area = ` · AREA (information, the verdict stays FAIL): ${f.which} field ${f.css.join(' x ')} CSS, worst same-window share ${(100 * g.worst).toFixed(2)} % general, ${(100 * rr.worst).toFixed(2)} % red (WCAG bound 25 %)`; }
  const line = `max general transitions per 1 s window ${s.maxTrans} (flashes ${s.maxFlashes})${s.capped ? ' [ring capped]' : ''} at ${at(s.argPx)} · red ${s.maxRedTrans} (flashes ${s.maxRedFlashes}) at ${at(s.argRedPx)} · px >= 7: ${s.pxFail} general, ${s.pxRedFail} red · px with >= 1 general transition ${s.pxWithGeneral} of ${s.px} · frames ${C.frames} over ${C.roundMs} ms · clock OK (10 shots, 10 landings, ${C.clock.lids} lids, re-arm ${r1(C.clock.rearmAt)} ms${C.clock.stallAt != null ? `, virtual stall at ${r1(C.clock.stallAt)} ms, last landing late ${C.clock.lastLate} ms` : ''}) · INT-C1 last landing -> first lid ${r1(C.clock.sep)} ms${area}`;
  // both success criteria, SEPARATELY (INT-C3-T): 2.3.2 = the count alone; 2.3.1 = the count, excused when the failing area stays < 25 %
  const f = fieldFor(C.vp.width, C.vp.height, k), g = areaEscape(C.counter.failIv, C.counter.idx, C.W, C.H, f.dev), rr = areaEscape(C.counter.rFailIv, C.counter.idx, C.W, C.H, f.dev);
  const genFail = s.maxTrans >= 7, redFail = s.maxRedTrans >= 7;
  const sc232 = !genFail && !redFail, sc231 = (!genFail || g.worst < 0.25) && (!redFail || rr.worst < 0.25);
  const areaTxt = `${f.which} field ${f.css.join(' x ')} CSS, worst same-window failing share ${(100 * g.worst).toFixed(2)} % general / ${(100 * rr.worst).toFixed(2)} % red (bound 25 %)`;
  return { valid: true, s, ok: s.pass, line, sc232, sc231, areaTxt, flashes: `max ${s.maxTrans} general transitions (${s.maxFlashes} flashes) at ${at(s.argPx)} / ${s.maxRedTrans} red (${s.maxRedFlashes} flashes) at ${at(s.argRedPx)} per 1 s window at one pixel · px >= 7: ${s.pxFail} general, ${s.pxRedFail} red` };
}

try {
  const ONLY = process.env.ONLY || '';   // ONLY=intc3 runs the INT-C3-T part alone (a partial re-check, never the full verdict)
  // the counter's own synthetic controls (instrument self-test)
  const cs = ONLY && ONLY !== 'turbo' ? [] : wcagControls(); if ((!ONLY || ONLY === 'turbo') && !cs.length) R.fault('synthetic controls', 'none ran');
  for (const c of cs) { if (!Number.isFinite(c.n)) R.fault('synthetic control ' + c.name, 'NaN count');
    R.verdict(c.got === 'PASS', `WCAG control ${c.name}`, `(${c.kind}) max ${c.kind} transitions per window ${c.n}; expected ${c.expect}`, c.expect === 'FAIL');
    if (c.expect === 'PASS' && c.got !== 'PASS') R.fault('synthetic control ' + c.name, 'an expected-PASS control failed'); }
  for (const [vname, vp] of (ONLY ? [] : [['desktop', H.VIEWS.desktop], ['phone393', H.VIEWS.phone393]])) {
    const C = await capture({ vp }), F = judge(C, 'V61 ' + vname);
    if (F.valid) R.verdict(F.ok, `V61 game ${vname} WCAG 2.2 flash count (SC 2.3.1 + 2.3.2), full RM round, 60 fps virtual clock, whole viewport, per pixel, [t, t + 1000 ms), FAIL at >= 7`, F.line);
    if (C) R.info(`V60 counts under reduced motion ${vname} (info; V60 verdict in _s10-game-rm-check.mjs): ${JSON.stringify(C.v60)}`);
  }
  for (const ms of (ONLY ? [] : [150, 300])) {
    const C = await capture({ vp: H.VIEWS.desktop, stallMs: ms }), F = judge(C, `V61 desktop stall ${ms}`);
    if (F.valid) R.verdict(F.ok && C.clock.sep >= 610 - 1000 / 60 && C.clock.lastLate >= ms * 0.8, `V61 game desktop, RM round with a ${ms} ms virtual main-thread stall before the last landing (INT-C1-T + V61)`, F.line);
  }
  // ---- M3 · the RM round at TURBO cadence (strict V61) ----
  for (const [vname, vp] of (ONLY && ONLY !== 'turbo' ? [] : [['desktop', H.VIEWS.desktop], ['phone393', H.VIEWS.phone393]])) {   // ONLY=turbo: this block alone (r2 fix re-check, partial by label)
    const C = await capture({ vp, turbo: true }), F = judge(C, 'V61 TURBO ' + vname);
    if (F.valid) R.verdict(F.ok, `V61 game ${vname} TURBO WCAG 2.2 flash count, full RM round at turbo cadence, strict per pixel, FAIL at >= 7`, F.line);
  }
  // ---- M3 · INT-C3-T: NORMAL motion with the new muzzle (new3), normal + turbo cadence, and the switch into reduced motion ----
  for (const [vname, vp] of (ONLY === 'turbo' ? [] : [['desktop', H.VIEWS.desktop], ['phone393', H.VIEWS.phone393]])) {
    for (const [cname, opt] of [['normal cadence', {}], ['TURBO cadence', { turbo: true }], ['OS switch into reduced motion +100 ms into shot 5', { flip: { shot: 4, ms: 100 } }]].filter(x => !process.env.CASE || x[0].startsWith(process.env.CASE))) {
      const C = await capture({ vp, rm: false, ...opt }), F = judge(C, `INT-C3-T ${vname} ${cname}`);
      if (!F.valid) continue;
      R.verdict(F.sc231, `INT-C3-T ${vname} NORMAL motion, ${cname}: SC 2.3.1 (count, or the failing area < 25 % of the 10-degree field)`, `${F.flashes} · ${F.areaTxt} · SC 2.3.2 ${F.sc232 ? 'PASS' : 'FAIL'}${C.clock.flipAt != null ? ` · flip at +${r1(C.clock.flipAt)} ms` : ''} · frames ${C.frames}`);
      R.info(`INT-C3-T ${vname} NORMAL motion, ${cname}: SC 2.3.2 (AAA, count only) ${F.sc232 ? 'PASS' : 'FAIL'} · ${F.flashes}`);
    }
    for (const [cname, opt] of (ONLY || NO_SNAP ? [] : [['normal cadence', {}], ['TURBO cadence', { turbo: true }]])) {   // the old muzzle, for comparison
      const C = await capture({ vp, rm: false, url: H.snapUrl('s10-m2b-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`), ...opt }), F = judge(C, `INT-C3-T reference M2b ${vname} ${cname}`);
      if (F.valid) R.info(`INT-C3-T reference, the M2b build (old muzzle) ${vname} ${cname}: SC 2.3.2 ${F.sc232 ? 'PASS' : 'FAIL'}, SC 2.3.1 ${F.sc231 ? 'PASS' : 'FAIL'} · ${F.flashes} · ${F.areaTxt}`);
    }
  }
  if (!ONLY) { const C = await capture({ vp: H.VIEWS.desktop, inject: 'white-full' }), F = judge(C, 'V61 control white-full');
    if (F.valid) R.verdict(F.sc231, 'INT-C3-T area control (c): a FULL-VIEWPORT white pulse 4 times in 1 s must FAIL SC 2.3.1 (area > 25 %)', `${F.flashes} · ${F.areaTxt}`, true); }
  for (const [inj, what] of (ONLY === 'turbo' ? [['white', 'general']] : ONLY ? [] : [['white', 'general'], ['red', 'red']])) {
    const C = await capture({ vp: H.VIEWS.desktop, inject: inj }), F = judge(C, 'V61 control ' + inj);
    if (!F.valid) { R.skip(`V61 in-page control (${inj})`, 'invalid capture, see its INSTRUMENT FAULT'); continue; }
    const n = what === 'red' ? F.s.maxRedTrans : F.s.maxTrans;
    R.verdict(n < 7, `V61 in-page control (${inj === 'white' ? 'a' : 'b'}) game desktop: ${inj === 'white' ? 'opaque white' : 'isoluminant saturated red (255,0,0) <-> grey 128'} pulsed 4 times in 1 s on tile 21, full RM round (must FAIL on the ${what} count)`, F.line, true);
    if (inj === 'white') R.verdict(F.sc231, 'INT-C3-T area control (a): the same tile-sized pulse FAILS SC 2.3.2 but PASSES SC 2.3.1 (its area < 25 %)', `SC 2.3.2 ${F.sc232 ? 'PASS' : 'FAIL'} · ${F.areaTxt}`);
  }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
if (NO_SNAP) R.skip('INT-C3-T reference rounds on the M2b build (information only)', 'NO_SNAP=1: the snap server needs a second port; this box allows 5416 only');
if (process.env.ONLY) R.skip(process.env.ONLY === 'turbo' ? 'V61 all but the RM TURBO rounds, the synthetic controls and in-page control (a)' : 'V61 all but INT-C3-T', `ONLY=${process.env.ONLY} (a partial re-check)`);
R.skip('V61 OS flips / CALM switch mid-round', 'covered by _s10-int-c2-check.mjs (INT-C2-T, V61 from the flip)');
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · virtual clock (timing-independent; no CPU gate)`);
console.log(R.notRun.length ? 'NOT RUN / NIET UITGEVOERD (never counted as PASS): ' + R.notRun.join(' · ') : 'NOT RUN / NIET UITGEVOERD: none');
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (formal V61: every line that ran passes, every must-fail control fails)');
process.exit(R.fails ? 1 : 0);

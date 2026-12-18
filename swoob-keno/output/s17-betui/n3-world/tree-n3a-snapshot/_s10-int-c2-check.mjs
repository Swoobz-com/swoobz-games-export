// S10 M2 · INT-C2-T (HIT-RULES-D14 S8.48, decided rev 4.2): a switch into reduced motion stops running flashes, on the REAL game.
// Each run loads NORMAL motion, plays the seeded round and flips the OS setting into reduced motion at +0, +100, +200, +300 and
// +400 ms after shot 1's fire time, and once after the last shot (+60 ms after shot 10's fire time, its muzzle running), each in
// its own run. Virtual clock (_s10-vclock.mjs VCLOCK + VCLOCK_TL (S13 T7: document.timeline on the same virtual time; a clock-mismatch guard
// turns any remaining timeline-vs-performance.now skew > 1 frame into an INSTRUMENT FAULT)): 60 fps, one whole-viewport screenshot per step.
//  (1) V61 strict WCAG count (_wcag-flash.mjs FlashCounter, imported unchanged) from the flip: the before-frame is the last frame
//      before the flip; every frame after it until the re-arm + 200 ms. FAIL at >= 7 general or >= 7 red transitions at any pixel in
//      any [t, t + 1000) window. The frames BEFORE the flip are normal motion: their muzzle flashes are INT-C3's (SC 2.3.2 fails on
//      the normal path by design until the softer muzzle lands), so they are not in this count; stated, not hidden.
//  (2) assert (rev 4.2): a flash scheduled before the flip never starts after it: 0 rig fire / muzzle / impact clip starts at or
//      after the flip (the rig's DEV start log), 0 hit flashes, muzzle bursts or impact surfaces added after the flip.
//  Landing times: within one frame of the no-flip run (a flipped shot lands on the reduced-motion timer, not on a frame boundary).
//  (3) the draw, the shot order, the landing times and the result are unchanged: the round record is byte-equal to a no-flip run.
//  (4) M2b (SO-1): a flip inside the ceremony window (lidStart + 30 ms, 3 hits): every lid scheduled before the flip that has not
//      started is re-planned to the RM linear lid crossfade at the SAME start time; its normal ladder never plays. Must-fail: the M2 build.
//  The real-clock half of INT-C2-T (landing times + long frames at 1x and phone 4x) is _s10-int-c2-realclock.mjs.
// Must-fail control: the M1 build (output/s10-m1-snapshot on the same art + Spine vendor via the /snap/ server; its rig checks
// reduced motion only when a shot starts) at +0 and +400 ms -> V61 or the assert FAILS on at least one.
// Instrument (V61-INSTR): a crash, an invalid capture or a control that does not fire = INSTRUMENT FAULT = FAIL. Virtual clock:
// timing-independent, no CPU gate. Frames are streamed into the counter, never written. Run: node _s10-int-c2-check.mjs
// (ONLY=lid runs the no-flip reference + the ceremony-window flip and its M2 control only: a quick re-check, never the full verdict)
import { VCLOCK, VCLOCK_TL, DT } from './_s10-vclock.mjs';
import { FlashCounter, decodePNG, fieldFor, areaEscape } from './_wcag-flash.mjs';
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const server = await H.ensureServer();
await H.ensureSnapServer();
// S13 T7 instrument switches (all default to the plain gate): INTC2_CHROME_ARGS = extra Chrome flags, space separated, ADDED to the harness launch
// (H.launch, same path as every other gate; e.g. a forced display rate '--disable-frame-rate-limit --disable-gpu-vsync'); INTC2_STEP_DELAY = extra REAL
// ms slept per virtual step (stretches the real clock against the virtual one, as a slow display / loaded machine does). Both are VALID conditions: the
// virtual clock makes the verdict independent of them, and the gate still ends in a normal PASS / FAIL.
// INSTRUMENT-REPRODUCTION switches: INTC2_TL=off (do NOT virtualise document.timeline) and / or INTC2_GUARD=off (no clock guard) rebuild the S12 instrument.
// With either set the gate prints its readings as NOT-A-VERDICT lines and ends RESULT NOT RUN / INSTRUMENT, exit code 3: never PASS, never a game FAIL.
const STEP_DELAY = +(process.env.INTC2_STEP_DELAY || 0), TL_OFF = process.env.INTC2_TL === 'off', GUARD_OFF = process.env.INTC2_GUARD === 'off', REPRO = TL_OFF || GUARD_OFF;
const EXTRA_ARGS = (process.env.INTC2_CHROME_ARGS || '').split(/\s+/).filter(Boolean);
if (REPRO) R.verdict = (ok, name, _info, mustFail = false) => { R.out.push(`NOT-A-VERDICT (S12 instrument reproduction) ${name.slice(0, 120)} -> read ${(mustFail ? !ok : ok) ? 'green' : 'red'}`); };
const { browser, close } = await H.launch('intc2', EXTRA_ARGS);
let clkWorst = 0;   // the worst |document.timeline.currentTime - virtual performance.now()| any capture saw (ms)
let natWorst = 0;   // how far the REAL timeline ran ahead of the virtual clock (information: the gap the S12 gate was exposed to)
// S13 T7 clock-mismatch guard: the page must see ONE clock. The game compares performance.now() values (a lid's `at`) with document.timeline.currentTime
// (js/chest-ceremony.js:300 replanLidsForRM). The guard reads, INSIDE THE PAGE at check time, the two values the game's own code reads: `pn` = the page's
// performance.now() (the patched function) and `tl` = the page's document.timeline.currentTime (whatever getter is installed), plus `vt` = the clock's
// own counter. skew = max(|tl - pn|, |pn - vt|): a timeline that is not (or no longer) on the page's virtual time is seen whatever installed it. `nat` is the
// native timeline (information only). A skew over one frame is an INSTRUMENT FAULT, not a verdict on the game. The guard itself is tested in the gate
// (permanent self-test below: a known skew injected after the install must be reported).
const CLK = () => ({ pn: performance.now(), tl: document.timeline.currentTime, vt: window.__V.vt, nat: window.__V.tlNative ? window.__V.tlNative() : null });
const clkSkew = c => { if (c.nat != null) natWorst = Math.max(natWorst, Math.abs(c.nat - c.pn)); return Math.max(Math.abs(c.tl - c.pn), Math.abs(c.pn - c.vt)); };
const r1 = x => Math.round(x * 10) / 10;
const VP = H.VIEWS.desktop;

// M3 (INT-C3 rig, new3): every gun's muzzle + fireball slots as the runtime APPLIES them (Spine 4.3 slot.appliedPose): the ones
// with an attachment showing (alpha > 0.01). Read at the flip (before the switch) and one frame after it: after must be empty.
const RIG_SLOTS = () => { const st = window.__swoobRig && window.__swoobRig.state; if (!st) return null; const out = [];
  for (const [gn, g] of Object.entries(st.guns)) for (const s of ['muzzle_a', 'muzzle_b', 'fireball_a', 'fireball_b']) {
    const sl = g.skeleton.findSlot(s); if (!sl) continue; const p = sl.appliedPose || sl.pose, att = p && p.attachment;
    if (att && (!p.color || p.color.a > 0.01)) out.push(`${gn}:${s}:${att.name}:${p.color ? p.color.a.toFixed(2) : '?'}`); }
  return out; };
// skew: a KNOWN error (ms) added to document.timeline.currentTime AFTER the virtual clock is installed (the guard's self-test); probeOnly: stop one step
// after the flip (only the clock readings are wanted); patch: { file, re, to }: serve a COPY of that game module with the regex rewritten, exactly 1 match
// in the source and exactly 1 served request or the capture throws (INSTRUMENT FAULT) - the way _s11-t12b-rm-rest-check.mjs patches REST_HEAL.
async function capture({ url, flip = null, frames: wantFrames = true, turbo = false, skew = 0, probeOnly = false, patch = null }) {
  const page = await browser.newPage(); await page.setViewport(VP);
  await page.evaluateOnNewDocument(VCLOCK);
  if (!TL_OFF) await page.evaluateOnNewDocument(VCLOCK_TL);   // S13 T7: the timeline on the same virtual time as performance.now
  if (skew) await page.evaluateOnNewDocument(k => { const AT = AnimationTimeline.prototype, d = Object.getOwnPropertyDescriptor(AT, 'currentTime');
    Object.defineProperty(AT, 'currentTime', { configurable: true, get() { const v = d.get.call(this); return (this === document.timeline && window.__V && window.__V.stepped) ? v + k : v; } }); }, skew);
  let patched = null;
  if (patch) {
    const src = await (await fetch(H.BASE + '/' + patch.file, { cache: 'no-store' })).text(), hits = (src.match(new RegExp(patch.re.source, 'g')) || []).length;
    if (hits !== 1) { await page.close(); throw new Error(`patch ${patch.name}: ${hits} matches in ${patch.file} (need exactly 1)`); }
    const body = src.replace(patch.re, patch.to); patched = 0;
    await page.setRequestInterception(true);
    page.on('request', req => { if (new URL(req.url()).pathname === '/' + patch.file) { patched++; req.respond({ status: 200, contentType: 'text/javascript; charset=utf-8', body }); } else req.continue(); });
  }
  await page.evaluateOnNewDocument(H.RECORDER);
  // the start a presentation module PINS an animation to (startTime = at): under the virtual clock every animation is paused and
  // seeked, so the native startTime reads null; the pin is recorded where the game sets it
  await page.evaluateOnNewDocument(() => { const AP = Animation.prototype, d = Object.getOwnPropertyDescriptor(AP, 'startTime');
    Object.defineProperty(AP, 'startTime', { configurable: true, get() { return d.get.call(this); }, set(v) { this.__pinnedAt = v; d.set.call(this, v); } }); });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural|procedural-fallback)$/.test(document.documentElement.dataset.rig || ''), { timeout: 20000 });
  if (turbo) { await page.evaluate(() => document.getElementById('turbo').click()); await page.waitForFunction(() => document.documentElement.classList.contains('turbo'), { timeout: 5000 }); }
  for (const n of H.PICKS) { await page.click(`#board .cell[data-index="${n}"]`); await H.sleep(60); }
  await H.sleep(900);
  if (patch && patched !== 1) { await page.close(); throw new Error(`patch ${patch.name}: ${patch.file} served ${patched} times before the round (need 1)`); }
  const vt0 = await page.evaluate(() => window.__V.go());
  let clk = clkSkew(await page.evaluate(CLK));
  const note = async () => { clk = Math.max(clk, clkSkew(await page.evaluate(CLK))); };
  let counter = null, W = 0, Hh = 0, frames = 0, rearmAt = null, flipVt = null, t = 0, slotsAt = null, slotsAfter = null;
  const shot = async tt => { const png = decodePNG(Buffer.from(await page.screenshot({ optimizeForSpeed: true, captureBeyondViewport: false })));
    if (!counter) { W = png.w; Hh = png.h; const idx = new Int32Array(W * Hh); for (let i = 0; i < idx.length; i++) idx[i] = i; counter = new FlashCounter(idx, { K: 16, KR: 16 }); }
    counter.push(png.data, png.ch, tt); frames++; };
  await page.evaluate(() => { document.getElementById('play').click(); });
  for (let f = 0; f < 900; f++) {
    if (flip && flipVt == null) {
      const due = await page.evaluate(k => { if (k === 'lid') { const a = window.__rec.trace.find(x => x.type === 'lid-anchor'); return a ? a.lidStart : null; }
        const s = window.__rec.trace.find(x => x.type === 'shot-start' && x.drawIndex === k); return s ? s.scheduledAt : null; }, flip.shot);
      const vnow = await page.evaluate(() => window.__V.vt);
      if (due != null && vnow + DT >= due + flip.ms) {
        if (due + flip.ms > vnow) await page.evaluate(dt => window.__V.step(dt), due + flip.ms - vnow);
        await note();
        await shot(-DT);                                          // the before-effect frame: the last frame before the flip
        slotsAt = await page.evaluate(RIG_SLOTS);
        await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
        await H.sleep(100);                                       // the change event runs on the real loop (virtual time does not move)
        flipVt = await page.evaluate(() => window.__V.vt); await note();
        continue;
      }
    }
    const vt = await page.evaluate(dt => window.__V.step(dt), DT); t = +(vt - (flipVt ?? vt0)).toFixed(3);
    if (STEP_DELAY) await H.sleep(STEP_DELAY);
    if (probeOnly && flipVt != null) { await note(); break; }
    if (flipVt != null && slotsAfter == null) slotsAfter = await page.evaluate(RIG_SLOTS);
    if (wantFrames && (flipVt != null || !flip)) await shot(t);
    if (rearmAt == null) { const ra = await page.evaluate(() => { const e = window.__rec.trace.find(x => x.type === 'rearm'); return e ? e.at : null; }); if (ra != null) rearmAt = ra; }
    if (rearmAt != null && vt >= rearmAt + 200) break;
  }
  if (probeOnly) { await note(); if (!skew) clkWorst = Math.max(clkWorst, clk); await page.close(); return { clk, probeOnly: true, flipVt }; }
  if (counter) counter.finish();
  await note(); if (!skew) clkWorst = Math.max(clkWorst, clk);
  if (patch && patched !== 1) { await page.close(); throw new Error(`patch ${patch.name}: ${patch.file} served ${patched} times (need 1)`); }
  const info = await page.evaluate(() => ({ waapi: window.__waapi(), pins: window.__rec.waapi.map(w => ({ cell: w.cell, cls: w.cls, tf: w.tf, lid: w.lid, pinned: w.a.__pinnedAt ?? null, state: w.a.playState })), trace: window.__rec.trace, nodes: window.__rec.nodes, impacts: window.__rec.impacts.map(({ node, ...x }) => x), verrs: window.__V.errs.slice(0, 5),
    rig: window.__swoobRig && window.__swoobRig.dev ? window.__swoobRig.dev.starts.map(s => ({ clip: s.clip, kind: s.kind, now: s.now })) : null, rm: matchMedia('(prefers-reduced-motion: reduce)').matches }));
  await page.close();
  const T = info.trace, settledRec = (H.byType(T, 'round-settled')[0] || {}).record || null;
  const commitRec = JSON.stringify((H.byType(T, 'commit')[0] || {}).record?.map(({ k, n, hit }) => [k, n, hit]) || null);
  const lands = H.byType(T, 'landing').map(l => ({ k: l.drawIndex, dt: l.landingAt - l.scheduledLanding }));
  const late = flipVt == null ? null : {
    rigStarts: info.rig == null ? null : info.rig.filter(x => ['fire', 'muzzle', 'impact'].includes(x.kind) && x.now > flipVt).map(x => x.clip),   // a clip started IN the flip frame started before the switch
    // strict, as the rig starts above: the step that reaches the flip moment runs every timer due up to AND AT it, before the
    // switch; an effect created there (a landing due exactly at the flip, turbo +140) started before the switch, not after it
    nodes: info.nodes.filter(n => n.at > flipVt && ['hitflash', 'cannon-burst'].includes(n.kind)).map(n => n.kind),
    impacts: info.impacts.filter(i => i.added > flipVt).length };
  // M2b (SO-1): lids scheduled before the flip that had not started: their normal ladder must be cancelled, an RM lid2 crossfade at the same time
  const lidTr = H.byType(T, 'lid'), pending = flipVt == null ? [] : lidTr.filter(l => !l.replanned && !l.reduced && l.at > flipVt);
  // the normal ladder = the transform (frame-step) animation on the lid strip (the RM lid2 strip is never animated, its frame is set
  // directly); the RM lid = the lid2 box's opacity crossfade pinned to the lid's own start
  const lids = pending.map(l => ({ cell: l.cellIndex, at: l.at,
    strip: info.pins.filter(w => w.lid && w.tf && w.cell === l.cellIndex).map(w => w.state),
    rm: info.pins.some(w => w.cell === l.cellIndex && /lid2/.test(w.cls) && !w.tf && w.pinned != null && Math.abs(w.pinned - l.at) < 0.5) }));
  return { clk, lids, slotsAt, slotsAfter, counter, W, H: Hh, frames, flipVt, rearmAt, lands, record: commitRec + '|' + settledRec, late, errs: info.verrs.concat(errs), rmAtEnd: info.rm, shots: H.byType(T, 'shot-start').length, done: rearmAt != null };
}
function judge(C, name, opts = {}) {   // opts.quiet: return { valid: false, why } instead of reporting an INSTRUMENT FAULT (the guard self-test)
  const why = [];
  if (!GUARD_OFF && C.clk > DT + 0.5) why.push(`CLOCK MISMATCH: document.timeline.currentTime and the virtual performance.now() differ by up to ${r1(C.clk)} ms (> one frame): the game compares the two (replanLidsForRM), so this capture says nothing about the game`);
  if (!C.counter || C.frames < 30) why.push(`capture too short (${C.frames} frames)`);
  if (!C.done || C.shots !== 10 || C.lands.length !== 10) why.push(`incomplete round (shots ${C.shots}, landings ${C.lands.length}, re-arm ${C.done})`);
  if (C.errs.length) why.push('errors ' + C.errs.join(' | '));
  if (!C.rmAtEnd) why.push('reduced motion not active at the end');
  if (C.late && C.late.rigStarts == null) why.push('no rig start log (DEV rig instrumentation missing)');
  if (C.counter) { const s0 = C.counter.stats(); if (s0.nanSamples || s0.badTimes) why.push(`${s0.nanSamples} NaN samples, ${s0.badTimes} bad timestamps`); }
  if (why.length) { if (opts.quiet) return { valid: false, why }; R.fault('capture ' + name, why.join('; ')); return { valid: false, why }; }
  const s = C.counter.stats(), k = C.W / VP.width, at = i => (i >= 0 ? `(${Math.round((i % C.W) / k)}, ${Math.round(Math.floor(i / C.W) / k)}) CSS` : '-');
  let area = '';
  if (!s.pass) { const f = fieldFor(VP.width, VP.height, k), g = areaEscape(C.counter.failIv, C.counter.idx, C.W, C.H, f.dev), rr = areaEscape(C.counter.rFailIv, C.counter.idx, C.W, C.H, f.dev);
    area = ` · AREA (information): worst same-window share ${(100 * g.worst).toFixed(2)} % general, ${(100 * rr.worst).toFixed(2)} % red (bound 25 %)`; }
  const lateN = C.late.rigStarts.length + C.late.nodes.length + C.late.impacts;
  return { valid: true, s, lateN, line: `from the flip: max general transitions per 1 s window ${s.maxTrans} (flashes ${s.maxFlashes}) at ${at(s.argPx)} · red ${s.maxRedTrans} at ${at(s.argRedPx)} · frames ${C.frames} · after the flip: rig clip starts ${JSON.stringify(C.late.rigStarts)}, flashes / bursts ${JSON.stringify(C.late.nodes)}, impact surfaces ${C.late.impacts}${area}` };
}
const LID_FLIP = ['inside the ceremony window (lidStart + 30 ms, 3 hits: lid 1 running, lids 2 + 3 scheduled)', { shot: 'lid', ms: 30 }];
const FLIPS = [['+0 ms into shot 1', { shot: 0, ms: 0 }], ['+100 ms into shot 1', { shot: 0, ms: 100 }], ['+200 ms into shot 1', { shot: 0, ms: 200 }], ['+300 ms into shot 1', { shot: 0, ms: 300 }],
  ['+400 ms into shot 1 (shot 2 armed)', { shot: 0, ms: 400 }], ['after the last shot (+60 ms into shot 10)', { shot: 9, ms: 60 }]];
const fbSeen = [];
try {
  const ref = await capture({ url: H.gameUrl(H.SEEDS.lastHit), frames: false });   // the no-flip run: the record + landing times to compare against
  if (!ref.done) R.fault('no-flip reference', 'incomplete round');
  if (!GUARD_OFF && ref.clk > DT + 0.5) R.fault('no-flip reference', `CLOCK MISMATCH: timeline vs virtual performance.now differ by up to ${r1(ref.clk)} ms (> one frame)`);
  for (const [name, flip] of (process.env.ONLY === 'lid' ? [] : FLIPS)) {
    const C = await capture({ url: H.gameUrl(H.SEEDS.lastHit), flip }), F = judge(C, 'INT-C2-T ' + name);
    if (!F.valid) continue;
    const same = C.record === ref.record, dLand = Math.max(...C.lands.map((l, i) => Math.abs(l.dt - ref.lands[i].dt)));
    const slotsOk = Array.isArray(C.slotsAfter) && C.slotsAfter.length === 0; if (C.slotsAt && C.slotsAt.some(x => /fireball/.test(x))) fbSeen.push(name);
    R.verdict(F.s.pass && F.lateN === 0 && same && dLand <= DT + 0.5 && slotsOk, `INT-C2-T flip into reduced motion ${name}: V61 strict from the flip + no flash starts after it + no muzzle / fireball slot one frame after + draw unchanged`,
      `${F.line} · rig slots at the flip ${JSON.stringify(C.slotsAt)} -> one frame after ${JSON.stringify(C.slotsAfter)} · record byte-equal to the no-flip run ${same} · landing time |d| max ${r1(dLand)} ms (virtual clock)`);
  }
  { const [name, flip] = LID_FLIP, C = await capture({ url: H.gameUrl(H.SEEDS.lastHit), flip }), F = judge(C, 'INT-C2-T ' + name);
    if (F.valid) {
      const same = C.record === ref.record, ok = C.lids.length > 0 && C.lids.every(l => l.strip.every(st => st === 'idle') && l.rm);
      if (!C.lids.length) R.fault('INT-C2-T ' + name, 'no lid was still scheduled at the flip (the flip missed the ceremony window)');
      R.verdict(F.s.pass && F.lateN === 0 && same && ok, `INT-C2-T flip into reduced motion ${name}: pending lids re-planned to the RM crossfade at the same start, V61 from the flip`,
        `${F.line} · pending lids ${JSON.stringify(C.lids)} · record byte-equal ${same}`);
    }
    const K = await capture({ url: H.snapUrl('s10-m2-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`), flip }), FK = judge(K, 'INT-C2-T lid control M2');
    if (FK.valid) { const okK = K.lids.length > 0 && K.lids.every(l => l.strip.every(st => st === 'idle') && l.rm);
      R.verdict(okK, 'INT-C2-T control: the M2 build flipped inside the ceremony window (its scheduled lids keep the normal ladder) (must FAIL)', `pending lids ${JSON.stringify(K.lids)}`, true); } }
  // ---- S13 T7 r2 · permanent controls (skipped under the instrument-reproduction switches) ----
  const limit = DT + 0.5, okLids = C => C.lids.length > 0 && C.lids.every(l => l.strip.every(st => st === 'idle') && l.rm);
  if (!REPRO) {
    const q = H.gameUrl(H.SEEDS.lastHit), flip = LID_FLIP[1];
    // (a) the clock guard's own self-test: a KNOWN error is injected into document.timeline.currentTime AFTER the virtual clock is installed; the guard must report
    // it (+2000 through the real capture -> judge path, -2000 as a probe) and must stay quiet at +8 ms (under one frame); the measured skew must show the injection applied
    { const C = await capture({ url: q, flip, skew: 2000 }), F = judge(C, 'guard self-test +2000 ms', { quiet: true }), mism = !F.valid && F.why.some(w => /CLOCK MISMATCH/.test(w));
      if (!F.valid && !mism) R.fault('guard self-test +2000 ms', 'capture invalid for another reason: ' + F.why.join('; '));
      if (C.clk < 1900) R.fault('guard self-test +2000 ms', `the injected skew was not applied (measured ${r1(C.clk)} ms)`);
      R.verdict(!mism, 'INT-C2 guard self-test: +2000 ms injected into document.timeline.currentTime after the clock install, through capture -> judge (must FAIL = INSTRUMENT FAULT)', `measured skew ${r1(C.clk)} ms, limit ${r1(limit)} ms, judge: ${F.valid ? 'valid (guard silent)' : F.why.filter(w => /CLOCK/.test(w)).map(w => w.slice(0, 60)).join('')}`, true); }
    { const P = await capture({ url: q, flip, skew: -2000, probeOnly: true });
      if (P.clk < 1900) R.fault('guard self-test -2000 ms', `the injected skew was not applied (measured ${r1(P.clk)} ms)`);
      R.verdict(P.clk <= limit, 'INT-C2 guard self-test: -2000 ms injected (the timeline BEHIND the virtual clock) (must FAIL = INSTRUMENT FAULT)', `measured skew ${r1(P.clk)} ms, limit ${r1(limit)} ms`, true); }
    { const P = await capture({ url: q, flip, skew: 8, probeOnly: true });
      if (P.clk < 7) R.fault('guard self-test +8 ms', `the injected skew was not applied (measured ${r1(P.clk)} ms)`);
      R.verdict(P.clk <= limit, 'INT-C2 guard self-test: +8 ms injected (under one frame) stays quiet', `measured skew ${r1(P.clk)} ms, limit ${r1(limit)} ms`); }
    // (b) wrong lid re-plans through replanLidsForRM itself: a COPY of js/chest-ceremony.js is served with the regex rewritten (exactly 1 match, exactly 1 served
    // request, else INSTRUMENT FAULT). The 3 wrong re-plans must FAIL the lid criterion; the identity patch (same text through the same interception) must PASS it
    const PATCHES = [
      ['identity (text unchanged, same interception path)', /!\(p\.at > now\)\) return;/, '!(p.at > now)) return;', false],
      ['window100 (a lid starting within 100 ms of the flip is not re-planned)', /!\(p\.at > now\)\) return;/, '!(p.at > now + 100)) return;', true],
      ['wrong start (the RM crossfade starts at the flip, not at the lid\'s own start)', /rmLid\(c, els, p\.rest, p\.at\);/, 'rmLid(c, els, p.rest, now);', true],
      ['no cancel (the normal strip is left running)', /p\.strip\.cancel\(\); p\.strip = null;/, 'p.strip = null;', true]];
    for (const [pname, re, to, wrong] of PATCHES) {
      try {
        const C = await capture({ url: q, flip, patch: { name: pname, file: 'js/chest-ceremony.js', re, to } }), F = judge(C, 'replanLidsForRM control ' + pname);
        if (!F.valid) continue;
        if (!C.lids.length) { R.fault('replanLidsForRM control ' + pname, 'no lid was still scheduled at the flip'); continue; }
        const same = C.record === ref.record;
        R.verdict(okLids(C) && (wrong || (F.s.pass && F.lateN === 0 && same)), `INT-C2-T replanLidsForRM served with a patch: ${pname}: pending lids re-planned to the RM crossfade at the same start${wrong ? ' (must FAIL)' : ''}`,
          `pending lids ${JSON.stringify(C.lids)} · ${F.line.slice(0, 110)}`, wrong);
      } catch (e) { R.fault('replanLidsForRM control ' + pname, String(e && e.message || e)); }
    }
  }
  // ---- M3 · TURBO (the player's TURBO tap): step 150, flight 140; the same V61-from-the-flip rule, the draw byte-equal to the TURBO
  // no-flip run, and the ceremony-window flip at lidStart + 20 ms (stagger 40: lid 1 running, lids 2 + 3 scheduled) ----
  if (process.env.ONLY !== 'lid') {
    const refT = await capture({ url: H.gameUrl(H.SEEDS.lastHit), frames: false, turbo: true });
    if (!refT.done) R.fault('no-flip reference TURBO', 'incomplete round');
    if (!GUARD_OFF && refT.clk > DT + 0.5) R.fault('no-flip reference TURBO', `CLOCK MISMATCH: timeline vs virtual performance.now differ by up to ${r1(refT.clk)} ms (> one frame)`);
    for (const [name, flip] of [['+0 ms into shot 1', { shot: 0, ms: 0 }], ['+75 ms into shot 1', { shot: 0, ms: 75 }], ['+140 ms into shot 1 (its landing; shot 2 armed)', { shot: 0, ms: 140 }], ['after the last shot (+40 ms into shot 10)', { shot: 9, ms: 40 }]]) {
      const C = await capture({ url: H.gameUrl(H.SEEDS.lastHit), flip, turbo: true }), F = judge(C, 'INT-C2-T TURBO ' + name);
      if (!F.valid) continue;
      const same = C.record === refT.record, dLand = Math.max(...C.lands.map((l, i) => Math.abs(l.dt - refT.lands[i].dt)));
      const slotsOk = Array.isArray(C.slotsAfter) && C.slotsAfter.length === 0; if (C.slotsAt && C.slotsAt.some(x => /fireball/.test(x))) fbSeen.push('TURBO ' + name);
      R.verdict(F.s.pass && F.lateN === 0 && same && dLand <= DT + 0.5 && slotsOk, `INT-C2-T TURBO flip into reduced motion ${name}: V61 strict from the flip + no flash starts after it + no muzzle / fireball slot one frame after + draw unchanged`,
        `${F.line} · rig slots at the flip ${JSON.stringify(C.slotsAt)} -> one frame after ${JSON.stringify(C.slotsAfter)} · record byte-equal to the turbo no-flip run ${same} · landing time |d| max ${r1(dLand)} ms (virtual clock)`);
    }
    const C = await capture({ url: H.gameUrl(H.SEEDS.lastHit), flip: { shot: 'lid', ms: 20 }, turbo: true }), F = judge(C, 'INT-C2-T TURBO ceremony window');
    if (F.valid) {
      const ok = C.lids.length > 0 && C.lids.every(l => l.strip.every(st => st === 'idle') && l.rm);
      if (!C.lids.length) R.fault('INT-C2-T TURBO ceremony window', 'no lid was still scheduled at the flip (the flip missed the ceremony window)');
      R.verdict(F.s.pass && F.lateN === 0 && C.record === refT.record && ok, 'INT-C2-T TURBO flip into reduced motion inside the ceremony window (lidStart + 20 ms, stagger 40): pending lids re-planned to the RM crossfade at the same start, V61 from the flip',
        `${F.line} · pending lids ${JSON.stringify(C.lids)} · record byte-equal ${C.record === refT.record}`);
    }
  }
  // the slot check proves something only if some flip caught a fireball ON screen
  if (process.env.ONLY !== 'lid') { if (!fbSeen.length) R.fault('INT-C2-T fireball slots', 'no flip caught a visible fireball slot, so "gone one frame after" was never tested'); else R.info(`INT-C2-T: a fireball was on screen at the flip in: ${fbSeen.join(' · ')}`); }
  // must-fail control: the M1 build (its rig checks reduced motion only when a shot starts)
  const q = `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`;
  let anyFail = false; const ctl = [];
  for (const [name, flip] of (process.env.ONLY === 'lid' ? [] : [FLIPS[0], FLIPS[4]])) {
    const C = await capture({ url: H.snapUrl('s10-m1-snapshot', q), flip }), F = judge(C, 'INT-C2-T control M1 ' + name);
    if (!F.valid) continue;
    if (!F.s.pass || F.lateN > 0) anyFail = true;
    ctl.push(`${name}: ${F.line}`);
  }
  if (ctl.length) R.verdict(!anyFail, 'INT-C2-T control: the M1 build (reduced motion read only at shot start) flipped at +0 and +400 ms (must FAIL on at least one)', ctl.join(' || '), true);
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
R.info(`INT-C2-T clock guard: worst |document.timeline.currentTime - virtual performance.now()| over every capture = ${r1(clkWorst)} ms (limit ${r1(DT + 0.5)} ms) · the REAL timeline ran up to ${r1(natWorst)} ms away from the virtual clock (information) · timeline virtualised ${!TL_OFF} · guard ${GUARD_OFF ? 'OFF (S12 instrument reproduction, NOT a verdict)' : 'on'} · extra real ms per step ${STEP_DELAY} · chrome args ${JSON.stringify(EXTRA_ARGS)}`);
R.skip('INT-C2-T via the CALM button', 'CALM is disabled while a round runs (as the preview\'s RUSTIG), so a mid-round switch can only come from the OS setting; both take js/rm.js');
if (process.env.ONLY === 'lid') R.skip('INT-C2-T the six draw flips + the M1 control', 'ONLY=lid (a partial re-check, not the full gate)');
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · desktop 1440x900 · virtual clock (timing-independent; no CPU gate)`);
console.log(R.notRun.length ? 'NOT RUN / NIET UITGEVOERD (never counted as PASS): ' + R.notRun.join(' · ') : 'NOT RUN / NIET UITGEVOERD: none');
if (REPRO) { console.log(`RESULT NOT RUN / INSTRUMENT (INTC2_TL=${TL_OFF ? 'off' : 'on'} INTC2_GUARD=${GUARD_OFF ? 'off' : 'on'}: the S12 instrument was reproduced for an A/B; the lines above are NOT-A-VERDICT readings, no game verdict; exit 3)`); process.exit(3); }
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, the must-fail control fails)');
process.exit(R.fails ? 1 : 0);

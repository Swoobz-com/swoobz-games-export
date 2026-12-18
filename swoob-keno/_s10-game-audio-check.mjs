// S10 M3 (D) · the sound module (js/keno-audio.js, audio-concept-s9/MODULE.md §4) wired into the REAL game.
//  STRUCTURE: no AudioContext before the first gesture; after it exactly ONE data pack is loaded; state().reduced follows js/rm.js
//    (an OS flip at idle); the MUSIC A/B test switch shows A by default, a tap makes it B and B survives a reload (stored by the
//    module), ?music=a wins for one load; wager - / + and sound-on make NO cue record; mute sets the module muted.
//  RULINGS (the module's own cue log, one seeded round): the win jingle (playWin) plays only behind the real win gate: a no-win round
//    (payout < wager) logs 0 JINGLE, a won round exactly 1 played; RUSTIG (reduced motion): PRESS played, BREAK / LAND / SINK silent,
//    CANNON / DRAWN / HIT / CHEST / HINGE played, JINGLE once.
//  COUNT (HIT-RULES-D14 §2.2 FIXED list: the cue set per hit has the SAME count in turbo): per round CANNON 10, DRAWN = drawn-not-picked,
//    HIT = CHEST = hits, HINGE = hits, JINGLE 1 (won), all 'played', in normal AND turbo.
//  SYNC (real clock, CPU-gated): audio onset as HEARD (the start time mapped through AudioContext.getOutputTimestamp, plus the file's
//    onset) minus the first rAF frame on which the event is visible: CANNON vs the first frame a muzzle / fireball slot shows, HIT and
//    DRAWN vs the first frame after the impact canvas is attached, HINGE vs the lid's first moved frame (the recorder's poll), JINGLE vs
//    the first frame the coins show. Window -15 .. +30 ms (the S9 target, CUES.md §4). Desktop 1440, normal and turbo, 2 rounds each.
//    M3e: the visible frame is read AFTER the frame's animation-frame callbacks (a change made in them is painted in that frame; the
//    old stamp was one frame late, which read as a one-frame audio lead); two conditions, the default headless rate and a FORCED
//    60 Hz (page animation frames gated to 16.67 ms), each labelled with its measured frame. Must-fail control: a 30 ms lead injected
//    into every anchor fails HIT and DRAWN. INFO: the M3d build (cue on the event time) under the same instrument.
//  MAIN THREAD: no long animation frame > 50 ms from the first gesture until the pack is decoded, desktop 1x and phone 393 at 4x.
//    M3d (coordinator): the line of record is a REALISTIC press on the tile, pointerdown -> 90 ms -> pointerup (a finger), so the pick
//    (pointerdown) and the audio unlock (pointerup: AudioContext constructor, which iOS needs inside the gesture) are separate tasks;
//    the instant click (down + up in one task, both in one frame) stays as an INFO line. Each on a fresh page (a first gesture).
// S11 round 4 (verotty M3): SYNC RE-BASED. HIT / DRAWN / CHEST / SINK paired by k and judged against the PRESENTED FIRST VISIBLE picture
//   (Element Timing): never earlier than one frame, at most 60 ms + 1 frame; HINGE paired by lid order; CANNON and JINGLE on the old -15 .. +30
//   window; CANNON (forced 60 Hz) and the phone 4x first press are KNOWN PRE-EXISTING (not a pass) with the M3g numbers alongside. The old
//   LANDING LAG line (one frame on the frame model) and the 30 ms lead control are replaced (a committed hand-over cannot be pushed early by
//   an anchor lead: the control is now the M3g build with a stall 20 ms before landing #8, which must FAIL).
// Must-fail controls: the COUNT and RULINGS instruments against the M2b build (no module: 0 cue records) -> FAIL.
// Timing lines count only with CPU < 60 % before AND after (else RESULT INVALID, exit 2). Run: node _s10-game-audio-check.mjs
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const KNOWN = [];   // S11 round 4: KNOWN PRE-EXISTING failures (not a pass, not counted as a new failure)
R.known = (ok, name, info) => { if (ok) R.out.push(`OK   ${name} PASS ${info}`); else { R.out.push(`KNOWN PRE-EXISTING (not a pass) ${name} FAIL ${info}`); KNOWN.push(name); } };
/* S11 round 5 (verotty G2): a KNOWN PRE-EXISTING label must be EARNED numerically: n >= 4 on BOTH builds, and the live worst no worse than
 * the M3g worst by more than one frame (lower = worse for a lead in ms, higher = worse for a long-frame duration); otherwise FAIL. */
R.knownBound = (ok, name, info, live, m3g, F, lowerIsWorse) => {
  if (ok) { R.out.push(`OK   ${name} PASS ${info}`); return; }
  if (live.length < 4 || m3g.length < 4) { R.verdict(false, `${name} [KNOWN PRE-EXISTING bound: n >= 4 per build]`, `${info} · n live ${live.length}, M3g ${m3g.length}: too few to bind`); return; }
  const lw = lowerIsWorse ? Math.min(...live) : Math.max(...live), mw = lowerIsWorse ? Math.min(...m3g) : Math.max(...m3g), held = lowerIsWorse ? lw >= mw - F : lw <= mw + F;
  if (held) { R.out.push(`KNOWN PRE-EXISTING (not a pass) ${name} FAIL ${info} · bound held: live worst ${r1(lw)} vs M3g worst ${r1(mw)} (+/- one frame ${r1(F)} ms, n ${live.length} / ${m3g.length})`); KNOWN.push(name); }
  else R.verdict(false, `${name} [REGRESSION vs the M3g build: live worst ${r1(lw)} beyond M3g worst ${r1(mw)} by more than one frame ${r1(F)} ms]`, `${info} · n ${live.length} / ${m3g.length}`);
};
const cpu0 = H.cpu();
const server = await H.ensureServer();
await H.ensureSnapServer();
const { browser, close } = await H.launch('audio');
const r1 = x => Math.round(x * 10) / 10;
const med = a => { const s = a.slice().sort((p, q) => p - q); return s.length ? s[s.length >> 1] : NaN; };
const { decodePNG } = await import('./_wcag-flash.mjs');
const NO_PAY = '0d88e7126ec62fc313315929ae8bc777cf7e82d89dff7bd9c52549e7ddfeeb12';

// in-page: every one-shot's start (context time + the output-timestamp map at that moment), the frame clock, rig slot visibility
// (rising edges), the coins' first visible frame, and the AudioContext construction time
const AUD = (arg) => {
  const A = window.__aud = { starts: [], ctxAt: null, slotOn: [], coinsAt: null, loaf: [], frames: [], adds: [] };
  const opt = arg || {};
  // M3e: FORCED 60 Hz: the page's animation-frame callbacks run at most every 16.67 ms (on a native 60 Hz display this is a no-op)
  if (opt.force60) { const nraf = window.requestAnimationFrame.bind(window); let q = new Map(), id = 0, last = -1e9, pending = false;
    const pump = ts => { pending = false; if (ts - last >= 1000 / 60 - 2) { last = ts; const cbs = [...q.values()]; q = new Map(); cbs.forEach(cb => { try { cb(ts); } catch (e) { setTimeout(() => { throw e; }); } }); }
      if (q.size) { pending = true; nraf(pump); } };
    window.requestAnimationFrame = cb => { const i = ++id; q.set(i, cb); if (!pending) { pending = true; nraf(pump); } return i; };
    window.cancelAnimationFrame = i => { q.delete(i); }; }
  // M3f: the game's frame clock (a callback named frameTick) is counted per frame it is requested for
  A.ft = []; { const r0 = window.requestAnimationFrame; window.requestAnimationFrame = function (cb) { if (cb && cb.name === 'frameTick') A.ft.push(performance.now()); return r0.call(window, cb); }; }
  // M3e must-fail control: every anchor the game sets is moved leadMs EARLIER (a sound that leads its picture by that much)
  // (the game hands a cue over just in time, lookahead = output latency + 2 frames, so an earlier anchor alone is clamped to 'now' by
  // the module; the control therefore also reports a larger output latency, so the module can honour the 30 ms lead)
  if (opt.leadMs) { try { Object.defineProperty(AudioContext.prototype, 'outputLatency', { configurable: true, get() { return 0.2; } }); } catch (e) { /* none */ } }
  if (opt.leadMs) { let real; Object.defineProperty(window, 'KenoAudio', { configurable: true, get: () => real, set: v => { real = v && Object.freeze({ ...v, anchor: t0 => v.anchor(t0 - opt.leadMs) }); } }); }
  try { new PerformanceObserver(l => l.getEntries().forEach(e => A.loaf.push({ s: e.startTime, d: e.duration, sc: (e.scripts || []).filter(x => x.duration > 2).map(x => `${x.sourceFunctionName || x.invoker}@${String(x.sourceURL || '').split('/').pop()}:${Math.round(x.duration)}`).slice(0, 3) }))).observe({ type: 'long-animation-frame', buffered: true }); } catch (e) { /* none */ }
  const OAC = window.AudioContext;
  if (OAC) { const W = function (...a) { A.ctxAt = performance.now(); return new OAC(...a); }; W.prototype = OAC.prototype; window.AudioContext = W; }
  const o = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when, ...rest) {
    try { const c = this.context, ts = c.getOutputTimestamp ? c.getOutputTimestamp() : null;
      A.starts.push({ when: when == null ? c.currentTime : when, loop: this.loop, cur: c.currentTime, now: performance.now(), st: c.state, pT: ts && ts.performanceTime > 0 ? ts.performanceTime : null, cT: ts && ts.contextTime > 0 ? ts.contextTime : null, out: c.outputLatency || 0, base: c.baseLatency || 0 }); } catch (e) { /* never break the page */ }
    return o.call(this, when, ...rest);
  };
  let prev = false;
  // M3e (instrument): a change made DURING a frame's animation-frame callbacks (the rig, the shell tween's end, the impact canvas the
  // landing attaches) is painted in THAT frame. The old stamp (this tick, which runs FIRST in the frame, or "the first frame at or
  // after the change") put it one frame late, which read as an audio lead of one frame. Now the visibility is read AFTER all of the
  // frame's callbacks (a ResizeObserver runs after them, in the same rendering update) and stamped with the frame's time; an impact
  // attached while that phase is open is stamped with the same frame.
  const phase = { ts: 0, open: false }, probe = document.createElement('div'); let flip = false;
  probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none;contain:strict';
  const post = () => { const ts = phase.ts; phase.open = false;
    try { const st = window.__swoobRig && window.__swoobRig.state; let on = false;
      if (st) for (const g of Object.values(st.guns)) for (const s of ['muzzle_a', 'muzzle_b', 'fireball_a', 'fireball_b']) { const sl = g.skeleton.findSlot(s), p = sl && (sl.appliedPose || sl.pose); if (p && p.attachment && (!p.color || p.color.a > 0.01)) on = true; }
      if (on && !prev) A.slotOn.push(ts); prev = on;
      if (A.coinsAt == null && document.documentElement.dataset.roundState !== 'idle') for (const c of document.querySelectorAll('#board .coins')) if (+getComputedStyle(c).opacity > 0.01) { A.coinsAt = ts; break; }
    } catch (e) { /* rig not ready */ } };
  new ResizeObserver(post).observe(probe);
  const mo = new MutationObserver(l => { const now = performance.now(); for (const m of l) m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList && (n.classList.contains('rig-impact') || n.classList.contains('cannon-splash'))) A.adds.push({ at: now, frameTs: phase.open ? phase.ts : null }); }); })
  document.addEventListener('DOMContentLoaded', () => { document.documentElement.appendChild(probe); mo.observe(document.body, { childList: true, subtree: true }); });
  // M3f: a corner marker flipped inside a frame's callbacks; the first CDP screencast frame that shows it gives the display delay D
  let mark = null, mk = 0; A.flips = [];
  if (opt.marker) document.addEventListener('DOMContentLoaded', () => { mark = document.createElement('div'); mark.style.cssText = 'position:fixed;left:0;top:0;width:40px;height:40px;z-index:2147483647;background:#00ff00;pointer-events:none'; document.body.appendChild(mark); });
  // M3f: a synchronous main-thread stall of opt.block.ms that starts opt.block.before ms before landing #opt.block.index is due
  if (opt.block) { const b = opt.block; let s0 = null, l0 = null, armed = false;
    addEventListener('swoob:presentation-trace', e => { const d = e.detail || {};
      if (d.type === 'shot-start' && d.drawIndex === 0) s0 = d.scheduledAt;
      if (d.type === 'landing' && d.drawIndex === 0) l0 = d.scheduledLanding;
      if (d.type === 'shot-start' && d.drawIndex === b.index && !armed && s0 != null && l0 != null) { armed = true; const due = d.scheduledAt + (l0 - s0);
        setTimeout(() => { A.blockAt = performance.now(); const t = performance.now(); while (performance.now() - t < b.ms); A.blockEnd = performance.now(); }, Math.max(0, due - b.before - performance.now())); } }); }
  const tick = ts => {
    A.frames.push(ts); if (A.frames.length > 6000) A.frames.splice(0, 1000);
    phase.ts = ts; phase.open = true; flip = !flip; probe.style.width = flip ? '2px' : '1px';
    if (mark && ++mk % 7 === 0) { const on = mark.dataset.on !== '1'; mark.dataset.on = on ? '1' : '0'; mark.style.background = on ? '#ff00ff' : '#00ff00'; A.flips.push({ ts, on }); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
// S11 round 4: the presented-first-visible-picture markers (Element Timing), as in _s11-t3-stall-check.mjs: splash pixels read in a
// ResizeObserver callback (after every animation-frame callback) while the pooled canvas is still in its own cell; chest .chA opacity;
// wreck strip frame 3; a 1 px change every frame so every frame is presented
const MARKS = () => {
  const K = window.__mk = { marks: {}, events: [] }; let n = 0, flip = false;
  new PerformanceObserver(l => l.getEntries().forEach(e => { K.marks[e.identifier] = e.renderTime || e.loadTime; })).observe({ type: 'element', buffered: true });
  const mark = (kind, cell) => { const id = `${kind}-${cell}-${++n}`, d = document.createElement('div'); d.setAttribute('elementtiming', id); d.textContent = 'x';
    d.style.cssText = `position:fixed;left:${n % 40}px;bottom:0;font:8px monospace;color:#f0f;z-index:2147483647;pointer-events:none`; document.body.appendChild(d); K.events.push({ kind, cell, id }); };
  const cellOf = el => { const c = el && el.closest && el.closest('.cell'); return c ? +c.dataset.index : null; };
  const pending = [], probe = document.createElement('div'), beat = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none;contain:strict';
  beat.style.cssText = 'position:fixed;right:0;top:0;width:1px;height:1px;z-index:2147483647;pointer-events:none;background:#010101';
  new ResizeObserver(() => { for (let j = pending.length - 1; j >= 0; j--) { const { cv, cell } = pending[j]; if (cellOf(cv.parentNode) !== cell) { pending.splice(j, 1); continue; }
    if (!cv.width || !cv.height) continue; let px; try { px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; } catch (e) { pending.splice(j, 1); continue; }
    for (let i = 3; i < px.length; i += 4) if (px[i] >= 3) { pending.splice(j, 1); mark('land', cell); break; } } }).observe(probe);
  new MutationObserver(l => { for (const m of l) m.addedNodes.forEach(nd => { if (nd.nodeType === 1 && nd.classList && nd.classList.contains('rig-impact')) pending.push({ cv: nd, cell: cellOf(nd.parentNode) }); }); })
    .observe(document, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => { document.documentElement.appendChild(probe); document.body.appendChild(beat); });
  const seen = { chest: new Set(), sink: new Set() };
  const tick = () => { flip = !flip; probe.style.width = flip ? '2px' : '1px'; beat.style.background = flip ? '#010101' : '#020202';
    for (const c of document.querySelectorAll('#board .cell.hit')) { const i = +c.dataset.index;
      if (!seen.chest.has(i)) { const a = c.querySelector('.chA'); if (a) { const cs = getComputedStyle(a); if (cs.visibility !== 'hidden' && +cs.opacity > 0.01) { seen.chest.add(i); mark('chest', i); } } }
      if (!seen.sink.has(i)) { const s = c.querySelector('.wreck .strip'); if (s && s.offsetWidth) { const tf = getComputedStyle(s).transform, x = tf && tf !== 'none' ? new DOMMatrixReadOnly(tf).m41 : 0; if (x / s.offsetWidth <= -0.59) { seen.sink.add(i); mark('sink', i); } } } }
    requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};
async function open(url, vp, { rm = false, turbo = false, force60 = false, leadMs = 0, marker = false, block = null } = {}) {
  const { page, pageErrors } = await H.openGame(browser, { url, vp, rm, turbo, onNewDoc: [{ fn: AUD, arg: { force60, leadMs, marker, block } }, { fn: MARKS }] });
  return { page, pageErrors };
}
const cues = log => { const m = {}; log.filter(x => x.cue && !['COMMIT', 'REARM'].includes(x.cue)).forEach(x => { const k = `${x.cue}:${x.status}`; m[k] = (m[k] || 0) + 1; }); return m; };
const n = (m, cue, st = 'played') => m[`${cue}:${st}`] || 0;
async function round(url, vp, opt = {}) {
  const { page, pageErrors } = await open(url, vp, opt);
  for (const c of H.PICKS) { await page.click(`#board .cell[data-index="${c}"]`); await H.sleep(260); }
  await page.waitForFunction(() => window.KenoAudio && window.KenoAudio.state().data === 'ready', { timeout: 30000 }).catch(() => {});
  await H.sleep(600);
  const mark = await page.evaluate(() => (window.KenoAudio ? window.KenoAudio.log().length : 0));
  const playAt = await page.evaluate(() => performance.now());
  let cdp = null, shots = [], origin = 0;
  if (opt.marker) { origin = await page.evaluate(() => performance.timeOrigin); cdp = await page.createCDPSession();
    cdp.on('Page.screencastFrame', f => { try { const png = decodePNG(Buffer.from(f.data, 'base64')); const i = (2 * png.w + 2) * png.ch; shots.push({ t: f.metadata.timestamp * 1000 - origin, r: png.data[i], g: png.data[i + 1] }); } catch (e) { /* skip */ } cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'png', maxWidth: 240, maxHeight: 150, everyNthFrame: 1 }); await H.sleep(300); }
  await page.click('#play');
  await page.waitForFunction(() => window.__rec.trace.some(t => t.type === 'round-settled'), { timeout: 40000 });
  await H.sleep(1500);
  if (cdp) await cdp.send('Page.stopScreencast').catch(() => {});
  const r = await page.evaluate(mark => ({ log: window.KenoAudio ? window.KenoAudio.log().slice(mark) : [], st: window.KenoAudio ? window.KenoAudio.state() : null, aud: window.__aud, trace: window.__rec.trace, mk: window.__mk || { marks: {}, events: [] },
    impacts: window.__rec.impacts.map(({ node, ...x }) => x), lidVisible: window.__rec.lidVisible,
    meta: (() => { const P = window.KENO_AUDIO_PACKS || {}; const k = Object.keys(P).find(f => P[f] && P[f].meta); return k ? P[k].meta.sfx : null; })() }), mark);
  await page.close();
  let D = null;
  if (opt.marker) { const Ds = []; for (const fl of r.aud.flips || []) { const sh = shots.find(x => x.t >= fl.ts - 2 && (fl.on ? x.r > 180 && x.g < 90 : x.g > 180 && x.r < 90)); if (sh && sh.t - fl.ts < 200) Ds.push(sh.t - fl.ts); } D = Ds.length ? med(Ds) : null; }
  return { ...r, errors: pageErrors, D, stallIndex: opt.block ? opt.block.index : null, playAt };
}
// the heard onset of every played cue: the start's context time mapped to performance time + the file's onset
function heard(r) {
  const out = [];
  for (const rec of r.log.filter(x => x.status === 'played' && x.when != null)) {
    const s = r.aud.starts.find(q => !q.loop && Math.abs(q.when - rec.when) < 1e-6); if (!s) continue;
    const perf = s.pT != null ? s.pT + (s.when - s.cT) * 1000 : s.now + (s.when - s.cur) * 1000 + 1000 * (s.out || s.base);
    const file = rec.cue === 'HINGE' && rec.turbo ? 'sfx_08c_lid_hinge_turbo' : { CANNON: 'sfx_04_cannon', DRAWN: 'sfx_03_boat_land', HIT: 'sfx_05_boat_hit', HINGE: 'sfx_08a_lid_hinge', JINGLE: 'sfx_08b_coin_jingle' }[rec.cue];
    const onsetIn = r.meta && file && r.meta[file] ? (r.meta[file].onset_in_file_ms || 0) : 0;
    out.push({ cue: rec.cue, t0: rec.t0, onset: perf + onsetIn });
  }
  return out;
}
function sync(r) {
  const H2 = heard(r), res = { CANNON: [], HIT: [], DRAWN: [], HINGE: [], JINGLE: [], STALL: [] };
  const shots = H.byType(r.trace, 'shot-start'), lands = H.byType(r.trace, 'landing');
  H2.filter(h => h.cue === 'CANNON').forEach(h => { const s = shots.reduce((b, x) => (Math.abs(x.scheduledAt - h.t0) < Math.abs(b.scheduledAt - h.t0) ? x : b));
    const v = r.aud.slotOn.find(t => t >= s.scheduledAt - 40 && t <= s.scheduledAt + 120); if (v != null) res.CANNON.push(h.onset - v); });
  for (const cue of ['HIT', 'DRAWN']) H2.filter(h => h.cue === cue).forEach(h => { const l = lands.reduce((b, x) => (Math.abs(x.landingAt - h.t0) < Math.abs(b.landingAt - h.t0) ? x : b));
    const imp = r.impacts.find(i => i.cell === l.cellIndex && Math.abs(i.added - l.landingAt) < 60); if (!imp) return;
    // M3e: attached during a frame's animation-frame callbacks -> painted in THAT frame; attached in a task between frames -> the
    // first frame at or after it
    const a = r.aud.adds.find(x => x.at >= imp.added - 1 && x.at <= imp.added + 30),   // the same attach seen by this recorder's own observer (it runs after the harness's, which reads layout)
      f = a && a.frameTs != null ? a.frameTs : r.aud.frames.find(t => t >= imp.added);
    if (f != null) (r.stallIndex != null && l.drawIndex === r.stallIndex ? res.STALL : res[cue]).push(h.onset - f); });
  const lids = H.byType(r.trace, 'lid').sort((a, b) => a.at - b.at);
  // paired by time, not by order: the module may drop a hinge (spacing), and the i-th PLAYED hinge is then not the i-th lid
  H2.filter(h => h.cue === 'HINGE').forEach(h => { const l = lids.reduce((b, x) => (Math.abs(x.at - h.t0) < Math.abs(b.at - h.t0) ? x : b), lids[0]); const v = l && r.lidVisible[l.cellIndex]; if (v != null) res.HINGE.push(h.onset - v); });
  H2.filter(h => h.cue === 'JINGLE').forEach(h => { if (r.aud.coinsAt != null) res.JINGLE.push(h.onset - r.aud.coinsAt); });
  const iv = r.aud.frames.slice(1).map((t, i) => t - r.aud.frames[i]).filter(d => d > 0 && d < 100);
  res.frame = med(iv);   // the measured frame interval of this run
  return res;
}
try {
  // ---- STRUCTURE ----
  { const { page, pageErrors } = await open(H.gameUrl(H.SEEDS.lastHit), H.VIEWS.desktop);
    await H.sleep(1500);   // the page-load decode (module §7.6) has time to finish before the gesture
    const before = await page.evaluate(() => ({ ctx: window.__aud.ctxAt, st: window.KenoAudio.state(), music: document.getElementById('musicAB').textContent, n0: window.KenoAudio.log().length,
      aud: { played: window.KenoAudio.log().filter(x => x.status === 'played').length, runningStarts: window.__aud.starts.filter(s => s.st === 'running').length } }));
    await page.click(`#board .cell[data-index="2"]`);
    await page.waitForFunction(() => window.KenoAudio.state().data === 'ready', { timeout: 30000 }).catch(() => {});
    await H.sleep(600);
    const after = await page.evaluate(n0 => ({ ctx: window.__aud.ctxAt, st: window.KenoAudio.state(), first: window.KenoAudio.log().slice(n0).filter(x => ['PRESS', 'BREAK', 'LAND'].includes(x.cue)).map(x => ({ cue: x.cue, status: x.status })) }), before.n0);
    // M3f (module MODULE.md §7.6: the context is created at PAGE LOAD, suspended, and the pack decoded right after): the context may
    // exist before the first gesture, but it is suspended (or absent) and nothing is played or started on a running context before it
    const pre = before.aud;
    R.verdict(!pre.played && !pre.runningStarts && after.st.ctx === 'running' && after.st.data === 'ready' && after.st.packsLoaded.length === 1 && !pageErrors.length,
      'audio STRUCTURE: before the first gesture the context may exist (suspended, or running where the browser allows it) but is SILENT: no cue played, no source started on a running context; after it the context runs, exactly one data pack, decoded',
      `before: ctx ${before.st.ctx}, played cues ${pre.played}, sources started on a running context ${pre.runningStarts} · after: ctx ${after.st.ctx}, data ${after.st.data}, packs ${JSON.stringify(after.st.packsLoaded)} (${after.st.bedFormat}, ${after.st.bedFormatWhy})`);
    R.verdict(after.first.length > 0 && after.first.every(x => x.status === 'played'), 'audio FIRST TAP: the first tap\'s own tick (PRESS, and the pick\'s break + land) is heard, not dropped while the context resumes',
      JSON.stringify(after.first));
    const mark = await page.evaluate(() => window.KenoAudio.log().length);
    for (const id of ['inc', 'dec']) await page.evaluate(i => document.getElementById(i).click(), id);
    await page.evaluate(() => { const m = document.getElementById('mute'); m.click(); });
    const muted = await page.evaluate(() => window.KenoAudio.isMuted());
    await page.evaluate(() => document.getElementById('mute').click());
    await H.sleep(300);
    const silent = await page.evaluate(m => window.KenoAudio.log().slice(m).filter(x => x.cue), mark);
    R.verdict(!silent.length && muted, 'audio RULING: wager - / + and sound-on make no cue; the mute button mutes the module', `cue records after bet -, bet +, mute, unmute: ${silent.length} · muted after the mute tap ${muted}`);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await H.sleep(400);
    const red = await page.evaluate(() => window.KenoAudio.state().reduced);
    R.verdict(red === true, 'audio STRUCTURE: setReduced follows js/rm.js (an OS flip at idle)', `module reduced ${red}`);
    await page.evaluate(() => document.getElementById('musicAB').click()); await H.sleep(200);
    const m1 = await page.evaluate(() => ({ label: document.getElementById('musicAB').textContent, track: window.KenoAudio.getMusic() }));
    await page.close();
    // reload in the SAME profile without clearing storage: the choice must survive; then ?music=a wins for one load
    const p2 = await browser.newPage(); await p2.setViewport(H.VIEWS.desktop); await p2.goto(H.gameUrl(H.SEEDS.lastHit), { waitUntil: 'load' }); await H.sleep(800);
    const m2 = await p2.evaluate(() => ({ label: document.getElementById('musicAB').textContent, track: window.KenoAudio.getMusic(), visible: !!document.getElementById('musicAB').getClientRects().length }));
    await p2.goto(H.gameUrl(H.SEEDS.lastHit, '&music=a'), { waitUntil: 'load' }); await H.sleep(800);
    const m3 = await p2.evaluate(() => ({ label: document.getElementById('musicAB').textContent, track: window.KenoAudio.getMusic() }));
    await p2.close();
    const lc = x => String(x).toLowerCase();
    R.verdict(before.music === 'MUSIC A' && lc(m1.track) === 'b' && m1.label === 'MUSIC B' && lc(m2.track) === 'b' && m2.label === 'MUSIC B' && m2.visible && lc(m3.track) === 'a' && m3.label === 'MUSIC A',
      'audio MUSIC A/B test switch: default A; a tap makes B; B survives a reload; ?music=a wins for one load', `default "${before.music}" · after tap ${JSON.stringify(m1)} · reload ${JSON.stringify(m2)} · ?music=a ${JSON.stringify(m3)}`); }
  // ---- RULINGS + COUNT ----
  const counts = {};
  for (const [label, seed, opt] of [['normal won', H.SEEDS.lastHit, {}], ['normal no-win', H.SEEDS.noWin, {}], ['normal 0-hit', NO_PAY, {}], ['TURBO won', H.SEEDS.lastHit, { turbo: true }], ['RUSTIG (reduced motion) won', H.SEEDS.lastHit, { rm: true }]]) {
    const r = await round(H.gameUrl(seed), H.VIEWS.desktop, opt), m = cues(r.log), set = JSON.parse(H.byType(r.trace, 'round-settled')[0].record);
    const hits = set.hits, drawnNot = set.drawn.filter(x => !set.picks.includes(x)).length, won = BigInt(set.payout) >= BigInt(set.wager) && BigInt(set.payout) > 0n;
    counts[label] = { m, hits, drawnNot, won, errors: r.errors };
    const jPlayed = n(m, 'JINGLE');
    R.verdict(won ? jPlayed === 1 : (jPlayed === 0 && !Object.keys(m).some(k => k.startsWith('JINGLE'))), `audio RULING ${label}: the win jingle only behind the real win gate (payout >= wager), once per round`,
      `payout ${set.payout} / wager ${set.wager} (won ${won}) · JINGLE records ${JSON.stringify(Object.fromEntries(Object.entries(m).filter(([k]) => k.startsWith('JINGLE'))))}`);
    const want = { CANNON: 10, DRAWN: drawnNot, HIT: hits, CHEST: hits, HINGE: won ? hits : 0, JINGLE: won ? 1 : 0, ...(label.startsWith('TURBO') ? { SINK: hits } : {}) };
    if (label.startsWith('RUSTIG')) {
      const ok = n(m, 'CANNON') === 10 && n(m, 'HIT') === hits && n(m, 'CHEST') === hits && n(m, 'DRAWN') === drawnNot && n(m, 'HINGE') === hits && n(m, 'JINGLE') === 1 && n(m, 'SINK', 'silent-rm') === hits && !n(m, 'SINK');
      R.verdict(ok && !r.errors.length, 'audio RULING RUSTIG: boom, impact + chest on the highlight, hinge + one jingle per round, no sink (tick-only pick rule: see the gesture line)', JSON.stringify(m));
    } else {
      const bad = Object.entries(want).filter(([c, v]) => n(m, c) !== v).map(([c, v]) => `${c} played ${n(m, c)} of ${v}`);
      R.verdict(!bad.length && !r.errors.length, `audio COUNT ${label}: the cue set per round (§2.2 FIXED: the same count in turbo)`, `${bad.length ? 'SHORT: ' + bad.join(', ') + ' · ' : ''}${JSON.stringify(m)}`);
    }
  }
  { const r = await round(H.snapUrl('s10-m2b-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`), H.VIEWS.desktop), m = cues(r.log);
    R.verdict(n(m, 'CANNON') === 10 && n(m, 'JINGLE') === 1, '[control] audio COUNT on the M2b build (no sound module wired: no cue record) (must FAIL)', JSON.stringify(m), true); }
  // M3f (verotty m-2): the frame clock runs only during a round: 0 frameTick requests from the page load to PLAY, some during the
  // round, 0 from 300 ms after the round settles to the end of the capture (1.2 s)
  const frameClockLine = (r, lab) => { const settledAt = (H.byType(r.trace, 'round-settled')[0] || {}).at ?? Infinity, ft = r.aud.ft || [];
    const pre = ft.filter(t => t < r.playAt).length, during = ft.filter(t => t >= r.playAt && t <= settledAt).length, post = ft.filter(t => t > settledAt + 300).length;
    return { ok: pre === 0 && during > 0 && post === 0, text: `${lab}: frameTick requests before PLAY ${pre} · during the round ${during} · from 300 ms after the settle ${post}` }; };
  { const r = await round(H.gameUrl(H.SEEDS.lastHit), H.VIEWS.desktop), a = frameClockLine(r, 'M3f');
    R.verdict(a.ok, 'FRAME CLOCK at rest: the game runs no frame loop outside a round (0 before PLAY and after the settle, running during it)', a.text); }
  { const r = await round(H.snapUrl('s10-m3e-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`), H.VIEWS.desktop), a = frameClockLine(r, 'M3e build');
    R.verdict(a.ok, '[control] FRAME CLOCK at rest on the M3e build (an always-on frame loop) (must FAIL)', a.text, true); }
  // gesture rule: one PRESS per tile tap; QUICK = one set; CLEAR = one boat-sink; under RUSTIG a pick ticks only
  { const { page } = await open(H.gameUrl(H.SEEDS.lastHit), H.VIEWS.desktop);
    await page.click('#board .cell[data-index="0"]'); await page.waitForFunction(() => window.KenoAudio.state().data === 'ready', { timeout: 30000 }).catch(() => {}); await H.sleep(900);
    const m0 = await page.evaluate(() => window.KenoAudio.log().length);
    await page.evaluate(() => document.getElementById('quick').click()); await H.sleep(900);
    const q = await page.evaluate(m => window.KenoAudio.log().slice(m).filter(x => x.cue), m0);
    const m1 = await page.evaluate(() => window.KenoAudio.log().length);
    await page.evaluate(() => document.getElementById('clear').click()); await H.sleep(900);
    const c = await page.evaluate(m => window.KenoAudio.log().slice(m).filter(x => x.cue), m1);
    await page.close();
    const k = a => a.reduce((o, x) => (o[x.cue] = (o[x.cue] || 0) + 1, o), {});
    R.verdict((k(q).PRESS || 0) === 1 && (k(q).BREAK || 0) === 1 && (k(q).LAND || 0) === 1 && (k(c).UNPICK || 0) === 1 && !k(c).PRESS,
      'audio RULING gestures: QUICK = one PRESS + one break + one land (never per tile); CLEAR = one boat-sink', `QUICK cue records ${JSON.stringify(k(q))} · CLEAR ${JSON.stringify(k(c))}`); }
  // ---- SYNC (real clock) · S11 round 4 (verotty M3): RE-BASED ----
  // HIT / DRAWN / CHEST / SINK: paired by k (the game's DEV 'cue-handover' trace; the M3g control, which has none, by draw order) and
  // measured against the PRESENTED FIRST VISIBLE picture: Element Timing renderTime of a marker painted in the frame that first shows the
  // event (the landing = the first non-blank splash pixels, read after all of the frame's callbacks; the chest = .chA opacity > 0.01;
  // the wreck = the strip at frame 3). Verdict: never earlier than ONE frame, and at most 60 ms + 1 frame (the absolute committed cap,
  // 1x). HINGE: paired by lid ORDER against the recorder's lid poll (frame + one frame), one frame of tolerance each side. CANNON and
  // JINGLE keep the S9 window -15 .. +30 on the frame model; CANNON at forced 60 Hz is a KNOWN PRE-EXISTING failure (the cannon's
  // hand-over was never changed in S11), reported with the M3g numbers alongside and never counted as a pass.
  const FILE = { HIT: 'sfx_05_boat_hit', DRAWN: 'sfx_03_boat_land', CHEST: 'sfx_07_chest_surface', SINK: 'sfx_06_boat_sink' };
  const heardOf = (r, rec) => { const s = r.aud.starts.find(q => !q.loop && Math.abs(q.when - rec.when) < 1e-6); if (!s) return null;
    const file = FILE[rec.cue] || { CANNON: 'sfx_04_cannon', HINGE: rec.turbo ? 'sfx_08c_lid_hinge_turbo' : 'sfx_08a_lid_hinge', JINGLE: 'sfx_08b_coin_jingle' }[rec.cue];
    const onsetIn = r.meta && file && r.meta[file] ? (r.meta[file].onset_in_file_ms || 0) : 0;
    return (s.pT != null ? s.pT + (s.when - s.cT) * 1000 : s.now + (s.when - s.cur) * 1000 + 1000 * (s.out || s.base)) + onsetIn; };
  function visSamples(r, control) {
    const out = [], faults = [], lands = H.byType(r.trace, 'landing').sort((a, b) => a.drawIndex - b.drawIndex), cellOfK = k => (lands.find(l => l.drawIndex === k) || {}).cellIndex;
    const ho = H.byType(r.trace, 'cue-handover').sort((a, b) => a.handedAt - b.handedAt);
    for (const group of [['HIT', 'DRAWN'], ['CHEST'], ['SINK']]) {
      const recs = r.log.filter(x => group.includes(x.cue) && x.at != null && x.status !== 'cancelled').sort((a, b) => a.at - b.at);
      let ks;
      if (!control) { const h = ho.filter(x => group.includes(x.cue)); if (h.length !== recs.length) { faults.push(`${group.join('/')}: ${recs.length} records vs ${h.length} hand-over traces`); continue; } ks = h.map(x => x.k); }
      else { ks = group[0] === 'HIT' ? lands.map(l => l.drawIndex) : lands.filter(l => l.hit).map(l => l.drawIndex); if (ks.length !== recs.length) { faults.push(`${group.join('/')}: ${recs.length} records vs ${ks.length} events`); continue; } }
      recs.forEach((rec, i) => { if (rec.status !== 'played') return; const k = ks[i], kind = group[0] === 'HIT' ? 'land' : group[0].toLowerCase();
        const e = (r.mk.events || []).find(x => x.kind === kind && x.cell === cellOfK(k)), t = e && r.mk.marks[e.id], hd = heardOf(r, rec);
        if (t == null || hd == null) { out.push({ k, cue: rec.cue, d: null }); return; }
        out.push({ k, cue: rec.cue, d: hd - t }); });
    }
    return { out, faults };
  }
  function oldSync(r) {   // CANNON (rig slot rising edge), HINGE (lid ORDER), JINGLE (coins), on the frame model + one frame
    const H2 = r.log.filter(x => x.status === 'played' && x.when != null).map(rec => ({ cue: rec.cue, t0: rec.t0, onset: heardOf(r, rec) })).filter(h => h.onset != null);
    const res = { CANNON: [], HINGE: [], JINGLE: [] }, shots = H.byType(r.trace, 'shot-start');
    H2.filter(h => h.cue === 'CANNON').forEach(h => { const s = shots.reduce((b, x) => (Math.abs(x.scheduledAt - h.t0) < Math.abs(b.scheduledAt - h.t0) ? x : b));
      const v = r.aud.slotOn.find(t => t >= s.scheduledAt - 40 && t <= s.scheduledAt + 120); if (v != null) res.CANNON.push(h.onset - v); });
    const lids = H.byType(r.trace, 'lid').sort((a, b) => a.at - b.at), hinges = H2.filter(h => h.cue === 'HINGE').sort((a, b) => a.onset - b.onset);
    hinges.forEach((h, i) => { const l = lids[i], v = l && r.lidVisible[l.cellIndex]; if (v != null) res.HINGE.push(h.onset - v); });
    H2.filter(h => h.cue === 'JINGLE').forEach(h => { if (r.aud.coinsAt != null) res.JINGLE.push(h.onset - r.aud.coinsAt); });
    const iv = r.aud.frames.slice(1).map((t, i) => t - r.aud.frames[i]).filter(d => d > 0 && d < 100); res.frame = med(iv);
    return res;
  }
  const runSet = async (url, opt, n, control = false) => { const V = { land: [], cs: [], undated: 0 }, O = { CANNON: [], HINGE: [], JINGLE: [] }, fr = [], faults = [], stalled = [];
    for (let i = 0; i < n; i++) { const r = await round(url, H.VIEWS.desktop, opt), v = visSamples(r, control), o = oldSync(r); fr.push(o.frame); faults.push(...v.faults);
      v.out.forEach(x => { if (x.d == null) { V.undated++; return; } (x.cue === 'HIT' || x.cue === 'DRAWN' ? V.land : V.cs).push(x.d); if (opt.block && x.k === opt.block.index && (x.cue === 'HIT' || x.cue === 'DRAWN')) stalled.push(x.d); });
      for (const c in O) O[c].push(...o[c].map(x => x - o.frame)); }
    return { V, O, F: Math.max(...fr), faults, stalled }; };
  const stat = d => d.length ? `n ${d.length} · min ${r1(Math.min(...d))} · median ${r1(med(d))} · max ${r1(Math.max(...d))} ms` : 'n 0';
  const m3gUrl = H.snapUrl('s10-m3g-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`);
  for (const [rate, ropt] of [['default rate', {}], ['forced 60 Hz', { force60: true }]]) for (const [label, opt] of [['normal', {}], ['TURBO', { turbo: true }]]) {
    const { V, O, F, faults } = await runSet(H.gameUrl(H.SEEDS.lastHit), { ...opt, ...ropt }, 2);
    if (faults.length) R.fault(`audio SYNC ${rate} ${label}`, faults.join(' | '));
    const cap = 60 + F;
    for (const [name, d] of [['landing (HIT, DRAWN)', V.land], ['chest + wreck (CHEST, SINK)', V.cs]]) {
      if (!d.length) { R.fault(`audio SYNC ${rate} ${label} ${name}`, 'no sound could be paired with a presented first visible picture'); continue; }
      R.verdict(d.every(x => x >= -F && x <= cap), `audio SYNC [${rate}, frame ${r1(F)} ms] ${label} ${name}: heard onset - PRESENTED FIRST VISIBLE picture (paired by k) within -1 frame .. +${r1(cap)} ms (60 ms + 1 frame)`, stat(d) + (V.undated ? ` · ${V.undated} not dated (NOT MEASURED)` : ''));
    }
    if (V.undated) R.skip(`audio SYNC ${rate} ${label}: ${V.undated} sound(s)`, 'no presented first visible picture');
    const hl = O.HINGE; if (!hl.length) R.fault(`audio SYNC ${rate} ${label} HINGE`, 'no hinge paired with a lid');
    else R.verdict(hl.every(x => x >= -15 - F && x <= 30 + F), `audio SYNC [${rate}, frame ${r1(F)} ms] ${label} HINGE (paired by lid ORDER, frame model): within ${r1(-15 - F)} .. +${r1(30 + F)} ms`, stat(hl));
    const jl = O.JINGLE; if (!jl.length) R.fault(`audio SYNC ${rate} ${label} JINGLE`, 'no jingle paired');
    else R.verdict(jl.every(x => x >= -15 && x <= 30), `audio SYNC [${rate}, frame ${r1(F)} ms] ${label} JINGLE (frame model): within -15 .. +30 ms`, stat(jl));
    let cn = O.CANNON.slice(), mc = [];
    for (let i = 0; cn.length < 4 && i < 3; i++) cn = cn.concat((await runSet(H.gameUrl(H.SEEDS.lastHit), { ...opt, ...ropt }, 1)).O.CANNON);   // G2: n >= 4
    for (let i = 0; mc.length < 4 && i < 5; i++) mc = mc.concat((await runSet(m3gUrl, { ...opt, ...ropt }, 1, true)).O.CANNON);
    if (!cn.length) R.fault(`audio SYNC ${rate} ${label} CANNON`, 'no cannon paired');
    else R.knownBound(cn.every(x => x >= -15 && x <= 30), `audio SYNC [${rate}, frame ${r1(F)} ms] ${label} CANNON (frame model): within -15 .. +30 ms`, `${stat(cn)} · M3g build of record, same instrument: ${stat(mc)}`, cn, mc, F, true);
  }
  // a 150 ms main-thread stall from 120 ms (and, INFO before S11, 20 ms) before landing #8 is due: the stalled landing's sound, paired by k,
  // against its presented first visible splash: never earlier than one frame
  for (const before of [120, 20]) {
    const { F, stalled, faults } = await runSet(H.gameUrl(H.SEEDS.lastHit), { block: { ms: 150, before, index: 8 } }, 2);
    if (faults.length) R.fault(`audio SYNC STALL -${before}`, faults.join(' | '));
    R.verdict(stalled.length > 0 && stalled.every(x => x >= -F), `audio SYNC STALL [default rate, frame ${r1(F)} ms]: a 150 ms stall from ${before} ms before landing #8: its sound (paired by k) is never earlier than its presented first visible splash by more than one frame`, stalled.length ? stat(stalled) : 'no stalled landing dated');
  }
  // must-fail control: the M3g build (hand-over ahead) with the same stall from 20 ms before landing #8
  { const { F, stalled } = await runSet(m3gUrl, { block: { ms: 150, before: 20, index: 8 } }, 2, true);
    R.verdict(stalled.length > 0 && stalled.every(x => x >= -F), `[control] audio SYNC STALL on the M3g build (150 ms stall from 20 ms before landing #8, frame ${r1(F)} ms): never earlier than one frame (must FAIL)`, stalled.length ? stat(stalled) : 'no stalled landing dated', true); }
  // ---- PAGE LOAD at phone 4x (module §7.6 moved the AudioContext + the pack decode to page load): every long task (> 50 ms) from the
  // navigation to 3 s after the load event, attributed through its long animation frame. INFO (the coordinator decides on deferring).
  for (const pass of ['first load in this browser', 'second load (cached pack)']) {
    const page = await browser.newPage(); await page.setViewport(H.VIEWS.phone393);
    await page.evaluateOnNewDocument(() => { window.__lt = []; window.__lf = [];
      new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push({ s: e.startTime, d: e.duration }))).observe({ type: 'longtask', buffered: true });
      new PerformanceObserver(l => l.getEntries().forEach(e => window.__lf.push({ s: e.startTime, d: e.duration, sc: (e.scripts || []).map(x => `${x.sourceFunctionName || x.invoker}@${String(x.sourceURL || '').split('/').pop()}:${Math.round(x.duration)}`).slice(0, 3) }))).observe({ type: 'long-animation-frame', buffered: true }); });
    const cdp = await page.target().createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(H.gameUrl(H.SEEDS.lastHit), { waitUntil: 'load' }); await H.sleep(3000);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const r = await page.evaluate(() => ({ lt: window.__lt, lf: window.__lf, data: window.KenoAudio ? window.KenoAudio.state().data : null, ctx: window.KenoAudio ? window.KenoAudio.state().ctx : null })); await page.close();
    const list = r.lt.filter(t => t.d > 50).map(t => { const f = r.lf.find(e => t.s >= e.s - 1 && t.s <= e.s + e.d); return `+${Math.round(t.s)}: ${Math.round(t.d)} ms [${f && f.sc.length ? f.sc.join(' ') : 'no script over 5 ms'}]`; });
    R.info(`PAGE LOAD phone393 4x, ${pass}: ${list.length} long task(s) over 50 ms${list.length ? ': ' + list.join(' · ') : ''} · after 3 s: sound data ${r.data}, context ${r.ctx}`);
  }
  // ---- MAIN THREAD after the first gesture ----
  // S11 round 4: the phone 4x press line is a KNOWN PRE-EXISTING failure (board-fx.js pointerdown, untouched in S11): the M3g number alongside
  async function pressWorst(url) { const { page } = await open(url, H.VIEWS.phone393); await H.sleep(1500);
    const cdp = await page.target().createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); const t0 = await page.evaluate(() => performance.now());
    const bx = await (await page.$('#board .cell[data-index="2"]')).boundingBox(); await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await page.mouse.down(); await H.sleep(90); await page.mouse.up();
    await page.waitForFunction(() => window.KenoAudio.state().data !== 'loading', { timeout: 60000 }).catch(() => {}); await H.sleep(1200); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const L = await page.evaluate(t0 => window.__aud.loaf.filter(e => e.s + e.d >= t0).map(e => e.d), t0); await page.close(); return Math.max(0, ...L.filter(d => d > 50)); }
  async function m3gPress() { const { page } = await open(H.snapUrl('s10-m3g-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`), H.VIEWS.phone393); await H.sleep(1500);
    const cdp = await page.target().createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); const t0 = await page.evaluate(() => performance.now());
    const bx = await (await page.$('#board .cell[data-index="2"]')).boundingBox(); await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await page.mouse.down(); await H.sleep(90); await page.mouse.up();
    await page.waitForFunction(() => window.KenoAudio.state().data !== 'loading', { timeout: 60000 }).catch(() => {}); await H.sleep(1200); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const L = await page.evaluate(t0 => window.__aud.loaf.filter(e => e.s + e.d >= t0 && e.d > 50).map(e => Math.round(e.d)), t0); await page.close(); return L.length ? `long frames ${L.join(', ')} ms` : 'none'; }
  const PRESS_MS = 90;
  for (const [vname, vp, rate] of [['desktop 1x', H.VIEWS.desktop, 1], ['phone393 4x', H.VIEWS.phone393, 4]]) for (const press of [true, false]) {
    const { page } = await open(H.gameUrl(H.SEEDS.lastHit), vp); await H.sleep(1500);
    const cdp = await page.target().createCDPSession(); if (rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    const t0 = await page.evaluate(() => performance.now());
    if (press) { const bx = await (await page.$('#board .cell[data-index="2"]')).boundingBox(); await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2);
      await page.mouse.down(); await H.sleep(PRESS_MS); await page.mouse.up(); }
    else await page.click('#board .cell[data-index="2"]');
    await page.waitForFunction(() => window.KenoAudio.state().data !== 'loading', { timeout: 60000 }).catch(() => {});
    await H.sleep(1200);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const L = await page.evaluate(t0 => window.__aud.loaf.filter(e => e.s + e.d >= t0).map(e => ({ at: Math.round(e.s - t0), d: Math.round(e.d), sc: e.sc })), t0);
    await page.close();
    const long = L.filter(e => e.d > 50);
    const txt = long.length ? long.map(e => `+${e.at}: ${e.d} ms [${e.sc.join(' ') || 'no script over 5 ms'}]`).join(' · ') : `none (${L.length} frames over 50 ms: 0)`;
    if (press && rate > 1) { const liveW = [Math.max(0, ...long.map(e => e.d))], m3W = [];
      for (let i = 0; i < 3; i++) liveW.push(await pressWorst(H.gameUrl(H.SEEDS.lastHit)));
      for (let i = 0; i < 4; i++) m3W.push(await pressWorst(H.snapUrl('s10-m3g-snapshot', `?serverSeeds=${H.SEEDS.lastHit}&clientSeed=int-c1`)));
      R.knownBound(!long.length && liveW.every(x => x <= 50), `audio MAIN THREAD ${vname}, realistic press (pointerdown -> ${PRESS_MS} ms -> pointerup): no long animation frame > 50 ms from the first gesture until the pack is decoded`,
        `${txt} · worst long frame per press, live ${liveW.map(Math.round).join(', ')} ms · M3g ${m3W.map(Math.round).join(', ')} ms`, liveW, m3W, 16.7, false); }   // one 60 Hz frame (the 4x phone class)
    else if (press) R.verdict(!long.length, `audio MAIN THREAD ${vname}, realistic press (pointerdown -> ${PRESS_MS} ms -> pointerup): no long animation frame > 50 ms from the first gesture until the pack is decoded`, txt);
    else R.info(`audio MAIN THREAD ${vname}, instant click (down + up in one task): ${long.length ? 'long frames ' : ''}${txt}`);
  }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); H.stopServer(); H.stopSnapServer(); }
await H.sleep(5000);
const cpu1 = H.cpu(), cpuOk = cpu0 < 60 && cpu1 < 60;
R.out.forEach(l => console.log(l));
console.log(`server: ${server} · CPU before ${cpu0} % after ${cpu1} % -> timing ${cpuOk ? 'COUNTS' : 'DOES NOT COUNT (box busy)'} · headless Chrome, its output device is a fake one`);
console.log(R.notRun.length ? 'NOT MEASURED (never counted as a pass): ' + R.notRun.join(' · ') : 'NOT MEASURED: none');
if (KNOWN.length) console.log(`KNOWN PRE-EXISTING, NOT A PASS (${KNOWN.length}): ${KNOWN.join(' · ')}`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : cpuOk ? `RESULT PASS on every other line (the must-fail controls fail)${KNOWN.length ? ` · ${KNOWN.length} KNOWN PRE-EXISTING line(s), not a pass` : ''}` : 'RESULT INVALID (CPU): timing not counted');
process.exit(R.fails ? 1 : cpuOk ? 0 : 2);

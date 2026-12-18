// S11 T3 / F2-F4 / round 3 (M1, m2, m4) · SOUND vs the PRESENTED FIRST VISIBLE picture under main-thread stalls, same box.
// ROUND 3: the landing is dated by its FIRST VISIBLE SPLASH (the gate's own pixel poll of the impact canvas: any pixel alpha >= 3/255;
//   the poll runs in a ResizeObserver callback: after all of the frame's animation-frame callbacks, so it sees the rig's draw of THAT frame);
//   POST-COMMIT stalls, timed from the ACTUAL landing (the landing trace, fired inside the landing frame): +4 ms (after the landing
//   frame, before the first visible splash), +120 ms (the chest's time reached, not yet visible) and +130 ms (verotty's "sink-20");
//   the late bound is DERIVED per sample (m4): (sound given - first visible frame) + max(PRESENT_MS + 10, output latency) + 2 frames;
//   a SECOND CLOCK: the long-animation-frame presentationTime of the marker's frame where that frame was long (compared, INFO).
//   Controls on the new cases: the M3g build AND the s11-t2 build (committed variant) must FAIL "early <= one frame".
// ROUND 4 (verotty M3): a stall INSIDE the landing task (the landing trace listener blocks synchronously: 400 / 650 / 800 ms, hit 8,
//   before the chest / wreck animations exist); REDUCED-MOTION cases (markers: the tile highlight .rmhl and the chest crossfade
//   .swp > .grpC, computed opacity > 0.01; no stall, a 150 / 300 ms stall inside the landing task, a 150 ms stall 20 ms after it);
//   ABSOLUTE lag caps as the verdict: no stall <= 60 ms + 1 frame at 1x, <= 90 ms at 4x; a stall case <= the measured STALL OVERLAP
//   (the part of the stall between the first visible frame and the hand-over) + that cap. The per-sample derived bound stays as INFO.
//   The recorder paints a 1 px change every frame (else a static page skips presentations and Element Timing dates markers late), and
//   only counts splash pixels while the pooled impact canvas still sits in its own cell.
//   Every sound that could not be dated (a wreck the stall covers whole: after it the animation has ended, and the compositor may have
//   shown it during the stall) is listed under NOT MEASURED, never counted. Controls on the new cases: M3g and s11-t4.
// ROUND 5 (orchestrator cap ruling 2026-09-29 + verotty G1): caps = 1x: no stall <= 60 ms + 1 frame, a stall case <= overlap + 60 + 1 frame;
//   4x: no stall <= 125 ms, a stall case <= overlap + 125 ms, for EVERY committed cue. The OVERLAP is taken from the PRESENTATION time (the
//   part of any stall of the round between the presented picture and the hand-over), and EVERY sound of a stall case is judged (a sound
//   held by another shot's stall counts). A sound whose picture was dated on the first frame after a stall may have been shown DURING
//   the stall (the compositor): for the late check it is dated at the stall start (conservative). MUST-FAIL LATE CONTROL 'late': the live
//   tree served with PRESENT_MS 200 (request interception); its lag lines must go red. DROPS (module spacing drops + the game's yields)
//   are counted per case against the M3g build: t6 per round <= M3g per round + DROP_MARGIN (a verdict).
// Variants: T3_BUILD=t6 (the live tree) | adaptive | late | m3g | s11t2 | s11t4 | s11t5; default t6,late,m3g.
// Tim 2026-09-29: a slightly LATE impact sound is preferred over one clearly BEFORE the picture. The real game, desktop 1440, normal
// motion, seeded round (H.SEEDS.lastHit: shots 0-6 drawn, 7-9 hits).
//  DISPLAY CLOCK (independent of the game and of any frame model): at the moment a visual event is drawn, the recorder paints a tiny
//    marker element with an `elementtiming` attribute IN THE SAME FRAME; Chrome's Element Timing reports that frame's PRESENTATION time
//    (renderTime; checked S11: about 14 ms after the frame start, and a frame blocked 150 ms presents 150 ms later, equal to its
//    long-animation-frame presentationTime). Events: the landing = the frame that attaches the impact surface (MutationObserver, inside
//    that frame's callbacks); the chest = the first frame whose rAF sees the chest's A layer opacity > 0.01; the wreck = the first frame
//    whose rAF sees the wreck strip at frame 3 (the SINK cue's event). The rAF poll cannot run during a stall, so a chest / wreck that
//    runs on the compositor through a stall is dated LATER than it shows: that makes the early check stricter, never looser.
//  SOUND: the heard onset = the source's start time mapped through AudioContext.getOutputTimestamp, plus the file's onset.
//  d = heard - presented (negative = the sound LEADS = early). Per sample the hand-over mode the game used (its DEV trace
//    'cue-handover': jit | committed, and why).
//  CASES: no stall; a 150 ms main-thread stall at -20 / -10 / 0 / +10 ms from the scheduled landing of shots 2, 5, 8; FIRST STALL AFTER
//    CALM: one stall at -20 ms before shot 6 (all earlier shots drawn); CHEST STALL: one stall 20 ms before the chest of shot 9 is due.
//    Each at CPU 1x and 4x (CDP throttling).
//  VERDICTS (early <= ONE frame is not loosened): committed variant, every sample; adaptive variant, every sample handed COMMITTED and
//    every JIT sample in the no-stall case. An adaptive JIT sample whose stall began AFTER its hand-over is the known limit ("first
//    stall after calm"): reported as INFO with its lead, never counted as a pass.
//  LAG (F4, round 3 m4; verdicts): on-time path (jit) <= 30 ms (the S9 window); committed path: the DERIVED per-sample bound (see
//    measure / bound below), which also covers LATE BY DESIGN (a stall between the first visible frame and the hand-over is inside
//    handedAt). MUST-FAIL CONTROLS: the M3g build and the s11-t2 build must fail "early <= one frame" on the post-commit cases.
// Timing counts only with CPU < 60 % before AND after (else RESULT INVALID, exit 2). Run from swoob-keno/:  node _s11-t3-stall-check.mjs
// Env: KENO_PORT (S11: 5342), T3_ROUNDS (default 3; the calm case uses +2); debug slices only: T3_RATES=1|4, T3_BUILD=adaptive|committed|m3g.
import * as H from './_s10-game-harness.mjs';

const R = H.reporter();
const cpu0 = H.cpu();
const server = await H.ensureServer();
await H.ensureSnapServer();
const { browser, close } = await H.launch('t3');
const ROUNDS = +(process.env.T3_ROUNDS || 3), CONTROL_ROUNDS = +(process.env.T3_CONTROL_ROUNDS || 2), STALL_MS = 150;
const CAP = { 1: 60, 4: 90 }, JIT_CAP = 30;
const r1 = x => Math.round(x * 10) / 10;
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)] : NaN; };
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };

const REC = (opt) => {
  const A = window.__t3 = { starts: [], frames: [], marks: {}, events: [], blocks: [] };
  const o = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when, ...rest) {
    try { const c = this.context, ts = c.getOutputTimestamp ? c.getOutputTimestamp() : null;
      A.starts.push({ when: when == null ? c.currentTime : when, loop: this.loop, cur: c.currentTime, now: performance.now(), pT: ts && ts.performanceTime > 0 ? ts.performanceTime : null, cT: ts && ts.contextTime > 0 ? ts.contextTime : null, out: c.outputLatency || 0, base: c.baseLatency || 0 }); } catch (e) { /* never break the page */ }
    return o.call(this, when, ...rest);
  };
  new PerformanceObserver(l => l.getEntries().forEach(e => { A.marks[e.identifier] = e.renderTime || e.loadTime; })).observe({ type: 'element', buffered: true });
  let n = 0, curTs = 0;
  const mark = (kind, cell) => { const id = `${kind}-${cell}-${++n}`, d = document.createElement('div'); d.setAttribute('elementtiming', id); d.textContent = 'x';
    d.style.cssText = `position:fixed;left:${n % 40}px;bottom:0;font:8px monospace;color:#f0f;z-index:2147483647;pointer-events:none`; document.body.appendChild(d);
    A.events.push({ kind, cell, id, at: performance.now(), frameTs: curTs }); };
  const cellOf = el => { const c = el && el.closest && el.closest('.cell'); return c ? +c.dataset.index : null; };
  A.loaf = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => A.loaf.push({ s: e.startTime, d: e.duration, pres: e.presentationTime || null }))).observe({ type: 'long-animation-frame', buffered: false }); } catch (e) { /* none */ }
  const pending = [];   // rig impact canvases attached, splash not yet visible
  // the splash pixel poll runs in a ResizeObserver callback: after EVERY animation-frame callback of the frame (the rig draws in its own),
  // before paint; a marker added here is painted in this same frame. (A poll inside our own rAF could run before the rig's draw and date
  // the splash a frame late, or a whole stall late when a stall follows that frame: the round-3 first run read one splash 110 ms "late".)
  let flip = false; const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none;contain:strict';
  new ResizeObserver(() => { for (let j = pending.length - 1; j >= 0; j--) { const { cv, cell } = pending[j];
    if (cellOf(cv.parentNode) !== cell) { pending.splice(j, 1); continue; }   // round 4: the pooled canvas left this cell (released / lent to the next landing)
    if (!cv.isConnected || !cv.width || !cv.height) continue;
    let px; try { px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; } catch (e) { pending.splice(j, 1); continue; }
    for (let i = 3; i < px.length; i += 4) if (px[i] >= 3) { pending.splice(j, 1); mark('land', cell); break; } }
    if (opt && opt.rm) for (const c of document.querySelectorAll('#board .cell.hit, #board .cell.drawn')) { const i = +c.dataset.index;   // reduced motion
      if (!seenRM.land.has(i)) { const h = c.querySelector('.rmhl:not(.rmhl2)'); if (h) { const cs = getComputedStyle(h); if (cs.visibility !== 'hidden' && +cs.opacity > 0.01) { seenRM.land.add(i); mark('land', i); } } }
      if (c.classList.contains('hit') && !seenRM.chest.has(i)) { const g = c.querySelector('.swp > .grpC'); if (g) { const cs = getComputedStyle(g); if (cs.visibility !== 'hidden' && +cs.opacity > 0.01) { seenRM.chest.add(i); mark('chest', i); } } } } }).observe(probe);
  const seenRM = { land: new Set(), chest: new Set() };
  // round 4: a 1 px VISIBLE change every frame, so Chrome presents every frame (a static page, e.g. reduced motion with the ambient
  // off, skipped presentations and Element Timing then reported a marker at a LATER presentation: +300..690 ms)
  const beat = document.createElement('div'); beat.style.cssText = 'position:fixed;right:0;top:0;width:1px;height:1px;z-index:2147483647;pointer-events:none;background:#010101';
  document.addEventListener('DOMContentLoaded', () => { document.documentElement.appendChild(probe); document.body.appendChild(beat); });
  const mo = new MutationObserver(l => { for (const m of l) m.addedNodes.forEach(nd => { if (nd.nodeType !== 1 || !nd.classList) return;
    if (nd.classList.contains('rig-impact')) { const cell = cellOf(nd.parentNode) ?? cellOf(nd); mark('attach', cell); pending.push({ cv: nd, cell }); }
    else if (nd.classList.contains('cannon-splash')) mark('land', null); }); });
  document.addEventListener('DOMContentLoaded', () => mo.observe(document.body, { childList: true, subtree: true }));
  const seen = { chest: new Set(), sink: new Set() };
  const tick = ts => { curTs = ts; A.frames.push(ts); if (A.frames.length > 8000) A.frames.splice(0, 1000); beat.style.background = flip ? '#010101' : '#020202';
    flip = !flip; probe.style.width = flip ? '2px' : '1px';   // the ResizeObserver below runs AFTER this frame's callbacks
    if (!(opt && opt.rm) && document.documentElement.dataset.roundState === 'drawing') for (const c of document.querySelectorAll('#board .cell.hit')) {
      const i = +c.dataset.index;
      if (!seen.chest.has(i)) { const a = c.querySelector('.chA'); if (a) { const cs = getComputedStyle(a); if (cs.visibility !== 'hidden' && +cs.opacity > 0.01) { seen.chest.add(i); mark('chest', i); } } }
      if (!seen.sink.has(i)) { const s = c.querySelector('.wreck .strip'); if (s && s.offsetWidth) { const tf = getComputedStyle(s).transform, x = tf && tf !== 'none' ? new DOMMatrixReadOnly(tf).m41 : 0; if (x / s.offsetWidth <= -0.59) { seen.sink.add(i); mark('sink', i); } } }
    }
    requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  if (opt && opt.stall) { const st = opt.stall; let s0 = null, l0 = null; const armed = new Set();
    addEventListener('swoob:presentation-trace', e => { const d = e.detail || {};
      if (d.type === 'shot-start' && d.drawIndex === 0) s0 = d.scheduledAt;
      if (d.type === 'landing' && d.drawIndex === 0) l0 = d.scheduledLanding;
      if (st.sync && d.type === 'landing' && st.at.includes(d.drawIndex) && !armed.has(d.drawIndex)) { armed.add(d.drawIndex); const k = d.drawIndex, b0 = performance.now();   // INSIDE the landing task
        while (performance.now() - b0 < st.ms); A.blocks.push({ k, due: b0, start: b0, end: performance.now() }); }
      if (st.fromLanding && !st.sync && d.type === 'landing' && st.at.includes(d.drawIndex) && !armed.has(d.drawIndex)) { armed.add(d.drawIndex); const k = d.drawIndex, due = performance.now();
        setTimeout(() => { const b0 = performance.now(); while (performance.now() - b0 < st.ms); A.blocks.push({ k, due, start: b0, end: performance.now() }); }, st.rel); }
      if (!st.fromLanding && d.type === 'shot-start' && st.at.includes(d.drawIndex) && !armed.has(d.drawIndex) && s0 != null && l0 != null) { armed.add(d.drawIndex); const k = d.drawIndex;
        const tok = st.chest ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hit-boat-remove-ms')) || 240 : 0, due = d.scheduledAt + (l0 - s0) + tok;
        setTimeout(() => { const b0 = performance.now(); while (performance.now() - b0 < st.ms); A.blocks.push({ k, due, start: b0, end: performance.now() }); }, Math.max(0, due + st.rel - performance.now())); } }); }
};
async function round(url, { rate, stall, rm = false, late = false }) {
  const B = late ? (await lateLaunch()).browser : browser;
  const { page, pageErrors } = await H.openGame(B, { url, vp: H.VIEWS.desktop, rm, onNewDoc: { fn: REC, arg: { stall, rm } } });
  for (const c of H.PICKS) { await page.click(`#board .cell[data-index="${c}"]`); await H.sleep(200); }
  await page.waitForFunction(() => window.KenoAudio && window.KenoAudio.state().data === 'ready', { timeout: 30000 }).catch(() => {});
  await H.sleep(2500);   // the pick phase's own long frames (> RISK_HOLD_MS ago by PLAY) do not count as evidence for the round
  const cdp = await page.createCDPSession(); if (rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const mark = await page.evaluate(() => window.KenoAudio.log().length);
  await page.click('#play');
  await page.waitForFunction(() => window.__rec.trace.some(t => t.type === 'round-settled'), { timeout: 90000 });
  await H.sleep(900);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const r = await page.evaluate(mark => ({ log: window.KenoAudio.log().slice(mark), t3: window.__t3, trace: window.__rec.trace,
    meta: (() => { const P = window.KENO_AUDIO_PACKS || {}; const k = Object.keys(P).find(f => P[f] && P[f].meta); return k ? P[k].meta.sfx : null; })() }), mark);
  await page.close();
  return { ...r, errors: pageErrors };
}
const FILE = { HIT: 'sfx_05_boat_hit', DRAWN: 'sfx_03_boat_land', CHEST: 'sfx_07_chest_surface', SINK: 'sfx_06_boat_sink' };
function measure(r, control) {
  const iv = r.t3.frames.slice(1).map((t, i) => t - r.t3.frames[i]).filter(d => d > 0 && d < 100), F = med(iv);
  const lands = H.byType(r.trace, 'landing').sort((a, b) => a.drawIndex - b.drawIndex), cellOfK = k => (lands.find(l => l.drawIndex === k) || {}).cellIndex;
  const ho = H.byType(r.trace, 'cue-handover').sort((a, b) => a.handedAt - b.handedAt);
  const heard = rec => { const s = r.t3.starts.find(x => !x.loop && Math.abs(x.when - rec.when) < 1e-6); if (!s) return null;
    const onsetIn = r.meta && r.meta[FILE[rec.cue]] ? (r.meta[FILE[rec.cue]].onset_in_file_ms || 0) : 0;
    return (s.pT != null ? s.pT + (s.when - s.cT) * 1000 : s.now + (s.when - s.cur) * 1000 + 1000 * (s.out || s.base)) + onsetIn; };
  const presented = (kind, cell) => { const e = r.t3.events.find(x => x.kind === kind && x.cell === cell && x.id); if (!e || r.t3.marks[e.id] == null) return null;
    const lf = (r.t3.loaf || []).find(f => e.at >= f.s && e.at <= f.s + f.d && f.pres); return { t: r.t3.marks[e.id], e, loaf: lf ? lf.pres : null }; };
  const out = [], faults = [], dropped = [], unpaired = [], attachOnly = [];
  for (const group of [['HIT', 'DRAWN'], ['CHEST'], ['SINK']]) {
    const recs = r.log.filter(x => group.includes(x.cue) && x.at != null && x.status !== 'cancelled').sort((a, b) => a.at - b.at);
    let keys;
    if (!control) { const h = ho.filter(x => group.includes(x.cue)); if (h.length !== recs.length) { faults.push(`${group.join('/')}: ${recs.length} cue records vs ${h.length} hand-over traces`); continue; } keys = h.map(x => ({ k: x.k, mode: x.mode, why: x.why || '', handedAt: x.handedAt })); }
    else { const ks = group[0] === 'HIT' ? lands.map(l => l.drawIndex) : lands.filter(l => l.hit).map(l => l.drawIndex); if (ks.length !== recs.length) { faults.push(`${group.join('/')}: ${recs.length} records vs ${ks.length} events`); continue; } keys = ks.map(k => ({ k, mode: 'm3g', why: '', handedAt: null })); }
    recs.forEach((rec, i) => { const { k, mode, why, handedAt } = keys[i], kind = group[0] === 'HIT' ? 'land' : group[0].toLowerCase();
      if (rec.status !== 'played') { if (rec.status !== 'silent-rm') dropped.push(`${rec.cue}#${k} ${rec.status}`); return; }
      const hd = heard(rec), p = presented(kind, cellOfK(k));
      if (hd != null && !p && kind === 'land') { const pa = presented('attach', cellOfK(k)); if (pa) attachOnly.push(`${rec.cue}#${k} ${r1(hd - pa.t)} ms vs the landing picture`); }
      if (hd == null || !p) { unpaired.push(`${rec.cue}#${k}`); return; }
      const s0 = r.t3.starts.find(x => !x.loop && Math.abs(x.when - rec.when) < 1e-6);
      out.push({ k, kind, cue: rec.cue, mode, why, handedAt, landAt: (lands.find(l => l.drawIndex === k) || {}).landingAt, d: hd - p.t, dLoaf: p.loaf != null ? hd - p.loaf : null, clockDiff: p.loaf != null ? p.loaf - p.t : null, presented: p.t, frameTs: p.e.frameTs, outMs: s0 ? 1000 * (s0.out || s0.base) : 0, F }); });
  }
  return { out, faults, dropped, unpaired, attachOnly, F, blocks: r.t3.blocks, errors: r.errors, ev: r.t3.events, cellOf: cellOfK };
}
const L3 = [2, 5, 8];
const CASES = [['no stall', null], ...[-20, -10, 0, 10].map(rel => [`stall ${rel > 0 ? '+' : ''}${rel} ms at shots 2/5/8`, { at: L3, rel }]),
  ['first stall after calm (-20 ms, shot 6)', { at: [6], rel: -20, calm: true }], ['chest stall (-20 ms before the chest of shot 9)', { at: [9], rel: -20, chest: true }],
  ['POST-COMMIT landing +4 ms after the actual landing (2/5/8)', { at: L3, rel: 4, fromLanding: true, post: true }],
  ['POST-COMMIT chest +120 ms after the landing (7/9)', { at: [7, 9], rel: 120, fromLanding: true, post: true, chestOnly: true }],
  ['POST-COMMIT +130 ms after the landing = sink-20 (7/9)', { at: [7, 9], rel: 130, fromLanding: true, post: true, chestOnly: true }],
  ...[400, 650, 800].map(ms => [`stall ${ms} ms INSIDE the landing task (hit 8)`, { at: [8], ms, sync: true, fromLanding: true, post: true, r4: true }]),
  ['RM no stall', { rm: true, none: true, r4: true }],
  ...[150, 300].map(ms => [`RM stall ${ms} ms INSIDE the landing task (2/8)`, { at: [2, 8], ms, sync: true, fromLanding: true, post: true, rm: true, r4: true }]),
  ['RM stall 150 ms +20 ms after the landing (2/8)', { at: [2, 8], rel: 20, fromLanding: true, post: true, rm: true, r4: true }]];
const VARIANTS = [['t6', s => H.gameUrl(s), false], ['msg', s => H.gameUrl(s, '&commitTask=message'), false], ['late', s => H.gameUrl(s), false], ['adaptive', s => H.gameUrl(s, '&handover=adaptive'), false], ['m3g', s => H.snapUrl('s10-m3g-snapshot', `?serverSeeds=${s}&clientSeed=int-c1`), true],
  ['s11t2', s => H.snapUrl('s11-t2-snapshot', `?serverSeeds=${s}&clientSeed=int-c1&handover=committed`), true],
  ['s11t4', s => H.snapUrl('s11-t4-snapshot', `?serverSeeds=${s}&clientSeed=int-c1`), true], ['s11t5', s => H.snapUrl('s11-t5-snapshot', `?serverSeeds=${s}&clientSeed=int-c1`), true]];
const DROP_MARGIN = 0.5;   // proposed: at most half a dropped sound per round more than the M3g build in the same case
const DROP_CASES = /^(no stall|stall -?\+?\d+ ms at shots|POST-COMMIT landing)/;
let lateBrowser = null;   // the must-fail LATE control: its own browser whose pages get js/game.js with PRESENT_MS 200
async function lateLaunch() { if (lateBrowser) return lateBrowser; const { readFileSync } = await import('node:fs'); const src = readFileSync(new URL('./js/game.js', import.meta.url), 'utf8');
  const LATE = src.replace('const PRESENT_MS = 50,', 'const PRESENT_MS = 200,'); if (LATE === src) throw new Error('late patch failed');
  const L = await H.launch('t3late'), np = L.browser.newPage.bind(L.browser);
  L.browser.newPage = async (...a) => { const pg = await np(...a); await pg.setRequestInterception(true); pg.on('request', r => { if (/\/js\/game\.js(\?|$)/.test(r.url())) r.respond({ status: 200, contentType: 'text/javascript; charset=utf-8', body: LATE }); else r.continue(); }); return pg; };
  lateBrowser = L; return L; }
const dropsBy = {};   // `${variant} ${rate} ${case}` -> drops per round
const RATES = (process.env.T3_RATES || '1,4').split(',').map(Number), ONLY = process.env.T3_BUILD || 't6,msg,late,m3g';
const PRESENT_MS = 50, DESIGN_MS = PRESENT_MS + 10;   // js/game.js PRESENT_MS + the contact cue's 10 ms table offset (the upper of the two)
const rows = [];
const stat = ds => { const lead = ds.filter(x => x < 0).map(x => -x), lag = ds.filter(x => x >= 0); return { n: ds.length, median: r1(med(ds)), p95: r1(q(ds, 0.95)), worstLead: lead.length ? r1(Math.max(...lead)) : 0, worstLag: lag.length ? r1(Math.max(...lag)) : 0 }; };
try {
  for (const [vname, urlOf, control] of VARIANTS.filter(v => ONLY.split(',').includes(v[0]))) {
    const ctlEarly = [];
    for (const rate of RATES) for (const [cname, spec] of CASES.filter(c => !process.env.T3_CASES || new RegExp(process.env.T3_CASES).test(c[0]))) {
      if (vname === 'late' && spec) continue;                                   // the late control: the no-stall case
      if (vname === 'msg' && !DROP_CASES.test(cname)) continue;                 // L2 A/B: the old MessageChannel hand-over, drop-comparison cases
      if (control && !(spec && spec.r4) && !DROP_CASES.test(cname)) continue;   // controls: the round-4 cases + the drop-comparison cases
      const stall = spec && !spec.none ? { at: spec.at, rel: spec.rel, ms: spec.ms || STALL_MS, chest: !!spec.chest, fromLanding: !!spec.fromLanding, sync: !!spec.sync } : null;
      const n = spec && spec.calm ? ROUNDS + 2 : (control || vname === 'msg') ? CONTROL_ROUNDS : ROUNDS, rm = !!(spec && spec.rm);
      const S = [], drops = [], unp = [], Fs = [], rels = []; let blocks = [];
      for (let i = 0; i < n; i++) {
        const rr = await round(urlOf(H.SEEDS.lastHit), { rate, stall, rm, late: vname === 'late' }), m = measure(rr, control);
        m.yields = H.byType(rr.trace, 'cue-yield').map(y => `${y.cue}#${y.k} yielded to #${y.to}`);
        if (m.faults.length || m.errors.length) R.fault(`${vname} ${rate}x ${cname} round ${i + 1}`, [...m.faults, ...m.errors].join(' | ').slice(0, 400));
        Fs.push(m.F); drops.push(...m.dropped); unp.push(...m.unpaired); m.blocks.forEach(b => rels.push(b.start - b.due));
        const keep = m.out;   // round 5: EVERY sound of the case (a sound held by another shot's stall counts)
        drops.push(...m.yields);
        const unpKeep = !spec || spec.none ? m.unpaired : m.unpaired.filter(u => spec.at.some(k => u.endsWith('#' + k)));
        if (!control && m.attachOnly.length) R.info(`T3 ${vname} ${rate}x ${cname}: splash never visible (the rig time-syncs its clip past the stall); the same sound against the LANDING picture instead (INFO, not a pass): ${m.attachOnly.join(', ')}`);
        if (!control) unpKeep.forEach(u => R.skip(`T3 ${vname} ${rate}x ${cname}: ${u}`, u.startsWith('SINK') ? 'the wreck was never dated: the stall covered its frame 3 (after the stall the 150 ms wreck animation has ended; the compositor may have shown it during the stall, which the main-thread poll cannot see)' : 'no presented marker'));
        keep.forEach(x => { const b = m.blocks.find(bb => bb.k === x.k);
          x.stallAfterGive = !!(b && x.handedAt != null && b.start > x.handedAt);                                  // the stall began after the sound was given
          // it began after the frame that drew the event began (tasks never interleave with a frame: that picture was already committed)
          // and the sound was given only after it ended
          x.lateByDesign = !!(b && x.mode === 'committed' && x.handedAt != null && b.start > x.frameTs && x.handedAt >= b.end - 1);
          // round 5: the picture's presentation, made conservative when its marker came on the first frame after ANY stall of the round
          // only a picture a Web Animation drives (the chest, the wreck, the reduced-motion highlight / crossfade) can be shown by the
          // compositor DURING a stall, and only if its landing task (which starts those animations) ran BEFORE the stall; the landing
          // splash is canvas-drawn on the main thread and never shows during a stall
          const waapi = x.kind !== 'land' || rm, after = waapi && m.blocks.find(bb => bb.end <= x.presented && x.presented - bb.end < 2 * m.F + 20 && bb.start < x.presented && x.landAt != null && x.landAt < bb.start);
          x.presentedLag = after ? Math.min(x.presented, after.start) : x.presented; x.dLag = x.d + (x.presented - x.presentedLag); x.conservative = !!after;
          x.overlap = x.handedAt == null ? 0 : m.blocks.reduce((o, bb) => o + Math.max(0, Math.min(bb.end, x.handedAt) - Math.max(bb.start, x.presentedLag)), 0);
          if (process.env.T3_DEBUG && Math.abs(x.d) > 15 && x.d < 0) console.log('DEBUG', vname, cname, JSON.stringify({ cue: x.cue, k: x.k, d: r1(x.d), handedAt: r1(x.handedAt), frameTs: r1(x.frameTs), presented: r1(x.presented), block: b ? [r1(b.start), r1(b.end)] : null, ev: m.ev.filter(e => e.cell === m.cellOf(x.k)).map(e => `${e.kind}@${r1(e.at)}/${r1(e.frameTs)}`) }));
          S.push(x); });
      }
      const F = Math.max(...Fs), land = S.filter(x => x.kind === 'land'), cs = S.filter(x => x.kind !== 'land');
      const row = { v: vname, rate, c: cname, F: r1(F), hz: r1(1000 / F), jit: S.filter(x => x.mode === 'jit').length, com: S.filter(x => x.mode === 'committed').length,
        land: stat(land.map(x => x.d)), cs: stat(cs.map(x => x.d)), drops: drops.length, unp: unp.length, stallRel: rels.length ? `${r1(Math.min(...rels))}..${r1(Math.max(...rels))}` : '-' };
      rows.push(row);
      if (drops.length) R.info(`T3 ${vname} ${rate}x ${cname}: DROPPED (module spacing / game yield; never shifted): ${drops.join(', ')}`);
      dropsBy[`${vname} ${rate} ${cname}`] = drops.length / n;
      if (unp.length) R.info(`T3 ${vname} ${rate}x ${cname}: NOT MEASURED (no presented marker): ${unp.join(', ')}`);
      if (control) { ctlEarly.push({ rate, cname, ok: S.length > 0 && S.every(x => x.d >= -F), lead: stat(S.map(x => x.d)).worstLead }); continue; }
      if (!control && spec && spec.post) { const pc = S.filter(x => x.d < -F); if (pc.length) R.info(`T3 POST-COMMIT early samples ${vname} ${rate}x: ${pc.map(x => `${x.cue}#${x.k} ${r1(x.d)} (ET) / ${x.dLoaf != null ? r1(x.dLoaf) : '-'} (LoAF)`).join(', ')}`); }
      const why = [...new Set(S.filter(x => x.mode === 'committed').map(x => x.why))].join('/');
      // EARLY: every sample except an adaptive JIT sample whose stall began after it was given (the known limit, reported below)
      const limit = S.filter(x => x.mode === 'jit' && spec && x.stallAfterGive), judged = S.filter(x => !limit.includes(x));
      if (!judged.length) R.info(`T3 EARLY ${vname} ${rate}x ${cname}: no judged sample (every stalled sound here is the known limit below)`);
      else R.verdict(judged.every(x => x.d >= -F), `T3 EARLY ${vname} ${rate}x ${cname}: no sound (landing, chest, wreck) earlier than its PRESENTED picture by more than one frame (${r1(F)} ms)`,
        `n ${judged.length} (jit ${judged.filter(x => x.mode === 'jit').length}, committed ${judged.filter(x => x.mode === 'committed').length}${why ? ': ' + why : ''}) · worst lead ${stat(judged.map(x => x.d)).worstLead} ms · landing ${JSON.stringify(stat(judged.filter(x => x.kind === 'land').map(x => x.d)))} · chest/wreck ${JSON.stringify(stat(judged.filter(x => x.kind !== 'land').map(x => x.d)))}`);
      if (limit.length) R.info(`T3 KNOWN LIMIT ${vname} ${rate}x ${cname}: ${limit.length} sound(s) given just in time BEFORE a first stall (no evidence yet): d ${limit.map(x => `${x.cue}#${x.k} ${r1(x.d)}`).join(', ')} ms (negative = early)`);
      // LAG caps (proposed; verdicts)
      const jitS = judged.filter(x => x.mode === 'jit'), comS = judged.filter(x => x.mode === 'committed'), lbd = judged.filter(x => x.lateByDesign);
      if (jitS.length) R.verdict(jitS.every(x => x.d <= JIT_CAP), `T3 LAG on-time path ${vname} ${rate}x ${cname}: every just-in-time sound within +${JIT_CAP} ms of its picture`, `n ${jitS.length} · worst lag ${stat(jitS.map(x => x.d)).worstLag} ms`);
      // m4 DERIVED bound, per sample: the sound is given at handedAt (after the first visible frame's commit, or after a stall that held the
      // hand-over task: that wait is IN handedAt), heard max(PRESENT_MS + 10, output latency) later; the picture is presented no earlier than
      // that frame's start; + 2 frames for the task and the audio quantum
      const bound = x => Math.max(0, x.handedAt - x.frameTs) + Math.max(DESIGN_MS, x.outMs) + 2 * x.F;
      if (comS.length) { const cap = rate === 1 ? 60 + F : 125, over = comS.filter(x => x.dLag > x.overlap + cap), nc = comS.filter(x => x.conservative).length;
        R.verdict(!over.length, `${vname === 'late' ? '[control] ' : ''}T3 LAG committed path ${vname} ${rate}x ${cname}: every committed sound within the RULED cap ${r1(cap)} ms (${rate === 1 ? '60 ms + 1 frame, 1x' : '125 ms, 4x'}) + its stall overlap (from presentation)${vname === 'late' ? ' (must FAIL)' : ''}`,
          `n ${comS.length} · median ${stat(comS.map(x => x.dLag)).median} · worst lag ${stat(comS.map(x => x.dLag)).worstLag} ms · worst overlap ${r1(Math.max(0, ...comS.map(x => x.overlap)))} ms · worst (lag - overlap - cap) ${r1(Math.max(...comS.map(x => x.dLag - x.overlap - cap)))} ms${nc ? ` · ${nc} dated at a stall start (conservative)` : ''}${over.length ? ' · OVER: ' + over.map(x => `${x.cue}#${x.k} ${r1(x.dLag)} > ${r1(x.overlap + cap)}`).join(', ') : ''}`, vname === 'late');
        const overB = comS.filter(x => x.d > bound(x));
        R.info(`T3 derived bound (INFO, round 3) ${vname} ${rate}x ${cname}: (given - first visible frame) + max(${DESIGN_MS}, output latency) + 2 frames,`
         + ` 
worst (lag - bound) ${r1(Math.max(...comS.map(x => x.d - bound(x))))} ms${lbd.length ? ` · late by design n ${lbd.length}, worst lag ${stat(lbd.map(x => x.d)).worstLag} ms` : ''}${overB.length ? ' · OVER ' + overB.length : ''}`); }
      const two = S.filter(x => x.clockDiff != null);
      if (two.length) R.info(`T3 SECOND CLOCK ${vname} ${rate}x ${cname}: ${two.length} sample(s) whose marker frame was a long animation frame: LoAF presentationTime - Element Timing renderTime max |${r1(Math.max(...two.map(x => Math.abs(x.clockDiff))))}| ms · worst lead on the LoAF clock ${r1(Math.max(0, ...two.map(x => -x.dLoaf)))} ms`);
    }
    if (control && vname === 'm3g') for (const rate of RATES) for (const [cname] of CASES.filter(c => DROP_CASES.test(c[0]))) { const a = dropsBy[`t6 ${rate} ${cname}`], b = dropsBy[`m3g ${rate} ${cname}`]; if (a == null || b == null) continue;
      R.verdict(a <= b + DROP_MARGIN, `T3 DROPS t6 vs M3g ${rate}x ${cname}: dropped sounds per round <= the M3g build's + ${DROP_MARGIN}`, `t6 ${r1(a)} · M3g ${r1(b)} per round`); }
    if (control) R.verdict(ctlEarly.every(c => c.ok), `[control] T3 EARLY on the ${vname === 'm3g' ? 'M3g build of record' : vname === 's11t4' ? 's11-t4 build' : 's11-t2 build (committed variant)'}, ROUND-4 cases (stall inside the landing task, reduced motion): no sound earlier than its first visible picture by more than one frame (must FAIL)`,
      ctlEarly.filter(c => !c.ok).map(c => `${c.rate}x ${c.cname}: worst lead ${c.lead} ms`).join(' · ') || 'no case led', true);
  }
} catch (err) { R.fault('crash', String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); }
finally { await close(); if (lateBrowser) await lateBrowser.close(); H.stopServer(); H.stopSnapServer(); }
await H.sleep(5000);
const cpu1 = H.cpu(), cpuOk = cpu0 < 60 && cpu1 < 60;
console.log('| variant | CPU | case | frame ms (Hz) | jit / committed | landing n · median · p95 · worst lead · worst lag | chest+wreck n · median · p95 · worst lead · worst lag | dropped | stall start vs due ms |');
console.log('|---|---|---|---|---|---|---|---|---|');
const fmt = s => `${s.n} · ${s.median} · ${s.p95} · ${s.worstLead} · ${s.worstLag}`;
rows.forEach(t => console.log(`| ${t.v} | ${t.rate}x | ${t.c} | ${t.F} (${t.hz}) | ${t.jit} / ${t.com} | ${fmt(t.land)} | ${fmt(t.cs)} | ${t.drops} | ${t.stallRel} |`));
R.out.forEach(l => console.log(l));
console.log(R.notRun.length ? `NOT MEASURED (${R.notRun.length}; never counted as a pass):\n  ` + R.notRun.join('\n  ') : 'NOT MEASURED: none');
console.log(`server: ${server} · rounds per case ${ROUNDS} (calm case ${ROUNDS + 2}) · stall ${STALL_MS} ms · display clock: Element Timing renderTime of a same-frame marker · CPU before ${cpu0} % after ${cpu1} % -> timing ${cpuOk ? 'COUNTS' : 'DOES NOT COUNT (box busy)'} · headless Chrome, fake output device`);
console.log(R.fails ? `RESULT FAIL (${R.fails} bad lines${R.faults ? `, of which ${R.faults} INSTRUMENT FAULT(s)` : ''})` : cpuOk ? 'RESULT PASS (every line passes, the must-fail control fails)' : 'RESULT INVALID (CPU): timing not counted');
process.exit(R.fails ? 1 : cpuOk ? 0 : 2);

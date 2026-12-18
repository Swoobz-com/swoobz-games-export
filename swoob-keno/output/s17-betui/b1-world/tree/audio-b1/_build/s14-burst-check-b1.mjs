// B1 COPY of _s14-burst-check.mjs (audio-b1/_build/; the original is untouched). Changes, all in the loader stub only: (1) HERE = the
// tree root; (2) a fetch() stub serves audio-b1/ from disk for the B1 module; (3) the S10 pack for the CONTROL modules is read from the
// n3 reference tree (B1 deleted the packs); (4) instance(): a module that loads its data only after the first gesture (B1) gets the
// click first, then the wait for 'ready'; a pre-B1 module keeps the old order (ready, then the click). Every case and assertion is the same.
// S14 (r4) · the same-kind BURST rule of js/keno-audio.js (TIM RULING 2026-10-01), deterministic, plain node, no browser, no wall clock.
//  WHAT: the REAL module file is loaded in a node vm (no re-implementation) with a stub Web Audio context, a virtual clock
//    (performance.now / ctx.currentTime / getOutputTimestamp, output latency LAT_MS) and a stub document.timeline. The REAL data pack
//    (js/keno-audio-data-opus.js) goes through the module's own load + decode path; its SFX are WAV files, so the stub decoder returns
//    their real PCM (real lengths, onsets and samples for the INFO peak column).
//  HAND-OVER, mirrored from js/game.js: a COMMITTED cue (HIT / DRAWN / CHEST / SINK) is given in a task after the frame that shows it,
//    with the anchor AND that frame's requestAnimationFrame time (giveCommitted, js/game.js:392-400):
//    anchor(max(now + PRESENT_MS - offset, now - (ANCHOR_PAST_MS - ANCHOR_MARGIN_MS)), frame), PRESENT_MS 50 (js/game.js:311),
//    ANCHOR_MARGIN_MS 10 (:383), a contact cue (HIT / DRAWN) with offset 0 (offOf, :341). A JUST-IN-TIME lid is given INSIDE the
//    animation-frame callback ts: anchor(max(displayAt(event), ts + DISPLAY_FRAMES frames, now) - OFF, max(frameAt(event), ts))
//    (flushCues, js/game.js:373-375), displayAt = frameAt + DISPLAY_FRAMES frames (:277, DISPLAY_FRAMES 2, :251). The M1 pool-steal cases
//    (PS1 / PS2) run giveCommitted() and landContact() VERBATIM, extracted from js/game.js.
//  HAND-OVER TIMES: every task of a frame runs AT the frame time, 0 ms apart, unless a case gives its own delays (dt). The r1 stub constants
//    RENDER_MS 3 / TASK_MS 0.25 are gone; (r240t) runs 4+4+2 at 240 Hz with tasks 0.25 ms apart, R5 / R5b / R5c hand several frames' cues
//    over at ONE instant. Placement (S14 r4, spreadPlan): every same-kind cue that has not started and does not start within the lookahead
//    moves with each kept-by-spread arrival; g = the LARGEST equal step that keeps every cue in [w_k, w_k + 100 ms] and after the last fixed
//    onset; the derived values are next to each case (W_OFF, LEAD below).
//  CASES: (a)-(i) of S14 r1, (i2), the verifiers' X1-X11 (output/s14-burst-verify/VERDICT.md §2), R5 / R5b / R5c (VERDICT-r2 F-ORDER),
//    PS1-PS3 (VERDICT-r2 F-M1, VERDICT-r3 F1: every HIT of one landing on ONE key, the landing frame), each with expected kept / dropped.
//  PER CASE, asserted on the REAL module output: (1) dropped == expected, all as 'dropped-burst'; (2) ORDER: per cue name the kept starts
//    in hand-over order rise strictly; (3) LAG: every kept start in [w, w + LATE_PLAY_MS], w = max(target, now); (4) SPACING: every moved cue
//    starts at exactly s + k g of the spread that last placed it (rec.spread), within its own bound, no step used twice; (5) FRAME SOURCE /
//    counters: game frame on every CHOKE cue of a game-frame case, the expected fallbacks, 0 orderBound; (6) the min same-kind gap equals its
//    derivation. Faults are COUNTED per label.
//  CONTROLS (all must be CAUGHT, else exit 1): (A) the PRE-CHANGE module (../s14-burst-pre/js/keno-audio.js, the S11t9 time rule) must FAIL a
//    2-frame case; (B) the S14 r1 module (../s14-burst-r1) must have ORDER faults (the audit's own count) AND fail X9; (C) the S14 r2 module
//    (../s14-burst-r2) must put two onsets 0 ms apart in an R5 case; (D) the S14 r2 js/game.js must fail PS1; (E) the S14 r3 js/game.js
//    (../s14-burst-r3/js/game.js) must fail PS3 (one landing on two keys). REGRESSION line: where the old module dropped nothing, every cue
//    starts at exactly the same time; where it dropped, every cue before its first drop was FIRST placed at the same time (rec.firstWhen; a
//    later spread may move it, r4); the m1 cases X6 / X7 excepted.
//  Run: node _s14-burst-check.mjs [--module js/keno-audio.js] [--pre …] [--r1 …] [--r2 …] [--game js/game.js] [--game-r2 …] [--game-r3 …]
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const N3 = path.resolve(HERE, '../../n3-world/tree');
const argv = process.argv.slice(2), opt = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const MODULE = path.resolve(HERE, opt('--module') || 'js/keno-audio.js');
const PRE = path.resolve(HERE, opt('--pre') || '../s14-burst-pre/js/keno-audio.js');
const R1 = path.resolve(HERE, opt('--r1') || '../s14-burst-r1/js/keno-audio.js');
const R2 = path.resolve(HERE, opt('--r2') || '../s14-burst-r2/js/keno-audio.js');
const GAME = path.resolve(HERE, opt('--game') || 'js/game.js');
const GAME_R2 = path.resolve(HERE, opt('--game-r2') || '../s14-burst-r2/js/game.js');
const GAME_R3 = path.resolve(HERE, opt('--game-r3') || '../s14-burst-r3/js/game.js');
const PACK_SRC = fs.readFileSync(path.join(N3, 'js/keno-audio-data-opus.js'), 'utf8');
const LAT_MS = 40;                       // output latency on the stub clock map (the module's getOutputTimestamp path)
const PRESENT_MS = 50, ANCHOR_MARGIN_MS = 10, DISPLAY_FRAMES = 2;   // js/game.js:311 / :383 / :251
const flush = () => new Promise(r => setImmediate(r));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- WAV (16-bit PCM, mono) -> Float32Array ----
function wav(ab) {
  const b = Buffer.from(ab); if (b.toString('ascii', 0, 4) !== 'RIFF') return null;
  let o = 12, sr = 48000, bits = 16, ch = 1, data = null;
  while (o < b.length - 8) { const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4);
    if (id === 'fmt ') { ch = b.readUInt16LE(o + 10); sr = b.readUInt32LE(o + 12); bits = b.readUInt16LE(o + 22); }
    if (id === 'data') data = b.subarray(o + 8, o + 8 + n); o += 8 + n + (n & 1); }
  if (!data || bits !== 16) return null;
  const N = data.length / 2 / ch, x = new Float32Array(N); for (let i = 0; i < N; i++) x[i] = data.readInt16LE(i * 2 * ch) / 32768;
  return { x, sr };
}

// ---- one fresh module instance on a virtual clock ----
async function instance(file, { timeline = true } = {}) {
  const S = { vt: 1000, tl: 1000, sources: [] };          // vt = performance.now() (ms); tl = document.timeline.currentTime
  const param = v => { const p = { value: v, ev: [] };
    p.setValueAtTime = (x, t) => { p.ev.push({ k: 'set', t, v: x }); }; p.linearRampToValueAtTime = (x, t) => { p.ev.push({ k: 'lin', t, v: x }); };
    p.cancelScheduledValues = t => { p.ev = p.ev.filter(e => e.t < t); }; p.cancelAndHoldAtTime = t => { p.ev = p.ev.filter(e => e.t < t); };
    p.setTargetAtTime = () => {}; p.setValueCurveAtTime = () => {}; return p; };
  const node = () => ({ connect() {}, disconnect() {} });
  const ctx = { state: 'running', sampleRate: 48000, outputLatency: LAT_MS / 1000, baseLatency: 0.01, destination: node(),
    get currentTime() { return S.vt / 1000; },
    getOutputTimestamp() { return { contextTime: S.vt / 1000, performanceTime: S.vt + LAT_MS }; },
    createGain() { return Object.assign(node(), { gain: param(1) }); },
    createBuffer(c, n, sr) { return { duration: n / sr, length: n, sampleRate: sr, numberOfChannels: c, getChannelData: () => new Float32Array(n) }; },
    createBufferSource() { const s = Object.assign(node(), { buffer: null, loop: false, start(t) { s.at = t; }, stop() { s.stopped = true; } }); S.sources.push(s); return s; },
    decodeAudioData(ab, ok) { const w = wav(ab), b = w ? { duration: w.x.length / w.sr, length: w.x.length, sampleRate: w.sr, numberOfChannels: 1, getChannelData: () => w.x }
        : { duration: 20, length: 960000, sampleRate: 48000, numberOfChannels: 2, getChannelData: () => new Float32Array(1) };
      return Promise.resolve().then(() => { ok(b); return b; }); },
    resume() { return Promise.resolve(); }, suspend() { return Promise.resolve(); }, addEventListener() {} };
  const listeners = {}, cls = new Set();
  const sb = {
    console, Math, JSON, Promise, WeakMap, Object, Array, Number, String, isFinite, Uint8Array, Float32Array, Infinity, NaN,
    atob, MessageChannel, URLSearchParams, setTimeout, clearTimeout,
    fetch: url => { const p = path.join(HERE, 'audio-b1', String(url).replace(/^http:\/\/keno\.test\/audio-b1\//, '')); return new Promise(r => setImmediate(() => { try { const b = fs.readFileSync(p); r({ ok: true, status: 200, arrayBuffer: () => Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }); } catch { r({ ok: false, status: 404 }); } })); },
    performance: { now: () => S.vt }, location: { search: '' },
    localStorage: { getItem: () => null, setItem() {} }, matchMedia: () => ({ matches: false }),
    requestAnimationFrame: f => { setImmediate(() => f(S.vt)); return 1; }, addEventListener() {},
    AudioContext: function () { return ctx; },
    document: { currentScript: { src: 'http://keno.test/js/keno-audio.js' }, readyState: 'complete', hidden: false,
      timeline: timeline ? { get currentTime() { return S.tl; } } : undefined,
      documentElement: { classList: { contains: c => cls.has(c), add: c => cls.add(c), remove: c => cls.delete(c) }, appendChild: () => {} },
      createElement: tag => tag === 'audio' ? { canPlayType: m => /opus/.test(m) ? 'probably' : '' } : {},
      addEventListener: (ev, f) => { (listeners[ev] = listeners[ev] || []).push(f); } }
  };
  sb.document.head = { appendChild: s => setImmediate(() => { if (/keno-audio-data-opus\.js$/.test(s.src)) { vm.runInContext(PACK_SRC, sb); s.onload(); } else s.onerror(); }) };
  sb.window = sb; vm.createContext(sb);
  vm.runInContext(fs.readFileSync(file, 'utf8'), sb, { filename: file });
  const A = sb.KenoAudio;
  for (let i = 0; i < 400 && !A.state().ready; i++) { await sleep(5); if (i === 20 && A.state().data === 'idle') (listeners.click || []).forEach(f => f({ type: 'click', isTrusted: true })); }   // B1: data only after the gesture
  if (!A.state().ready) throw new Error('module not ready: ' + JSON.stringify(A.state()));
  (listeners.click || []).forEach(f => f({ type: 'click', isTrusted: true }));   // the first trusted gesture (a no-op for B1: gestured already)
  await flush(); await sleep(5);
  return { A, S, ctx, ctxSandbox: sb, turbo: on => { if (on) cls.add('turbo'); else cls.delete('turbo'); A.commit(); } };
}

// ---- the game's hand-over, mirrored ----
const PLAY = { HIT: 'playBoatHit', DRAWN: 'playDrawnSplash', CHEST: 'playChestSurface', SINK: 'playBoatSink', HINGE: 'playLidHinge' };
const CONTACT = { HIT: true, DRAWN: true };
// one committed cue: item = 'HIT' or { k, dt (ms after the frame time its task runs), tl (timeline at the hand-over; default the frame
// time), frame (the game frame passed; default the frame time), noFrame (pass none: the module's fallback) }
const norm = it => typeof it === 'string' ? { k: it } : it;
function giveCommitted(I, frameT, it, C) {
  const { A, S } = I, k = it.k;
  S.vt = Math.max(S.vt, frameT + (it.dt || 0)); S.tl = it.tl != null ? frameT + it.tl : frameT;
  const off = CONTACT[k] ? 0 : (A.state().reduced ? A.CUE[k].OFF_RM : A.CUE[k].OFF), shown = S.vt + PRESENT_MS;
  const frame = C.noFrame || it.noFrame ? undefined : frameT + (it.frame || 0);
  A.anchor(Math.max(shown - off, S.vt - (A.MIX.ANCHOR_PAST_MS - ANCHOR_MARGIN_MS)), frame); A[PLAY[k]]();
  return A.log().slice(-1)[0];                  // fire() logs the cue's own record last (the log is capped at 300: never slice by index)
}
function frames(I, F, perFrame, C) {          // perFrame[i] = the cues whose picture first shows in frame i (frame interval F ms)
  const t0 = Math.ceil(I.S.vt / F + 1) * F, recs = [];
  for (let i = 0; i < perFrame.length; i++) for (const it of perFrame[i].map(norm)) recs.push(giveCommitted(I, t0 + i * F, it, C));
  I.S.vt = Math.max(I.S.vt, t0 + perFrame.length * F);
  return recs;
}
function jit(I, F, events, C) {               // lid cues handed over inside ONE animation-frame callback (ts = this frame)
  const { A, S } = I, ts = Math.ceil(S.vt / F + 1) * F, recs = [];
  S.tl = ts; S.vt = ts + 0.5;
  const frameAt = t => (t > ts ? ts + Math.ceil((t - ts) / F - 1e-3) * F : t), off = A.CUE.HINGE.OFF;
  for (const e of events) {
    const target = Math.max(frameAt(ts + e) + DISPLAY_FRAMES * F, ts + DISPLAY_FRAMES * F, S.vt);
    A.anchor(target - off, C.noFrame ? undefined : Math.max(frameAt(ts + e), ts)); A.playLidHinge(); recs.push(A.log().slice(-1)[0]);
  }
  S.vt = ts + F;
  return recs;
}

// ---- measures ----
const lagOf = r => Math.round((r.when - r.target) * 1000 * 10) / 10;
const earliest = r => Math.max(r.target, r.nS / 1000);             // the module's `when` before any spread = max(intended, ctx.currentTime)
function peakDb(I, recs) {                   // summed peak of the scheduled voices over the peak of ONE voice of that file at its gain (INFO)
  const played = recs.filter(r => r.status === 'played'); if (!played.length || played.length > 40) return null;
  const vs = I.S.sources.filter(s => s.buffer && s.buffer.length > 1 && s.at != null && !s.stopped && played.some(r => Math.abs(r.when - s.at) < 1e-9 && r.file && I.A._buffer(r.file) === s.buffer));
  const sr = 48000, t0 = Math.min(...vs.map(s => s.at)), t1 = Math.max(...vs.map(s => s.at + s.buffer.duration)), n = Math.ceil((t1 - t0) * sr) + 1, sum = new Float32Array(n);
  let one = 0;
  const gainAt = (ev, base, t) => { let v = base, tPrev = -Infinity, vPrev = base;
    for (const e of ev) { if (e.t > t) { if (e.k === 'lin') v = vPrev + (e.v - vPrev) * (t - tPrev) / (e.t - tPrev); return v; } v = e.v; vPrev = e.v; tPrev = e.t; } return v; };
  for (const s of vs) {
    const x = s.buffer.getChannelData(0), ev = s.__gain.ev.slice().sort((a, b) => a.t - b.t), base = s.__base;
    for (let i = 0; i < x.length; i++) { const t = s.at + i / sr, j = Math.round((t - t0) * sr); sum[j] += x[i] * gainAt(ev, base, t); one = Math.max(one, Math.abs(x[i]) * base); }
  }
  let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(sum[i]));
  return Math.round(20 * Math.log10(pk / one) * 10) / 10;
}
function hookGains(I) {                      // pair each source with the gain node it is connected to (the module: s.connect(g))
  const c = I.ctx, cbs = c.createBufferSource.bind(c);
  c.createBufferSource = () => { const s = cbs(); s.connect = g => { if (g && g.gain) { s.__gain = g.gain; s.__base = g.gain.value; } }; return s; };   // the module sets g.gain.value (the const GAIN) before connect
}
// order / lag / spacing on the module's own records (hand-over order = recs order). Counted per label, so a control's ORDER failure can
// never be hidden by how many other findings come first (verotty r2 iii).
function audit(recs, LATE) {
  const n = { order: 0, lag: 0, spacing: 0 }, first = {}, prev = {}; let minGap = Infinity;
  const note = (k, s) => { n[k]++; if (!first[k]) first[k] = s; };
  const groups = new Map();
  for (const r of recs) {
    if (r.status !== 'played') continue;
    const p = prev[r.cue], e = earliest(r);
    if (p) { const g = (r.when - p.when) * 1000; minGap = Math.min(minGap, g); if (!(g > 1e-6)) note('order', `ORDER ${r.cue} starts ${g.toFixed(3)} ms after the previous same-kind start`); }
    if (r.when < e - 1e-9 || r.when > e + LATE / 1000 + 1e-9) note('lag', `LAG ${r.cue} start - when ${((r.when - e) * 1000).toFixed(3)} ms`);
    if ((r.spreadCapped || r.spread) && !r.orderBound) {
      // S14 r4: every cue placed by spreadPlan() sits at s + k g of the LAST spread that placed it
      const sp = r.spread;
      if (!sp || !(Math.abs(r.when - (sp.s + sp.k * sp.g)) < 1e-9) || !(r.when <= e + LATE / 1000 + 1e-9)) note('spacing', `SPACING ${r.cue}: ${(r.when * 1000).toFixed(3)} vs s + k g ${sp ? ((sp.s + sp.k * sp.g) * 1000).toFixed(3) : 'no spread record'}`);
      else { const key = r.cue + ':' + sp.s + ':' + sp.g + ':' + sp.n; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(sp.k); }
    }
    prev[r.cue] = r;
  }
  // every final spread group holds its steps 1..n exactly once, except steps of cues that have started before a later spread
  for (const [key, js] of groups) { const s = new Set(js); if (s.size !== js.length) note('spacing', `SPACING group ${key} repeats a step ${JSON.stringify(js)}`); }
  const bad = ['order', 'lag', 'spacing'].filter(k => n[k]).map(k => `${k.toUpperCase()} x${n[k]} (${first[k]})`);
  return { bad, n, minGap: minGap === Infinity ? null : Math.round(minGap * 1000) / 1000 };
}

// ---- the cases ----
const rep = (k, n) => Array(n).fill(k);
const F60 = 1000 / 60, F120 = 1000 / 120, F240 = 1000 / 240;
// S14 r4 derived gaps (spreadPlan, MODULE.md §7.10). In this stub a HIT's earliest start is w = hand-over + W_OFF (tDoc = hand-over + 50 + OFF 10;
// target = tDoc - onset 5 - LAT 40), the lookahead is LEAD = one quantum + ceil(baseLatency / quantum) quanta (48 kHz, baseLatency 0.01 s):
// 2.667 + 10.667 = 13.333 ms. A cue that starts within LEAD of "now" no longer moves; every later one does. g = the largest equal step that
// keeps every cue in [w_k, w_k + 100] and after the last fixed onset a:  g <= (hi_j - w_k) / (j - k), (hi_j - a) / (j + 1), (hi_j - now - LEAD) / j.
const W_OFF = 15, LEAD = 128 / 48 + Math.ceil(10 / (128 / 48) - 1e-9) * (128 / 48);
const sameInstant = (F, counts) => counts.map((c, f) => rep('HIT', c).map(k => ({ k, frame: -(counts.length - 1 - f) * F })));   // frames 0..m-1 handed over at frame m-1
const CASES = [
  { id: '(a)', what: '5 HIT in ONE frame @60 Hz', F: F60, plan: [rep('HIT', 5)], drop: 1 },
  { id: '(b)', what: '4 HIT in frame N + 1 HIT in frame N+1 @60 Hz', F: F60, plan: [rep('HIT', 4), ['HIT']], drop: 0, twoFrame: true, gap: (100 + F60) / 4 },   // the 1st onset is fixed (within LEAD): a = w; 3 + 1 move; (hi_new - a) / 4
  { id: '(c)', what: '2 HIT in frame N + 3 HIT in frame N+1 @60 Hz', F: F60, plan: [rep('HIT', 2), rep('HIT', 3)], drop: 0, twoFrame: true },
  { id: '(d6)', what: '6 HIT in ONE frame @60 Hz', F: F60, plan: [rep('HIT', 6)], drop: 2 },
  { id: '(d8)', what: '8 HIT in ONE frame @60 Hz', F: F60, plan: [rep('HIT', 8)], drop: 4 },
  { id: '(e)', what: '4 HIT per frame, 20 consecutive frames @60 Hz, 2 rounds', F: F60, plan: Array.from({ length: 20 }, () => rep('HIT', 4)), drop: 0, rounds: 2 },
  { id: '(r60)', what: 'a whole round of 10 HIT in 3 consecutive frames 4+4+2 @60 Hz (realistic worst per kind)', F: F60, plan: [rep('HIT', 4), rep('HIT', 4), rep('HIT', 2)], drop: 0, twoFrame: true, gap: (100 + W_OFF - LEAD) / 7 },   // at the 3rd frame 2 onsets are fixed; 6 + 2 move; binding: (hi_last - now - LEAD) / 7
  { id: '(r240)', what: 'the same 4+4+2 @240 Hz', F: F240, plan: [rep('HIT', 4), rep('HIT', 4), rep('HIT', 2)], drop: 0, twoFrame: true, gap: (100 + 2 * F240) / 9 },   // 1st fixed; 9 move; (hi_last - a) / 9
  { id: '(r240t)', what: '4+4+2 @240 Hz with hand-over tasks 0.25 ms apart (verotty r2: the spacing the r2 doc got wrong)', F: F240,
    plan: [0, 1, 2].map(f => rep('HIT', f < 2 ? 4 : 2).map((k, i) => ({ k, dt: 0.25 * (i + 1) }))), drop: 0, twoFrame: true, gapMin: (100 + 2 * F240) / 9 },   // later tasks only raise the bounds
  { id: '(f)', what: '4 HIT + 4 DRAWN (interleaved) in ONE frame @60 Hz', F: F60, plan: [['HIT', 'DRAWN', 'HIT', 'DRAWN', 'HIT', 'DRAWN', 'HIT', 'DRAWN']], drop: 0 },
  { id: '(b120)', what: '(b) @120 Hz', F: F120, plan: [rep('HIT', 4), ['HIT']], drop: 0, twoFrame: true, gap: (100 + F120) / 4 },
  { id: '(b240)', what: '(b) @240 Hz', F: F240, plan: [rep('HIT', 4), ['HIT']], drop: 0, twoFrame: true, gap: (100 + F240) / 4 },
  { id: '(c240)', what: '(c) @240 Hz', F: F240, plan: [rep('HIT', 2), rep('HIT', 3)], drop: 0, twoFrame: true },
  { id: '(bT)', what: '(b) TURBO, CHEST (committed, table offset 110) @60 Hz', F: F60, plan: [rep('CHEST', 4), ['CHEST']], drop: 0, turbo: true, twoFrame: true },
  { id: '(44-60)', what: '4 HIT in frame N + 4 in N+1 @60 Hz', F: F60, plan: [rep('HIT', 4), rep('HIT', 4)], drop: 0, twoFrame: true, gap: (100 + F60) / 7 },   // 1st fixed; 3 + 4 move; (hi_last - a) / 7
  { id: '(44-240)', what: '4 HIT in frame N + 4 in N+1 @240 Hz', F: F240, plan: [rep('HIT', 4), rep('HIT', 4)], drop: 0, twoFrame: true, gap: (100 + F240) / 7 },
  { id: 'R5', what: '12 HIT of 3 frames (4+4+4) handed over at ONE instant (verotty r2 R5: 0 ms gap in r2, r3 1.25 ms) @60 Hz', F: F60, plan: [[], [], sameInstant(F60, [4, 4, 4]).flat()], drop: 0, twoFrame: true, gap: 100 / 11 },   // one instant, none fixed (w - 15 > now + LEAD - 15): 12 move; pair (11, 0): 100 / 11
  { id: 'R5b', what: '10 HIT of 3 frames (4+4+2) handed over at ONE instant @240 Hz', F: F240, plan: [[], [], sameInstant(F240, [4, 4, 2]).flat()], drop: 0, twoFrame: true, gap: 100 / 9 },
  { id: 'R5c', what: 'HINGE: a frame\'s 4 lids + the next frame\'s lid at ONE instant (the real-run 0.0 ms pair) @240 Hz turbo', F: F240, plan: [[], [...rep('HINGE', 4).map(k => ({ k, frame: -F240 })), 'HINGE']], drop: 0, turbo: true, twoFrame: true, gap: 100 / 4 },   // lid w = hand-over + 9 < now + LEAD: the 1st is fixed; 4 move; (hi - a) / 4
  { id: '(g)', what: '5 lids handed over in ONE callback for 5 later frames (40 ms stagger, JIT) @60 Hz turbo', F: F60, jit: [60, 100, 140, 180, 220], drop: 0, turbo: true },
  { id: '(h)', what: '6 lids shown in ONE frame after a stall (JIT, all events past) @60 Hz turbo', F: F60, jit: [-200, -160, -120, -80, -40, -1], drop: 2, turbo: true },
  { id: '(i)', what: '6 HIT in one task, NO document timeline and NO game frame (frame unknown)', F: F60, plan: [rep('HIT', 6)], drop: 0, noTimeline: true, noFrame: true, fallback: { frameNone: 6 } },
  { id: '(i2)', what: '6 HIT in one frame, NO document timeline, game frame passed', F: F60, plan: [rep('HIT', 6)], drop: 2, noTimeline: true },
  // the verifiers' cases (output/s14-burst-verify/VERDICT.md §2), expectations under Tim's ruling with the game frame
  { id: 'X1', what: '5 HIT in frame N + 5 in N+1 @60 Hz', F: F60, plan: [rep('HIT', 5), rep('HIT', 5)], drop: 2, twoFrame: true },
  { id: 'X2', what: '4 HIT + 4 CHEST + 4 SINK in ONE frame @60 Hz turbo', F: F60, plan: [[...rep('HIT', 4), ...rep('CHEST', 4), ...rep('SINK', 4)]], drop: 0, turbo: true },
  { id: 'X3', what: '100 consecutive frames x 4 HIT @60 Hz turbo', F: F60, plan: Array.from({ length: 100 }, () => rep('HIT', 4)), drop: 0, turbo: true },
  { id: 'X3b', what: '100 consecutive frames x 5 HIT @60 Hz turbo (exactly one dropped per frame)', F: F60, plan: Array.from({ length: 100 }, () => rep('HIT', 5)), drop: 100, turbo: true },
  { id: 'X4', what: '5 HIT + 1 DRAWN in ONE frame @60 Hz', F: F60, plan: [[...rep('HIT', 5), 'DRAWN']], drop: 1, dropCue: 'HIT' },
  { id: 'X5', what: '4 HIT in frame N; the 5th belongs to frame N+1, its task runs 3 ms into N+1 @60 Hz', F: F60, plan: [rep('HIT', 4), [{ k: 'HIT', dt: 3 }]], drop: 0, twoFrame: true },
  { id: 'X6', what: '5 HIT of ONE frame, the 5th task 40 ms later (m1: now keyed on the frame -> dropped)', F: F60, plan: [[...rep('HIT', 4), { k: 'HIT', dt: 40 }]], drop: 1, m1: true },
  { id: 'X7', what: '6 HIT of ONE frame, tasks 15 ms apart (m1: 2 dropped)', F: F60, plan: [[0, 15, 30, 45, 60, 75].map(dt => ({ k: 'HIT', dt }))], drop: 2, m1: true },
  { id: 'X8', what: 'reduced motion, 5 HIT in ONE frame', F: F60, plan: [rep('HIT', 5)], drop: 1, rm: true },
  { id: 'X9', what: '4 HIT of frame N handed over after frame N+1 (timeline = N+1) + 1 HIT of N+1 (M1: the game frame keeps them apart)', F: F60,
    plan: [[], [...rep('HIT', 4).map(k => ({ k, frame: -F60 })), 'HIT']], drop: 0, twoFrame: true },
  { id: 'X9fb', what: 'X9 WITHOUT the game frame (module fallback, counted): the timeline guess groups 5 -> 1 dropped (documented residual)', F: F60,
    plan: [[], rep('HIT', 5)], drop: 1, noFrame: true, fallback: { frameFallback: 5 } },
  { id: 'X10', what: 'two rounds x 4 HIT in ONE frame', F: F60, plan: [rep('HIT', 4)], drop: 0, rounds: 2 },
  { id: 'X11', what: '3 consecutive frames x 5 HIT @240 Hz', F: F240, plan: [rep('HIT', 5), rep('HIT', 5), rep('HIT', 5)], drop: 3, twoFrame: true },
];

async function runCase(file, C) {
  const I = await instance(file, { timeline: !C.noTimeline }); hookGains(I); I.turbo(!!C.turbo); if (C.rm) I.A.setReduced(true);
  const out = [];
  for (let r = 0; r < (C.rounds || 1); r++) {
    if (r) { I.S.vt += 3000; I.S.tl = I.S.vt; I.turbo(!!C.turbo); }     // the next round: every voice of the last one has ended
    const recs = (C.jit ? jit(I, C.F, C.jit, C) : frames(I, C.F, C.plan, C)).filter(x => x && PLAY[x.cue] && x.status);
    const kept = recs.filter(x => x.status === 'played'), dropped = recs.filter(x => x.status !== 'played');
    const st = {}; dropped.forEach(x => { const k = x.cue + ':' + x.status; st[k] = (st[k] || 0) + 1; });
    out.push({ recs, kept: kept.length, dropped: dropped.length, st, lags: kept.map(lagOf), raw: kept.map(x => (x.when - x.target) * 1000),
      starts: recs.map(x => x.status === 'played' ? Math.round(x.when * 1e6) / 1e3 : null), first: recs.map(x => x.status === 'played' ? Math.round((x.firstWhen ?? x.when) * 1e6) / 1e3 : null), peak: peakDb(I, recs), audit: audit(recs, 100) });
  }
  return { R: out, burst: I.A.state().burst || null };
}
const fmtLags = l => l.length > 12 ? `[${l.slice(0, 8).join(',')}, … ${l.length} cues]` : `[${l.join(',')}]`;
function judge(C, res, isNew) {
  const R = res.R, r0 = R[0], why = [];
  if (!R.every(r => r.dropped === C.drop)) why.push(`dropped ${R.map(r => r.dropped).join('/')} != ${C.drop}`);
  if (!R.every(r => r.recs.every(x => x.status === 'played' || x.status === 'dropped-burst'))) why.push('a drop other than dropped-burst');
  if (C.dropCue && !r0.recs.filter(x => x.status !== 'played').every(x => x.cue === C.dropCue)) why.push('dropped the wrong cue');
  if (!R.every(r => r.lags.every(x => x >= -0.05 && x <= 100.05))) why.push('lag vs target outside [0, 100] ms');
  R.forEach(r => why.push(...r.audit.bad));
  if (isNew) {
    const ck = r0.recs.filter(x => x.status === 'played' || x.status === 'dropped-burst');
    if (!C.noFrame && !ck.every(x => x.frameSrc === 'game')) why.push('a CHOKE cue without the game frame');
    const want = C.fallback || {}, got = { frameFallback: 0, frameNone: 0, orderBound: 0 };
    Object.values(res.burst || {}).forEach(b => { got.frameFallback += b.frameFallback; got.frameNone += b.frameNone; got.orderBound += b.orderBound; });
    for (const k of ['frameFallback', 'frameNone', 'orderBound']) if ((want[k] || 0) * R.length !== got[k]) why.push(`${k} ${got[k]} != ${(want[k] || 0) * R.length}`);
    const db = Object.values(res.burst || {}).reduce((s, b) => s + b.droppedBurst, 0);
    if (db !== R.reduce((s, r) => s + r.dropped, 0)) why.push(`state().burst droppedBurst ${db} != logged ${R.reduce((s, r) => s + r.dropped, 0)}`);
    if (C.gap != null && Math.abs(r0.audit.minGap - C.gap) > 1e-3) why.push(`min gap ${r0.audit.minGap} != derived ${C.gap.toFixed(3)}`);
    if (C.gapMin != null && !(r0.audit.minGap >= C.gapMin - 1e-3)) why.push(`min gap ${r0.audit.minGap} < same-instant figure ${C.gapMin.toFixed(3)}`);
  }
  let extra = '';
  if (C.rounds === 2 && C.plan.length > 1) {
    const per = []; for (let f = 0, i = 0; f < C.plan.length; f++) { const n = C.plan[f].length, ls = r0.recs.slice(i, i + n).filter(x => x.status === 'played').map(lagOf); i += n; per.push(ls.length ? Math.max(...ls) : null); }
    const a = Math.max(...per.slice(0, 10).filter(x => x != null)), b = Math.max(...per.slice(10).filter(x => x != null));
    const same = R[0].raw.length === R[1].raw.length && R[0].raw.every((x, i) => Math.abs(x - R[1].raw[i]) < 1e-3);
    if (!same) why.push('round 2 != round 1'); if (b > 100.05) why.push('lag grows');
    extra = ` | max lag per frame ${JSON.stringify(per)} | frames 1-10 max ${a} · 11-20 max ${b} | round 2 ${same ? '==' : '!='} round 1`;
  }
  return { ok: !why.length, why, extra };
}
function line(tag, C, res, isNew) {
  const r0 = res.R[0], j = judge(C, res, isNew), b = res.burst ? Object.entries(res.burst).map(([k, v]) => `${k} ${v.droppedBurst}/${v.spreadCapped}/${v.respread ?? '-'}/${v.orderBound ?? '-'}/${v.frameFallback}/${v.frameNone}`).join(' ') : '-';
  const gd = C.gap != null ? ' (derived ' + C.gap.toFixed(3) + ')' : C.gapMin != null ? ' (>= ' + C.gapMin.toFixed(3) + ')' : '';
  const s = `${tag} ${C.id} ${C.what}: expected dropped ${C.drop} | actual kept ${r0.kept} dropped ${r0.dropped} ${JSON.stringify(r0.st)} | lag vs own frame ms ${fmtLags(r0.lags)} max ${r0.lags.length ? Math.max(...r0.lags) : '-'} | min same-kind gap ${r0.audit.minGap} ms${gd} | order/lag/spacing faults ${r0.audit.n.order}/${r0.audit.n.lag}/${r0.audit.n.spacing} | counts dropped/spread/respread/orderBound/fallback/none ${b}${j.extra} | peak ${r0.peak} dB over one voice | ${j.ok ? 'PASS' : 'FAIL: ' + j.why.slice(0, 4).join('; ')}`;
  return [s, j.ok, j];
}

// ---- M1, the REAL game hand-over (verotty r2 M1: the 3-slot impact pool) ----
// giveCommitted() and landContact() and their constants are taken VERBATIM from js/game.js (the text between their own braces) and run in
// the module's vm with minimal stubs (afterCommit = a task queue run after the NEXT frame's rendering update, the worst case for the
// timeline guess). 5 HIT land in ONE frame T; IMPACT_POOL 3 (js/cannon-rig.js:30) -> the 4th and 5th impacts steal the slots of the 1st
// and 2nd, whose `shown` resolves null (:288 / :315). Expected (Tim's ruling): all 5 keyed on frame T (frameSrc 'game'), 4 played, the
// 5th dropped-burst, 0 fallbacks. PS2: the same without a landing frame (no document timeline: landFrame null) -> the stolen ones fall back,
// counted. Must-fail control: the S14 r2 js/game.js (stolen impacts passed no frame) -> 2 'timeline' cues.
function extractFn(src, head) {
  const i = src.indexOf(head); if (i < 0) throw new Error('not found in game.js: ' + head);
  for (let k = src.indexOf('{', i), d = 0; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
  throw new Error('unbalanced: ' + head);
}
const lineOf = (src, re) => { const m = src.match(re); if (!m) throw new Error('line not found: ' + re); return m[0]; };
async function steal(gameFile, C) {
  const I = await instance(MODULE, { timeline: !C.noTimeline }), { A, S } = I, src = fs.readFileSync(gameFile, 'utf8').replace(/\r\n/g, '\n');
  const F = F60, T = Math.ceil(S.vt / F + 1) * F, tasks = [], recs = [];
  const code = `(function () {
    var A = window.KenoAudio, cueQueue = [];
    function frameInterval() { return ${F}; } function frameAt(t) { return t; } function trace() {} function isRM() { return false; }
    function startFrameLoop() {} function rmLandVisible() { return function () { return true; }; } function afterCommit(f) { window.__tasks.push(f); }
    ${lineOf(src, /^const PRESENT_MS[^\n]*/m)}
    ${lineOf(src, /^const ANCHOR_MARGIN_MS[^\n]*/m)}
    ${lineOf(src, /^const offOf[^\n]*/m)}
    ${extractFn(src, 'function giveCommitted(')}
    ${extractFn(src, 'function landContact(')}
    window.__land = function (q, frameTs, shownP) { cueQueue.push(q); return landContact(q, frameTs, shownP, null); };
  })();`;
  I.ctxSandbox.__tasks = tasks; vm.runInContext(code, I.ctxSandbox, { filename: path.basename(gameFile) + ' (extracted)' });
  S.tl = C.noTimeline ? S.tl : T; S.vt = T + 0.5;
  const landFrame = C.noTimeline ? null : T;                       // js/cannon.js:346 returns document.timeline.currentTime, or null
  for (let k = 0; k < 5; k++) {
    const q = { name: 'HIT', play: A.playBoatHit, contact: true, policy: true, k, wait: false, why: '' };
    const stolen = k < 2;                                           // the 4th and 5th impacts steal slots 1 and 2
    I.ctxSandbox.__land(q, landFrame, Promise.resolve(stolen ? null : T + (C.drawnLater || 0) * F));
  }
  await flush();                                                    // the shown promises resolve -> giveCommitted -> afterCommit tasks
  S.tl = T + F; S.vt = T + F + 1;                                   // the tasks run after the NEXT frame's rendering update
  for (const f of tasks) { f(); recs.push(A.log().slice(-1)[0]); }
  return { recs, burst: A.state().burst || {}, T };
}
const STEAL = [
  { id: 'PS1', what: '5 HIT land in ONE frame, impacts 1-2 stolen (pool 3), tasks after the next frame', drop: 1, src: { game: 5 }, frame: true, fb: 0 },
  { id: 'PS2', what: 'the same with NO landing frame (no document timeline): no key exists, all 5 fall back (own groups, never dropped), counted', drop: 0, noTimeline: true, src: { none: 5 }, fb: 5 },
  { id: 'PS3', what: 'verotty r3 F1: the 3 drawn impacts first DRAW 3 frames after the landing frame, 2 stolen: ONE landing = ONE key (landFrame) for all 5', drop: 1, drawnLater: 3, src: { game: 5 }, fb: 0, oneKey: true },
];
function stealLine(tag, C, r) {
  const srcs = {}; r.recs.forEach(x => { srcs[x.frameSrc] = (srcs[x.frameSrc] || 0) + 1; });
  const dropped = r.recs.filter(x => x.status === 'dropped-burst').length, fb = (r.burst.HIT || {}).frameFallback + (r.burst.HIT || {}).frameNone;
  const norm = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]]));
  const keys = [...new Set(r.recs.map(x => x.frame))], oneKey = !C.oneKey || (keys.length === 1 && keys[0] === r.T);
  const ok = dropped === C.drop && norm(srcs) === norm(C.src) && fb === C.fb && oneKey && r.recs.every(x => x.status === 'played' || x.status === 'dropped-burst');
  return [`${tag} ${C.id} ${C.what}: frameSrc ${JSON.stringify(srcs)} (expected ${JSON.stringify(C.src)}) | frames ${JSON.stringify([...new Set(r.recs.map(x => x.frame))])} | statuses ${r.recs.map(x => x.status).join(',')} | fallback+none counted ${fb} (expected ${C.fb}) | ${ok ? 'PASS' : 'FAIL'}`, ok];
}

const results = { new: {}, old: {}, r1: {}, r2: {} }; let allNew = true;
console.log(`S14 r4 burst check · module ${path.relative(HERE, MODULE)} · control A ${path.relative(HERE, PRE)} · control B ${path.relative(HERE, R1)} · control C ${path.relative(HERE, R2)} · control E ${path.relative(HERE, GAME_R3)} · LAT ${LAT_MS} ms · lag = start - target (0 = on its frame's picture) · counts per cue since load`);
for (const C of CASES) { const res = await runCase(MODULE, C); results.new[C.id] = res; const [s, ok] = line('NEW', C, res, true); allNew = allNew && ok; console.log(s); }
{ const G = id => results.new[id].R[0].audit.minGap, f = x => x.toFixed(3);
  console.log(`MIN SAME-KIND GAP (ms, measured | derived, r4 closed form): 4+1 @60 ${G('(b)')} | (100+F)/4 = ${f((100 + F60) / 4)} · 4+4 @60 ${G('(44-60)')} | (100+F)/7 = ${f((100 + F60) / 7)} · 4+4+2 @60 ${G('(r60)')} | (100+15-LEAD)/7 = ${f((100 + W_OFF - LEAD) / 7)} · 4+1 @240 ${G('(b240)')} | ${f((100 + F240) / 4)} · 4+4 @240 ${G('(44-240)')} | ${f((100 + F240) / 7)} · 4+4+2 @240 ${G('(r240)')} | (100+2F)/9 = ${f((100 + 2 * F240) / 9)} · 4+4+2 @240 tasks 0.25 ms apart ${G('(r240t)')} (>= ${f((100 + 2 * F240) / 9)}) · one instant (100 / (count - 1)): 4+4+4 ${G('R5')} | ${f(100 / 11)} · 4+4+2 ${G('R5b')} | ${f(100 / 9)}`); }
let stealOk = true, caughtD = false, caughtE = false;
for (const C of STEAL) { const r = await steal(GAME, C); const [s, ok] = stealLine('NEW', C, r); stealOk = stealOk && ok; console.log(s); }
allNew = allNew && stealOk;
let caughtA = false, caughtB = false, caughtC = false;
const haveA = fs.existsSync(PRE), haveB = fs.existsSync(R1), haveC = fs.existsSync(R2), haveD = fs.existsSync(GAME_R2);
if (haveA) {
  for (const C of CASES) { if (C.id === 'X3' || C.id === 'X3b') continue; const res = await runCase(PRE, C); results.old[C.id] = res; const [s, ok] = line('CONTROL-A(pre)', C, res, false); if (C.twoFrame && !ok) caughtA = true; console.log(s); }
  console.log(`MUST-FAIL CONTROL A: the pre-change TIME rule ${caughtA ? 'FAILS' : 'does NOT fail'} a 2-frame case (${CASES.filter(C => C.twoFrame && results.old[C.id] && results.old[C.id].R[0].dropped !== C.drop).map(C => C.id + ' dropped ' + results.old[C.id].R[0].dropped).join(', ') || 'none'}) -> ${caughtA ? 'instrument catches the old rule: OK' : 'CONTROL NOT CAUGHT: FAIL'}`);
  const same = CASES.filter(C => results.old[C.id] && !C.m1 && results.old[C.id].R.every(r => r.dropped === 0)).map(C => [C.id, JSON.stringify(results.old[C.id].R.map(r => r.starts)) === JSON.stringify(results.new[C.id].R.map(r => r.starts))]);
  const prefix = CASES.filter(C => results.old[C.id] && !C.m1 && results.old[C.id].R.some(r => r.dropped > 0) && !C.noTimeline).map(C => { const o = results.old[C.id].R[0], n = results.new[C.id].R[0], k = o.recs.findIndex(x => x.status !== 'played'); return [C.id, JSON.stringify(o.starts.slice(0, k)) === JSON.stringify(n.first.slice(0, k))]; });
  const regOk = same.every(x => x[1]) && prefix.every(x => x[1]);
  console.log(`REGRESSION: identical start times where the old rule dropped nothing ${JSON.stringify(same)} · first placements identical up to the old rule's first drop (r4: a later spread may move them) ${JSON.stringify(prefix)} -> ${regOk ? 'PASS' : 'FAIL'}`);
  allNew = allNew && regOk;
} else console.log(`MUST-FAIL CONTROL A: pre-change module not found at ${PRE} -> NOT RUN`);
if (haveB) {   // order-independent: the ORDER count of the audit itself, never a label that survived a truncated list
  const orderFail = [], x9 = [];
  for (const C of CASES) { if (C.id === 'X3' || C.id === 'X3b') continue; const res = await runCase(R1, C); results.r1[C.id] = res; const [s, ok] = line('CONTROL-B(r1)', C, res, false); console.log(s);
    if (res.R.some(r => r.audit.n.order > 0)) orderFail.push(C.id); if (C.id === 'X9' && !ok) x9.push(C.id); }
  caughtB = orderFail.length > 0 && x9.length > 0;
  console.log(`MUST-FAIL CONTROL B: the S14 r1 module has ORDER faults (audit count > 0) in [${orderFail.join(', ')}] and X9 ${x9.length ? 'FAILS' : 'passes'} -> ${caughtB ? 'instrument catches the r1 blocker + M1: OK' : 'CONTROL NOT CAUGHT: FAIL'}`);
} else console.log(`MUST-FAIL CONTROL B: r1 module not found at ${R1} -> NOT RUN`);
if (haveC) {   // the S14 r2 module: the 0 ms pair (R5 / R5c) must be caught as an ORDER fault
  const zero = [];
  for (const C of CASES.filter(C => /^R5/.test(C.id))) { const res = await runCase(R2, C); results.r2[C.id] = res; const [s] = line('CONTROL-C(r2)', C, res, false); console.log(s); if (res.R.some(r => r.audit.n.order > 0)) zero.push(C.id); }
  caughtC = zero.length > 0;
  console.log(`MUST-FAIL CONTROL C: the S14 r2 module puts two kept onsets 0 ms apart (ORDER) in [${zero.join(', ')}] -> ${caughtC ? 'instrument catches the r2 zero gap: OK' : 'CONTROL NOT CAUGHT: FAIL'}`);
} else console.log(`MUST-FAIL CONTROL C: r2 module not found at ${R2} -> NOT RUN`);
if (haveD) {   // the S14 r2 js/game.js: a stolen impact passed no frame -> PS1 must FAIL
  const r = await steal(GAME_R2, STEAL[0]), [s, ok] = stealLine('CONTROL-D(r2 game.js)', STEAL[0], r); console.log(s); caughtD = !ok;
  console.log(`MUST-FAIL CONTROL D: the S14 r2 hand-over ${caughtD ? 'FAILS' : 'passes'} PS1 -> ${caughtD ? 'instrument catches the stolen-impact fallback: OK' : 'CONTROL NOT CAUGHT: FAIL'}`);
} else console.log(`MUST-FAIL CONTROL D: r2 game.js not found at ${GAME_R2} -> NOT RUN`);
if (fs.existsSync(GAME_R3)) {   // the S14 r3 js/game.js: drawn impacts keyed on the rig's draw frame -> one landing in two groups -> PS3 must FAIL
  const r = await steal(GAME_R3, STEAL[2]), [s, ok] = stealLine('CONTROL-E(r3 game.js)', STEAL[2], r); console.log(s); caughtE = !ok;
  console.log(`MUST-FAIL CONTROL E: the S14 r3 hand-over ${caughtE ? 'FAILS' : 'passes'} PS3 -> ${caughtE ? 'instrument catches the one-landing-two-keys split: OK' : 'CONTROL NOT CAUGHT: FAIL'}`);
} else console.log(`MUST-FAIL CONTROL E: r3 game.js not found at ${GAME_R3} -> NOT RUN`);
const pass = allNew && caughtA && caughtB && caughtC && caughtD && caughtE;
console.log(`RESULT ${pass ? 'PASS' : 'FAIL'}: new rule ${allNew ? 'all cases as expected (drops, order, lag, spacing, frame source, counts, stolen impacts)' : 'FAILED a case'}; control A ${caughtA ? 'caught' : 'NOT caught'}; control B ${caughtB ? 'caught' : 'NOT caught'}; control C ${caughtC ? 'caught' : 'NOT caught'}; control D ${caughtD ? 'caught' : 'NOT caught'}; control E ${caughtE ? 'caught' : 'NOT caught'}`);
process.exit(pass ? 0 : 1);

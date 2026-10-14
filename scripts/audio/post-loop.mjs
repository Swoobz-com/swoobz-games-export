// WI-10 loop post for MUSIC and AMBIENCE (AUDIO-SPEC r3.1 D "Loop construction", "Seam verification"; C loudness targets).
//
//   Music:    tempo (onset-comb) -> first downbeat -> body = an integer number of bars (<= 48 s, multiple of 4 bars) ->
//             equal-power crossfade of the 80 ms AFTER the cut end onto the head -> gain to -24 LUFS-I (TP <= -3) ->
//             seam metric -> hard-cut CONTROL (must fail) -> Opus 48 kbps stereo + AAC m4a
//   Ambience: the 20 s tile; same 80 ms crossfade built from the tile's own last 80 ms; -32 LUFS-I (TP <= -6); Opus 32 kbps
//
// SEAM METRIC (spec D): spectral flux at the seam <= p95 of the in-loop flux, AND the sample jump across the seam <= 0.02 FS.
// THE CONTROL: the same material hard-spliced at a point that is not on a beat. The metric must flag it. If it does not,
// the metric is blind for this material and the candidate is NOT judged a pass ("a gate that cannot fail is not a gate");
// the CLI selftest then exits 2.
//
//   node scripts/audio/post-loop.mjs --selftest        synthetic loop passes AND the hard-cut control fails (exit 0 / 1)
//   (called by post.mjs for every music / ambience candidate)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { AUDIO_SRC, ROOT, ensureDir, safeName } from './lib/common.mjs';
import { CLASSES } from './lib/slots.mjs';
import { loopMonoSafe } from './lib/rules.mjs';
import { loadKit } from './lib/promptkit.mjs';
import { SR, MONO, clipCount, clipRuns, dbfs, decodeF32, estimateTempo, ffmpegVersion, measureLoudness, percentile, phaseMean, probeFile, run, samplePeak, spectralFlux, writeWavF32 } from './lib/audio.mjs';

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const CROSSFADE_MS = 80;
const AMBIENCE_CROSSFADE_S = 2.0;
const SEAM_JUMP_MAX = 0.02;
const MAX_BODY_S = 48;
const BARLINE_TOLERANCE = 1.2; // seam flux may be up to 1.2x the strongest other bar line (the crossfade bulges correlated material by up to 3 dB)

// ------------------------------------------------------------------------------------------------------------
// building a loop body
// ------------------------------------------------------------------------------------------------------------
/** Equal-power crossfade: head[i] = x[s+i]*sin + x[s+L+i]*cos over fadeN samples; returns the body (L samples/channel). */
export function makeLoopBody(chs, s, L, fadeN) {
  return chs.map((x) => {
    const out = new Float32Array(L);
    for (let i = 0; i < L; i++) out[i] = x[s + i];
    for (let i = 0; i < fadeN; i++) {
      const th = (Math.PI / 2) * (i / fadeN);
      out[i] = x[s + i] * Math.sin(th) + x[s + L + i] * Math.cos(th);
    }
    return out;
  });
}

/** The jump at the wrap: |body[0] - body[L-1]| per channel, max over channels. */
export const wrapJump = (body) => Math.max(...body.map((c) => Math.abs(c[0] - c[c.length - 1])));

const repeat = (chs, k) =>
  chs.map((c) => {
    const o = new Float32Array(c.length * k);
    for (let i = 0; i < k; i++) o.set(c, i * c.length);
    return o;
  });

/** Spectral flux of mono signal x at a seam sample index, versus the p95 of the flux in a clean interior window. */
export function fluxAtSeam(x, seam, { interior = null } = {}) {
  const { flux, hop, size } = spectralFlux(x, SR, { size: 2048, hop: 512 });
  const centre = (f) => f * hop + size / 2;
  // The seam's flux is the max over the frames centred within +-15 ms of the seam (three 10.7 ms hops). A wider window made
  // the max of ~7 frames of a healthy noise-like signal exceed its own p95 about a third of the time (measured on the
  // pilot ambience tiles), which would reject good seams for the wrong reason.
  const win = Math.round(0.015 * SR);
  let seamFlux = 0;
  for (let f = 0; f < flux.length; f++) if (Math.abs(centre(f) - seam) <= win) seamFlux = Math.max(seamFlux, flux[f]);
  const [a, b] = interior ?? [Math.round(0.1 * SR), x.length - Math.round(0.1 * SR)];
  const vals = [];
  for (let f = 1; f < flux.length; f++) {
    const c = centre(f);
    if (c >= a && c <= b && Math.abs(c - seam) > Math.round(0.12 * SR)) vals.push(flux[f]);
  }
  return { seamFlux, p95: percentile(vals, 0.95), n: vals.length };
}

/** Beat-grid phase continuity at a seam. The spec's flux + jump pair cannot see a RHYTHMIC STUMBLE (a loop cut 0.37 of a
 *  beat short restarts on a drum attack, which is just another attack: flux 271 vs the downbeat's 325, jump 0.016 FS, both
 *  inside the limits). So a third term: estimate the beat-grid phase in the 6 s BEFORE the seam and the 6 s AFTER it
 *  (circular mean of the onset-flux times modulo the beat), and require them to agree within 20 ms. Seamless loop: ~0 ms.
 *  The 0.37-beat control: ~220 ms. Inconclusive when either side has no beat evidence (resultant length < 0.15). */
export function gridPhase(mono, seamSample, beatS, { spanS = 6, fl: flIn = null } = {}) {
  const hop = 480;
  const fl = flIn ?? spectralFlux(mono, SR, { size: 1024, hop, maxHz: 6000 });
  const t = (f) => (f * hop + 512) / SR;
  const T = seamSample / SR;
  const region = (lo, hi) => {
    const idx = [];
    for (let f = 0; f < fl.flux.length; f++) if (t(f) >= lo && t(f) < hi) idx.push(f);
    if (idx.length < 20) return null;
    const med = percentile(idx.map((f) => fl.flux[f]), 0.5);
    let re = 0;
    let im = 0;
    let w = 0;
    for (const f of idx) {
      const wt = Math.max(0, fl.flux[f] - med);
      const ang = (2 * Math.PI * t(f)) / beatS;
      re += wt * Math.cos(ang);
      im += wt * Math.sin(ang);
      w += wt;
    }
    if (w <= 0) return null;
    return { phaseS: (Math.atan2(im, re) / (2 * Math.PI)) * beatS, R: Math.hypot(re, im) / w };
  };
  const before = region(Math.max(0, T - spanS), T - 0.05);
  const after = region(T + 0.05, Math.min(mono.length / SR, T + spanS));
  if (!before || !after || before.R < 0.15 || after.R < 0.15) return { inconclusive: true, deltaMs: null, Rbefore: before?.R ?? null, Rafter: after?.R ?? null };
  let d = after.phaseS - before.phaseS;
  d = ((((d + beatS / 2) % beatS) + beatS) % beatS) - beatS / 2;
  return { inconclusive: false, deltaMs: d * 1000, Rbefore: before.R, Rafter: after.R };
}
const GRID_TOLERANCE_MS = 20;
const GRID_BASELINE_FACTOR = 1.5; // limit = max(20 ms, 1.5 x the worst interior baseline delta)

/** Max flux within +-40 ms of `centre` in an already-computed flux series. */
function fluxNear(fl, centre) {
  const { flux, hop, size } = fl;
  let m = 0;
  const win = Math.round(0.04 * SR);
  for (let f = 0; f < flux.length; f++) if (Math.abs(f * hop + size / 2 - centre) <= win) m = Math.max(m, flux[f]);
  return m;
}

/** The seam metric on a loop body: 3x concatenation, seams at L and 2L, interior = the middle copy minus its edges.
 *  Pass = flux AND jump AND (for music) grid-phase continuity.
 *   - jump: |x[L] - x[L-1]| <= 0.02 FS (spec D, literal).
 *   - flux: the spec says "<= the p95 of the in-loop flux". Taken literally that FAILS A PERFECT LOOP whenever the cut
 *     sits on a downbeat attack that is the strongest event in the loop (the synthetic placeholder: seam flux 351 vs p95
 *     114, while every other downbeat reads 325-355). So when the loop is bar-aligned (`barSamples` given) the threshold
 *     is max(p95 of all frames, 1.2 x the strongest OTHER bar-line flux): the seam must be no bigger an event than the
 *     loop's own bar lines. Ambience has no bar grid and uses the literal p95. Amendment recorded in the report.
 *   - grid: see gridPhase (an addition: the pair above cannot see a rhythmic stumble). */
export function seamMetric(body, { barSamples = null, beatS = null } = {}) {
  const L = body[0].length;
  const triple = repeat(body, 3);
  const mono = MONO(triple);
  const edge = Math.round(0.1 * SR);
  const fl = spectralFlux(mono, SR, { size: 2048, hop: 512 });
  const f1 = fluxAtSeam(mono, L, { interior: [L + edge, 2 * L - edge] });
  const f2 = fluxAtSeam(mono, 2 * L, { interior: [L + edge, 2 * L - edge] });
  const jump = Math.max(...triple.map((c) => Math.max(Math.abs(c[L] - c[L - 1]), Math.abs(c[2 * L] - c[2 * L - 1]))));
  const seamFlux = Math.max(f1.seamFlux, f2.seamFlux);
  const p95 = f1.p95;
  let barMax = null;
  if (barSamples) {
    barMax = 0;
    const bars = Math.floor(L / barSamples);
    for (let j = 1; j < bars; j++) barMax = Math.max(barMax, fluxNear(fl, L + j * barSamples));
  }
  const threshold = barMax !== null ? Math.max(p95, BARLINE_TOLERANCE * barMax) : p95;
  const fluxOk = seamFlux <= threshold;
  const jumpOk = jump <= SEAM_JUMP_MAX;
  let grid = null;
  let gridOk = true;
  if (beatS) {
    const flG = spectralFlux(mono, SR, { size: 1024, hop: 480, maxHz: 6000 });
    const g1 = gridPhase(mono, L, beatS, { fl: flG });
    const g2 = gridPhase(mono, 2 * L, beatS, { fl: flG });
    // BASELINE: the same phase comparison at interior points of the middle copy (no seam there). Real generated music is not
    // quantised, so its grid phase wanders by tens of ms between phrases; a seam is judged against that natural wander.
    const baseline = [0.25, 0.4, 0.6, 0.75].map((f) => gridPhase(mono, L + Math.round(f * L), beatS, { fl: flG })).filter((g) => !g.inconclusive).map((g) => Math.abs(g.deltaMs));
    grid = { first: g1, second: g2, baselineMs: baseline };
    const ds = [g1, g2].filter((g) => !g.inconclusive).map((g) => Math.abs(g.deltaMs));
    grid.deltaMs = ds.length ? Math.max(...ds) : null;
    grid.limitMs = Math.max(GRID_TOLERANCE_MS, baseline.length ? GRID_BASELINE_FACTOR * Math.max(...baseline) : 0);
    gridOk = ds.length === 0 ? true : grid.deltaMs <= grid.limitMs;
    grid.inconclusive = ds.length === 0;
  }
  return { seamFlux, p95, barMax, threshold, fluxOk, jump, jumpOk, grid, gridOk, pass: fluxOk && jumpOk && gridOk };
}

/** The control: a hard splice of two non-adjacent regions at a point that is not on a beat. Measured at the splice with
 *  the same three terms; it must FAIL at least one. */
export function hardCutControl(body, beatSamples, { level = false } = {}) {
  const L = body[0].length;
  // a: 0.37 of a beat past a beat line near 31% of the body; b: a non-beat-multiple later
  let a = Math.round(Math.floor((L * 0.31) / beatSamples) * beatSamples + 0.37 * beatSamples);
  let b = Math.min(L - Math.round(0.5 * SR), Math.round(a + 2.43 * beatSamples + 5 * beatSamples));
  if (level) {
    // AMBIENCE has no beat grid and its level wanders 10-20 dB across a tile, so the defect to catch is a LEVEL / spectrum
    // jump: splice from the END of the quietest 0.25 s block straight into the START of the loudest one
    const blk = Math.round(0.25 * SR);
    const mono0 = MONO(body);
    let q = { e: Infinity, i: 0 };
    let l = { e: -1, i: 0 };
    for (let i = 0; i + blk <= L; i += blk) {
      let e = 0;
      for (let k = 0; k < blk; k++) e += mono0[i + k] * mono0[i + k];
      if (e < q.e) q = { e, i };
      if (e > l.e) l = { e, i };
    }
    if (Math.abs(q.i - l.i) >= 2 * blk) {
      a = q.i + blk;
      b = l.i;
    }
  }
  const spliced = body.map((c) => {
    const o = new Float32Array(a + (c.length - b));
    o.set(c.subarray(0, a), 0);
    o.set(c.subarray(b), a);
    return o;
  });
  const mono = MONO(spliced);
  const edge = Math.round(0.1 * SR);
  const m = fluxAtSeam(mono, a, { interior: [edge, spliced[0].length - edge] });
  const jump = Math.max(...spliced.map((c) => Math.abs(c[a] - c[a - 1])));
  const fluxOk = m.seamFlux <= m.p95;
  const jumpOk = jump <= SEAM_JUMP_MAX;
  let gridOk = true;
  let gridDeltaMs = null;
  if (beatSamples > SR * 0.4) {
    const g = gridPhase(mono, a, beatSamples / SR);
    if (!g.inconclusive) {
      gridDeltaMs = g.deltaMs;
      gridOk = Math.abs(g.deltaMs) <= GRID_TOLERANCE_MS;
    }
  }
  return { seamFlux: m.seamFlux, p95: m.p95, jump, gridDeltaMs, fluxOk, jumpOk, gridOk, failsAsRequired: !(fluxOk && jumpOk && gridOk), splice: { a, b } };
}

// ------------------------------------------------------------------------------------------------------------
// tempo / downbeat / bars
// ------------------------------------------------------------------------------------------------------------
export function analyseMusic(chs, requestedBpm, tempoBand = null) {
  const mono = MONO(chs);
  let t = estimateTempo(mono, SR, tempoBand ? { lo: tempoBand[0], hi: tempoBand[1] } : { lo: 75, hi: 135 });
  let folded = t.bpm;
  let foldNote = tempoBand ? `explicit tempo band ${tempoBand[0]}-${tempoBand[1]} (no octave fold)` : 'none';
  if (tempoBand) {
    // an explicit band (opts.tempoBand): the caller states the cue's tempo range, so no octave folding into the default band
  } else if (folded < 88) {
    const alt = estimateTempo(mono, SR, { lo: 88, hi: 125 });
    folded = alt.bpm;
    foldNote = 'octave-folded up (a half-time estimate was out of band)';
    t = alt;
  } else if (folded > 112) {
    const alt = estimateTempo(mono, SR, { lo: 80, hi: 112 });
    folded = alt.bpm;
    foldNote = 'octave-folded down (a double-time estimate was out of band)';
    t = alt;
  }
  // the generator keeps the requested tempo exactly (measured 96.00 for a requested 96): when the measurement is within 0.5 %
  // of the request, snap to the request so the bar length is exact instead of estimator-limited (0.05 BPM steps)
  let snapped = false;
  if (requestedBpm && Math.abs(t.bpm - requestedBpm) / requestedBpm <= 0.005) {
    t = { ...t, bpm: requestedBpm };
    snapped = true;
  }
  const beat = 60 / t.bpm;
  // downbeat: which of the 4 beats of the bar carries the most LOW-band onset energy (the kick / taiko on one)
  const low = spectralFlux(mono, SR, { size: 2048, hop: 480, maxHz: 160 });
  const dt = 480 / SR;
  const acc = [0, 0, 0, 0];
  let k = 0;
  for (let tt = t.offsetS; tt < mono.length / SR - 0.1; tt += beat, k++) {
    const i = Math.round(tt / dt);
    let m = 0;
    for (let d = -2; d <= 2; d++) m = Math.max(m, low.flux[i + d] ?? 0);
    acc[k % 4] += m;
  }
  const bestBeat = acc.indexOf(Math.max(...acc));
  const firstDownbeatS = t.offsetS + bestBeat * beat;
  return { bpm: t.bpm, snapped, beatS: beat, barS: beat * 4, offsetS: t.offsetS, firstDownbeatS, downbeatBeatIndex: bestBeat, beatLowEnergy: acc, foldNote, requestedBpm, score: t.score };
}

/** The largest multiple-of-4 bar count whose body fits in maxS (and in what the source leaves after the crossfade). */
export function barsFor(barS, firstS, sourceS, maxS = MAX_BODY_S) {
  const usable = Math.min(maxS, sourceS - firstS - 4.4); // 4 s for the self-similarity window + the crossfade tail
  return Math.floor(usable / barS / 4) * 4;
}

/** Refine the loop length by self-similarity: the L near L0 (+-60 ms) at which the audio from s+L repeats the audio from s
 *  (normalised correlation of 4 s windows, on a 2 kHz decimation, then +-1 ms at 48 kHz). The BPM estimate alone drifts by
 *  tens of ms over 20 bars; the music's own repetition does not. Returns { L, corr, shiftSamples }. */
export function refineLength(mono, s, L0, windowS = 4) {
  const dec = 24;
  const n = mono.length;
  const W = Math.min(Math.round(windowS * SR), n - (s + L0 + Math.round(0.2 * SR)));
  if (W < Math.round(1 * SR)) return { L: L0, corr: null, shiftSamples: 0 };
  const d = new Float32Array(Math.floor(n / dec));
  for (let i = 0; i < d.length; i++) {
    let a = 0;
    for (let k = 0; k < dec; k++) a += mono[i * dec + k];
    d[i] = a / dec;
  }
  const ds = Math.round(s / dec);
  const dW = Math.floor(W / dec);
  const dl0 = Math.round(L0 / dec);
  const range = Math.round((0.06 * SR) / dec);
  const corr = (o, len) => {
    let ab = 0;
    let aa = 0;
    let bb = 0;
    for (let i = 0; i < len; i++) {
      const x = d[ds + i];
      const y = d[o + i];
      ab += x * y;
      aa += x * x;
      bb += y * y;
    }
    return ab / Math.sqrt(aa * bb + 1e-30);
  };
  let best = { c: -2, dl: dl0 };
  for (let dl = dl0 - range; dl <= dl0 + range; dl++) {
    if (ds + dl + dW > d.length) continue;
    const c = corr(ds + dl, dW);
    if (c > best.c) best = { c, dl };
  }
  const centre = best.dl * dec;
  let fine = { c: -2, L: centre };
  const fw = Math.min(W, Math.round(1 * SR));
  for (let L = centre - 40; L <= centre + 40; L++) {
    if (s + L + fw > n) continue;
    let ab = 0;
    let aa = 0;
    let bb = 0;
    for (let i = 0; i < fw; i++) {
      const x = mono[s + i];
      const y = mono[s + L + i];
      ab += x * y;
      aa += x * x;
      bb += y * y;
    }
    const c = ab / Math.sqrt(aa * bb + 1e-30);
    if (c > fine.c) fine = { c, L };
  }
  return { L: fine.L, corr: fine.c, shiftSamples: fine.L - L0 };
}

/** Pick the cut offset (within +-searchMs) where the adjacent-sample jump at the loop end is smallest. */
export function bestCut(chs, s0, L0, searchMs = 2) {
  const w = Math.round((searchMs * SR) / 1000);
  let best = { d: 0, jump: Infinity };
  for (let d = -w; d <= w; d++) {
    const e = s0 + d + L0;
    if (s0 + d < 0 || e + 1 >= chs[0].length) continue;
    const j = Math.max(...chs.map((c) => Math.abs(c[e] - c[e - 1])));
    if (j < best.jump) best = { d, jump: j };
  }
  return best;
}

// ------------------------------------------------------------------------------------------------------------
// one candidate
// ------------------------------------------------------------------------------------------------------------
function must(r, what) {
  if (r.status !== 0) throw new Error(`${what} failed: ${r.stderr.slice(-400)}`);
  return r;
}

function foldLoss(stereoFile, monoFile) {
  const a = measureLoudness(stereoFile, { padS: 0 });
  const b = measureLoudness(monoFile, { padS: 0 });
  // power-compensated, as in post.mjs: ebur128 sums channel POWER, so a coherent stereo file reads +3.01 LU above its own mono
  return a.I !== null && b.I !== null ? a.I - 3.0103 - b.I : 99;
}

/** Post one music or ambience candidate. `opts.bpm` overrides the kit bpm (used by the selftest). */
export async function postLoopCandidate(cand, slot, opts = {}) {
  const isMusic = slot.kind === 'music';
  const cls = CLASSES[slot.cls];
  const chain = [];
  const reject = [];
  const checks = [];
  const outRoot = opts.outRoot ?? path.join(AUDIO_SRC, 'post');
  const dir = path.join(outRoot, safeName(cand.assetId), `c${cand.cand}.r${cand.round}${cand.model && /minimax/.test(cand.model) ? '.minimax' : ''}`);
  ensureDir(dir);
  const raw = opts.rawFile ?? path.join(ROOT, cand.rawFile);
  const rawProbe = probeFile(raw);
  const src = decodeF32(raw); // 48 kHz, the source's own channel count
  chain.push({ step: 'decode to 48 kHz f32', argv: ['ffmpeg', '-i', rel(raw), '-ar', '48000', '-f', 'f32le', '-'] });
  const rawPeak = samplePeak(src.channels);
  const rawClips = clipCount(src.channels);
  const rawClipRuns = clipRuns(src.channels);
  let requestedBpm = opts.bpm ?? null;
  // Tim 2026-10-14 (the chosen 8-bit style is 160 BPM, the long fight cues ~96 s): a caller may widen the tempo band and the body length
  // EXPLICITLY, per call. Unset = the spec defaults ([88, 112] BPM, <= MAX_BODY_S); both values are recorded in the post record.
  const tempoBand = opts.tempoBand ?? null;
  const bpmBand = tempoBand ?? [88, 112];
  const maxBodyS = opts.maxBodyS ?? MAX_BODY_S;
  if (isMusic && requestedBpm === null) {
    const k = loadKit('music');
    requestedBpm = k.cues?.[slot.slot]?.bpm ?? null;
  }

  let body;
  let meta = {};
  let beatSamples = null;
  if (isMusic) {
    const a = analyseMusic(src.channels, requestedBpm, tempoBand);
    const bars = barsFor(a.barS, a.firstDownbeatS, src.n / SR, maxBodyS);
    if (bars < 8) {
      return { verdict: 'reject', rejectReason: `source too short for a loop: only ${bars} bars fit after the first downbeat (${a.firstDownbeatS.toFixed(2)} s, ${(src.n / SR).toFixed(1)} s source)`, post: { chain, tempo: a } };
    }
    const L00 = Math.round(bars * a.barS * SR);
    const s0 = Math.round(a.firstDownbeatS * SR);
    const ref = refineLength(MONO(src.channels), s0, L00);
    // generated music repeats only loosely (self-similarity 0.2-0.3 on a real cue): a weak correlation peak is noise, so the
    // refinement is accepted only above 0.6 and otherwise the BPM-exact length stands
    const useRef = ref.corr !== null && ref.corr >= 0.6;
    const L0 = useRef ? ref.L : L00;
    const cut = bestCut(src.channels, s0, L0, 2);
    const s = s0 + cut.d;
    if (s + L0 + Math.round((CROSSFADE_MS / 1000) * SR) > src.n) return { verdict: 'reject', rejectReason: 'source ends before the crossfade tail', post: { chain, tempo: a } };
    body = makeLoopBody(src.channels, s, L0, Math.round((CROSSFADE_MS / 1000) * SR));
    beatSamples = L0 / (bars * 4);
    meta = { lengthRefinedBySamples: useRef ? ref.shiftSamples : 0, refineRejectedShiftSamples: useRef ? 0 : ref.shiftSamples, selfSimilarity: ref.corr, bpmSnappedToRequest: a.snapped, effectiveBpm: (60 * SR) / beatSamples, bpm: a.bpm, requestedBpm, bpmFold: a.foldNote, bpmBand, maxBodyS, beatsPerBar: 4, bars, firstDownbeatS: a.firstDownbeatS, downbeatBeatIndex: a.downbeatBeatIndex, cutJitterSamples: cut.d, cutJump: cut.jump, sourceStartS: s / SR, loopStartS: 0 };
    chain.push({ step: `loop body: ${bars} bars at ${a.bpm.toFixed(2)} BPM from ${(s / SR).toFixed(3)} s, 80 ms equal-power crossfade of the audio after the cut end onto the head`, argv: ['node', 'scripts/audio/post-loop.mjs'] });
  } else {
    const n = src.n;
    // ambience tiles are not stationary (water swells, level moves 10-20 dB across the tile): an 80 ms crossfade left a seam
    // flux 3x the p95, a 2 s equal-power crossfade of the tile's own tail onto its head does not
    const fadeN = Math.round(AMBIENCE_CROSSFADE_S * SR);
    const L0 = n - fadeN;
    const w = Math.round(0.002 * SR);
    let best = { d: 0, jump: Infinity };
    for (let d = -w; d <= 0; d++) {
      const e = L0 + d;
      if (e < fadeN * 2) continue;
      const j = Math.max(...src.channels.map((c) => Math.abs(c[e] - c[e - 1])));
      if (j < best.jump) best = { d, jump: j };
    }
    const L = L0 + best.d;
    body = makeLoopBody(src.channels, 0, L, fadeN);
    beatSamples = 0.5 * SR; // control splice offsets only; ambience has no beat grid
    meta = { tile: true, sourceSamples: n, cutJitterSamples: best.d, cutJump: best.jump, loopStartS: 0 };
    chain.push({ step: `ambience tile: ${AMBIENCE_CROSSFADE_S} s equal-power crossfade built from the tile\'s own last ${AMBIENCE_CROSSFADE_S} s`, argv: ['node', 'scripts/audio/post-loop.mjs'] });
  }
  const samples = body[0].length;

  // loudness: gain to the class integrated target (gain only, so the seam is untouched), then verify
  const wav0 = path.join(dir, 'loop0.wav');
  writeWavF32(wav0, body);
  const m0 = measureLoudness(wav0, { padS: 0 });
  if (m0.I === null) return { verdict: 'reject', rejectReason: 'unmeasurable loudness', post: { chain, ...meta } };
  const gainDb = cls.target - m0.I;
  const g = Math.pow(10, gainDb / 20);
  const norm = body.map((c) => Float32Array.from(c, (v) => v * g));
  const wav1 = path.join(dir, 'loop.wav');
  writeWavF32(wav1, norm);
  const m1 = measureLoudness(wav1, { padS: 0 });
  chain.push({ step: `gain ${gainDb.toFixed(3)} dB to ${cls.target} LUFS-I (gain only; the seam is untouched)`, argv: ['node', 'scripts/audio/post-loop.mjs'] });
  const peak = samplePeak(norm);

  // seam metric + the hard-cut control
  const seam = seamMetric(norm, isMusic ? { barSamples: beatSamples * 4, beatS: beatSamples / SR } : {});
  const control = hardCutControl(norm, beatSamples, { level: !isMusic });

  // mono compatibility (stereo sources)
  let phase = { mean: 1 };
  let foldLossLu = 0;
  if (norm.length >= 2) {
    phase = phaseMean(wav1);
    const monoFile = path.join(dir, 'loop-mono.wav');
    must(run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-i', wav1, '-af', 'pan=mono|c0=0.5*c0+0.5*c1', '-c:a', 'pcm_f32le', monoFile]), 'mono fold');
    foldLossLu = foldLoss(wav1, monoFile);
  }

  // encode: stereo Opus 48 kbps (music) / 32 kbps (ambience), AAC m4a at the same rate
  const kbps = isMusic ? '48k' : '32k';
  const opus = path.join(dir, 'asset.opus');
  const m4a = path.join(dir, 'asset.m4a');
  const ch = norm.length;
  const re = must(run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-i', wav1, '-c:a', 'libopus', '-b:a', kbps, '-vbr', 'on', '-application', 'audio', '-ar', String(SR), '-ac', String(ch), '-f', 'ogg', opus]), 'opus encode');
  chain.push({ step: `libopus ${kbps} vbr ${ch === 2 ? 'stereo' : 'mono'}`, argv: re.argv });
  const ra = must(run(['-hide_banner', '-nostats', '-v', 'error', '-y', '-i', wav1, '-c:a', 'aac', '-b:a', kbps, '-ar', String(SR), '-ac', String(ch), '-movflags', '+faststart', m4a]), 'aac encode');
  chain.push({ step: `aac-lc ${kbps}`, argv: ra.argv });
  const dec = decodeF32(opus);
  const decodedSamples = dec.n;
  const codec = measureLoudness(opus, { padS: 0 });

  // objective suite
  const check = (name, ok, detail) => {
    checks.push({ name, ok, detail });
    if (!ok) reject.push(`${name}: ${detail}`);
  };
  check('loudness', Math.abs((m1.I ?? -99) - cls.target) <= 1.0, `LUFS-I ${m1.I?.toFixed(2)} vs target ${cls.target} (tolerance 1.0 LU)`);
  check('truePeak', m1.truePeak !== null && m1.truePeak <= cls.tp + 0.05, `${m1.truePeak?.toFixed(2)} dBTP vs ceiling ${cls.tp}`);
  check('seam', seam.pass, `flux ${seam.seamFlux.toFixed(3)} vs threshold ${seam.threshold.toFixed(3)} (p95 ${seam.p95.toFixed(3)}${seam.barMax !== null ? `, strongest other bar line ${seam.barMax.toFixed(3)}` : ''}) (${seam.fluxOk ? 'ok' : 'FAIL'}); jump ${seam.jump.toFixed(4)} FS vs ${SEAM_JUMP_MAX} (${seam.jumpOk ? 'ok' : 'FAIL'}); grid phase ${seam.grid ? (seam.grid.inconclusive ? 'inconclusive (no beat evidence)' : `${seam.grid.deltaMs.toFixed(1)} ms vs limit ${seam.grid.limitMs.toFixed(1)} (interior baseline ${seam.grid.baselineMs.map((v) => v.toFixed(0)).join('/')} ms)`) : 'n/a'} (${seam.gridOk ? 'ok' : 'FAIL'})`);
  check('seamControl', control.failsAsRequired, `hard-cut control: flux ${control.seamFlux.toFixed(3)} vs p95 ${control.p95.toFixed(3)} (${control.fluxOk ? 'ok' : 'fails'}), jump ${control.jump.toFixed(4)} (${control.jumpOk ? 'ok' : 'fails'}), grid ${control.gridDeltaMs === null ? 'n/a' : control.gridDeltaMs.toFixed(1) + ' ms'} (${control.gridOk ? 'ok' : 'fails'}); it must FAIL the metric (${control.failsAsRequired ? 'it does' : 'IT DID NOT: the metric is blind for this material'})`);
  const mono = loopMonoSafe({ phaseMean: phase.mean, foldLossLu, channels: norm.length });
  check('phase', mono.ok, mono.detail);
  check('clipping', peak < 0.989 && rawClipRuns <= 2, `loop sample peak ${dbfs(peak).toFixed(2)} dBFS, raw flat-top runs ${rawClipRuns} (limit 2), isolated full-scale raw samples ${rawClips}`);
  check('codecPeak', codec.truePeak !== null && codec.truePeak <= cls.tp + 1.0, `decoded Opus true peak ${codec.truePeak?.toFixed(2)} dBTP vs ceiling ${cls.tp} + 1.0`);
  check('decodedLength', Math.abs(decodedSamples - samples) <= 960, `decoded ${decodedSamples} samples vs ${samples} (diff ${decodedSamples - samples}; allowed one 20 ms Opus frame)`);
  if (isMusic) {
    check('bpmBand', meta.bpm >= bpmBand[0] && meta.bpm <= bpmBand[1], `measured ${meta.bpm?.toFixed(2)} BPM (${meta.bpmFold}); requested ${requestedBpm}; band ${bpmBand[0]}-${bpmBand[1]}`);
    check('duration', samples / SR >= 8 && samples / SR <= maxBodyS + 0.01, `body ${(samples / SR).toFixed(2)} s (${meta.bars} bars) vs 8..${maxBodyS} s`);
  } else {
    check('duration', samples / SR >= 10 && samples / SR <= 21, `loop ${(samples / SR).toFixed(2)} s vs 10..21 s`);
  }

  const post = {
    chain,
    ffmpegVersion: ffmpegVersion(),
    rawFormat: { codec: rawProbe.codec, sampleRate: rawProbe.sampleRate, channels: rawProbe.channels, durationS: rawProbe.durationS },
    rawPeakDb: dbfs(rawPeak),
    rawClips,
    ...meta,
    samples,
    loopEndS: samples / SR,
    durMs: (samples / SR) * 1000,
    lufsBefore: { I: m0.I, truePeak: m0.truePeak },
    lufsAfter: { I: m1.I, truePeak: m1.truePeak },
    truePeakDb: m1.truePeak,
    metric: 'I',
    target: cls.target,
    gainDb,
    phaseMean: phase.mean,
    foldLossLu,
    seam,
    seamControl: control,
    decodedSamples,
    codecTruePeakDb: codec.truePeak,
    syncMs: null,
    checks,
    outFiles: { opus: rel(opus), m4a: rel(m4a), loopWav: rel(wav1) },
    outSha256: { opus: sha256(opus), m4a: sha256(m4a) },
    outBytes: { opus: fs.statSync(opus).size, m4a: fs.statSync(m4a).size },
  };
  return { verdict: reject.length ? 'reject' : 'pass', rejectReason: reject.length ? reject.join(' | ') : null, post };
}

// ------------------------------------------------------------------------------------------------------------
// selftest: a synthetic bar-aligned loop passes, and the hard-cut controls FAIL
// ------------------------------------------------------------------------------------------------------------
export function synthLoopSource({ bpm = 100, bars = 25, sr = SR } = {}) {
  const beat = 60 / bpm;
  const total = Math.round(bars * 4 * beat * sr);
  const L = new Float32Array(total);
  const R = new Float32Array(total);
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  let hatPrev = 0;
  for (let i = 0; i < total; i++) {
    const t = i / sr;
    const beatIdx = Math.floor(t / beat);
    const tb = t - beatIdx * beat;
    const bar = Math.floor(beatIdx / 4);
    let v = 0;
    // kick on every beat, bigger on the bar's beat one (a low-register downbeat marker)
    v += (beatIdx % 4 === 0 ? 0.7 : 0.4) * Math.sin(2 * Math.PI * (48 + 90 * Math.exp(-tb * 40)) * tb) * Math.exp(-tb * 14);
    // snare on beats 2 and 4
    if (beatIdx % 4 === 1 || beatIdx % 4 === 3) v += 0.22 * rnd() * Math.exp(-tb * 22);
    // hat on the off-beat 8ths (differenced noise = brighter)
    const t8 = (t + beat / 2) % beat;
    const h = rnd();
    v += 0.1 * (h - hatPrev) * Math.exp(-t8 * 70);
    hatPrev = h;
    // pad: a chord that changes every 4 bars, slow and steady
    const chord = [[220, 277.18, 329.63], [196, 246.94, 293.66], [174.61, 220, 261.63], [196, 246.94, 293.66]][Math.floor(bar / 4) % 4];
    let pad = 0;
    for (const f of chord) pad += Math.sin(2 * Math.PI * f * t);
    v += 0.05 * pad;
    L[i] = v + 0.012 * pad;
    R[i] = v - 0.012 * pad;
  }
  return { channels: [L, R], sr };
}

export async function selftest() {
  const dir = path.join(AUDIO_SRC, 'selftest');
  ensureDir(dir);
  const srcFile = path.join(dir, 'synth-loop-source.wav');
  const synth = synthLoopSource({ bpm: 100, bars: 25 });
  writeWavF32(srcFile, synth.channels);
  const slot = { kind: 'music', cls: 'music', slotId: 'selftest/music', slot: 'selftest' };
  const cand = { assetId: 'selftest/music', cand: 0, round: 0, rawFile: rel(srcFile), model: 'selftest' };
  const res = await postLoopCandidate(cand, slot, { bpm: 100, outRoot: path.join(dir, 'post'), rawFile: srcFile });
  const out = { failures: [] };
  const ck = (name, ok, detail) => {
    console.log(`${ok ? '[ ok ]' : '[FAIL]'} ${name}: ${detail}`);
    if (!ok) out.failures.push(name);
  };
  const byName = Object.fromEntries((res.post.checks ?? []).map((c) => [c.name, c]));
  ck('synthetic loop: tempo found in band', byName.bpmBand?.ok === true, byName.bpmBand?.detail);
  ck('synthetic loop: bar-aligned crossfaded loop PASSES the seam metric', byName.seam?.ok === true, byName.seam?.detail);
  ck('synthetic loop: loudness -24 LUFS-I +-1', byName.loudness?.ok === true, byName.loudness?.detail);
  ck('control: the hard splice at a non-beat point FAILS the metric (as required)', byName.seamControl?.ok === true, byName.seamControl?.detail);
  // second control: the same source cut at a NON-BAR length with NO crossfade, looped
  const raw = decodeF32(srcFile);
  const a = analyseMusic(raw.channels, 100);
  const s = Math.round(a.firstDownbeatS * SR);
  const L = Math.round((16 * a.barS + 0.37 * a.beatS) * SR); // not a bar multiple
  const hard = raw.channels.map((c) => Float32Array.from(c.subarray(s, s + L)));
  const hm = seamMetric(hard.map((c) => Float32Array.from(c, (v) => v * 0.5)), { barSamples: a.barS * SR, beatS: a.beatS });
  ck('control: a non-bar hard-cut loop FAILS the seam metric', hm.pass === false, `flux ${hm.seamFlux.toFixed(3)} vs threshold ${hm.threshold.toFixed(3)} (${hm.fluxOk ? 'ok' : 'fails'}), jump ${hm.jump.toFixed(4)} (${hm.jumpOk ? 'ok' : 'fails'}), grid ${hm.grid?.deltaMs?.toFixed?.(1)} ms (${hm.gridOk ? 'ok' : 'fails'})`);
  // third control: the bar-aligned loop WITHOUT the crossfade is allowed to pass or fail, but must be measured (not NaN)
  const L2 = Math.round(16 * a.barS * SR);
  const aligned = raw.channels.map((c) => Float32Array.from(c.subarray(s, s + L2), (v) => v * 0.5));
  const am = seamMetric(aligned, { barSamples: a.barS * SR, beatS: a.beatS });
  ck('measure is live: the bar-aligned hard loop yields finite numbers', Number.isFinite(am.seamFlux) && Number.isFinite(am.p95), `flux ${am.seamFlux.toFixed(3)} vs p95 ${am.p95.toFixed(3)}, jump ${am.jump.toFixed(4)}`);
  const ok = out.failures.length === 0;
  console.log(ok ? '\nSELFTEST PASSED: the loop passes and every hard-cut control fails.' : `\nSELFTEST FAILED: ${out.failures.join(' | ')}`);
  return ok ? 0 : 1;
}

// ------------------------------------------------------------------------------------------------------------
// WI-8: the SHIPPED loops (src/audio/loops.ts, today the ffmpeg placeholders). Every loop file is decoded and judged as it ships:
//   length    the decoded length equals the table's `samples` exactly (the runtime loops on loopEnd = samples / 48000)
//   seam      seamMetric on the decoded body (3x concatenation; music with its bar + beat grid, ambience the literal p95)
//   CONTROL 1 hardCutControl on the SAME decoded body (music: a splice 0.37 of a beat off the grid; ambience: the quiet-to-loud splice)
//   CONTROL 2 (music) the SAME body cut 0.37 of a beat short of its last bar and looped with no crossfade: a hard cut at a non-bar point
// Both controls MUST FAIL the metric. A control that passes means the metric is blind for that material: exit 2 (never a pass).
// ------------------------------------------------------------------------------------------------------------
export function judgeShippedLoop(kind, ref, decoded) {
  const isMusic = kind === 'music';
  const decodedN = decoded[0].length;
  // the loop REGION the runtime plays (loopStartS..loopEndS; the file's roll-in / roll-out around it is never looped)
  const a = Math.round(ref.loopStartS * SR);
  const b = Math.round(ref.loopEndS * SR);
  const channels = decoded.map((c) => c.subarray(a, b));
  const n = channels[0].length;
  const lengthOk = decodedN === ref.samples && b <= decodedN && n > 0;
  const beatS = isMusic ? 60 / ref.bpm : null;
  const barSamples = isMusic ? Math.round(ref.beatsPerBar * beatS * SR) : null;
  const metric = seamMetric(channels, isMusic ? { barSamples, beatS } : {});
  const control1 = hardCutControl(channels, isMusic ? Math.round(beatS * SR) : Math.round(0.5 * SR), { level: !isMusic });
  let control2 = null;
  if (isMusic) {
    const short = n - Math.round(0.37 * beatS * SR);
    control2 = seamMetric(channels.map((c) => Float32Array.from(c.subarray(0, short))), { barSamples, beatS });
  }
  const controlsFail = control1.failsAsRequired && (control2 ? control2.pass === false : true);
  return { lengthOk, decoded: decodedN, samples: ref.samples, loopSamples: n, metric, control1, control2, controlsFail, pass: lengthOk && metric.pass };
}

export async function checkShippedLoops({ tableFile = path.join(ROOT, 'src', 'audio', 'loops.ts'), publicDir = path.join(ROOT, 'public'), log = console.log } = {}) {
  const t = await import(pathToFileURL(tableFile).href);
  const rows = [
    ...Object.entries(t.MUSIC_LOOPS).map(([id, ref]) => ({ kind: 'music', id, ref })),
    ...Object.entries(t.AMBIENCE_LOOPS).map(([id, ref]) => ({ kind: 'ambience', id, ref })),
  ];
  const out = [];
  for (const row of rows) {
    const dec = decodeF32(path.join(publicDir, row.ref.url));
    const j = judgeShippedLoop(row.kind, row.ref, dec.channels);
    const m = j.metric;
    const c1 = j.control1;
    const c2 = j.control2;
    log(`${j.pass ? '[ ok ]' : '[FAIL]'} ${row.kind.padEnd(8)} ${row.id.padEnd(16)} length ${j.decoded}/${j.samples} | seam flux ${m.seamFlux.toFixed(2)} <= ${m.threshold.toFixed(2)} ${m.fluxOk ? 'ok' : 'FAIL'}, jump ${m.jump.toFixed(4)} ${m.jumpOk ? 'ok' : 'FAIL'}, grid ${m.grid ? (m.grid.deltaMs === null ? 'n/a' : `${m.grid.deltaMs.toFixed(1)}/${m.grid.limitMs.toFixed(1)} ms`) : '-'} ${m.gridOk ? 'ok' : 'FAIL'}`);
    log(`       ${j.controlsFail ? '[ ok ]' : '[BLIND]'} control 1 (hard splice): flux ${c1.seamFlux.toFixed(2)} vs p95 ${c1.p95.toFixed(2)} ${c1.fluxOk ? 'ok' : 'fails'}, jump ${c1.jump.toFixed(4)} ${c1.jumpOk ? 'ok' : 'fails'}, grid ${c1.gridDeltaMs === null ? 'n/a' : `${c1.gridDeltaMs.toFixed(1)} ms`} ${c1.gridOk ? 'ok' : 'fails'} -> ${c1.failsAsRequired ? 'FAILS (as required)' : 'PASSES (blind)'}` +
      (c2 ? ` | control 2 (non-bar cut, looped): flux ${c2.seamFlux.toFixed(2)} vs ${c2.threshold.toFixed(2)} ${c2.fluxOk ? 'ok' : 'fails'}, jump ${c2.jump.toFixed(4)} ${c2.jumpOk ? 'ok' : 'fails'}, grid ${c2.grid?.deltaMs === null || c2.grid?.deltaMs === undefined ? 'n/a' : `${c2.grid.deltaMs.toFixed(1)} ms`} ${c2.gridOk ? 'ok' : 'fails'} -> ${c2.pass ? 'PASSES (blind)' : 'FAILS (as required)'}` : ''));
    out.push({ kind: row.kind, id: row.id, ...j });
  }
  const failed = out.filter((r) => !r.pass);
  const blind = out.filter((r) => !r.controlsFail);
  log(`\n${out.length} shipped loops: ${out.length - failed.length} pass the seam metric + exact length; ${out.length - blind.length} of ${out.length} have every hard-cut control FAILING as required.`);
  return { rows: out, code: blind.length ? 2 : failed.length ? 1 : out.length === 0 ? 2 : 0 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.includes('--selftest')) selftest().then((c) => process.exit(c), (e) => (console.error(e), process.exit(2)));
  else if (process.argv.includes('--loops')) checkShippedLoops().then((r) => process.exit(r.code), (e) => (console.error(e), process.exit(2)));
  else {
    console.error('usage: node scripts/audio/post-loop.mjs --selftest | --loops   (real candidates are posted by scripts/audio/post.mjs)');
    process.exit(1);
  }
}

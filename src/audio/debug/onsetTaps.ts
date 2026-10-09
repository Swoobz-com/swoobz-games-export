// WI-3 debug instruments: AudioWorklet onset taps + the context-time -> performance-time map.
// Built ONLY under `?audiodebug=1` (webAudioBackend gates it); nothing here exists on a normal page.
//
// What it measures (AUDIO-SPEC §G2): the moment a cue's onset (or, for a whoosh, its envelope PEAK)
// is RENDERED by the graph, translated to performance.now() through `getOutputTimestamp()`, which
// folds in the context's reported output latency. It is graph render time + reported latency, NOT
// sound at the ear (no microphone, no loopback). Every report must say so.
//
// Taps and where they hang (§B):
//   sfxImpactTap  pre-bus, fed by impact-family cues only (contact, counter, clash, parry, shieldAbsorb, koSweet)
//   sfxSwingTap   pre-bus, fed by swing cues only
//   masterWorklet AFTER master -> limiter. Not a §B tap: it exists ONLY so the limiter's onset delay can be
//                 measured (impact onset minus master onset of the same calibration cue) and reported
//                 separately. Impact error is measured PRE-limiter; the limiter adds a few ms on top.
//
// Detector (one worklet processor, two modes), per §G2:
//   onset  |x| >= -30 dBFS after >= 40 ms below -50 dBFS, with an 80 ms refractory period
//   swing  the same onset (at -40 / -60 dBFS, see SWING_TAP_LEVELS), then the PEAK of a 2 ms one-pole |x|
//          envelope within 200 ms after it, or up to the NEXT swing onset if that comes first (WI-5b fix round)
// Two readings, both forced by measurement (measured on 10 known impact cues: the literal rule heard 0, the rise reading alone heard 1, rise plus peak-hold heard 10):
//  1. "After >= 40 ms below -50 dBFS" is the RISE out of that quiet run. Any attack passes through -50..-30
//     dBFS on its way up, so a counter that restarts at every sample above -50 dBFS can never allow the
//     -30 dBFS crossing. The detector ARMS when a quiet run of >= 40 ms ends (the rise starts); the -30 dBFS
//     crossing is an onset if it comes within 30 ms of that arming (a bed that sat above -50 dBFS for seconds
//     and then steps loud is not a rise out of silence). A short dip back under -50 dBFS inside the rise does
//     not disarm it (a soft attack hovers around the threshold). Arming is spent by the onset: one rise, one onset.
//  3. RE-ATTACK inside a tail (onset mode only). The spec's quiet rule cannot see the block smack 90 ms after its tink
//     (WI-5's parry at contact - 90 ms and counter at contact): the tink's tail has not been below -50 dBFS for 40 ms,
//     so the baseline run missed 13 of 14 counters. After an onset, once the 80 ms refractory is over and for up to
//     400 ms (the length of a sound's tail), a rise of >= 10 dB above the lowest SMOOTHED level of the last 40 ms,
//     crossing -30 dBFS, is a second onset (a decaying tail never rises 10 dB over its own recent minimum). It needs a
//     previous onset, so a bed that steps loud with no earlier onset is still NOT an onset (tested).
//     THE REFERENCE IS SMOOTHED AND SPANS THE LOWEST VOICE PERIOD (WI-5a, binding 2). The first version took the minimum of the raw 4 ms
//     peak-hold over 25 ms. A long low voice (the KO sawtooth sliding 110 -> 30 Hz: a 9 -> 33 ms period) dips toward zero at
//     every zero crossing, so its own next lobe rose 10 dB over the dip and read as a second hit: a false onset at +91 ms in 10 of 10
//     offline renders. The reference now follows a one-pole smoothing (refTauMs 15) of the peak-hold, and the minimum of that
//     is taken over recentMs 40 (>= the 33 ms period of the lowest voice). Tagged: every onset message carries `re` (true when it
//     came from this rule, never from a rise out of silence) and `prev` (the frame of the onset it follows), so the drivers
//     can refuse an attribution that rests on a re-attack with no attributed primary behind it. Cost: a voice with its own
//     >= 10 dB re-swell 80-400 ms after its start would still report an extra onset; the drivers fail a fixed-mode run on any stray onset.
//  2. The levels are tested on a 4 ms peak-hold of |x|, not on raw |x|. A low-frequency voice with a slow
//     attack crosses zero inside its first lobe, which drops raw |x| under -50 dBFS for a few samples and
//     would restart the quiet run. The hold bridges zero crossings; it does not move the onset (the hold
//     jumps to |x| instantly), it only delays the end of a quiet run by a few ms after a sound.
// DECLARED (derivations in scripts/lib/syncAnalysis.mjs): riseMaxMs 30 = 2x the slowest measured off->on rise of the swing
// synth (8-13 ms, offline, 20 cues) plus a quantum; holdMs 4 bridges the zero crossings of a 180 Hz voice; tailMs 400, refTauMs 15, recentMs 40,
// reattackDb 10 as described above (re-validated on the shipped synth voices offline: see scripts/qa-onset-voices.mjs). All of them were measured on the WI-2 SYNTH voices: WI-5 must re-validate detection on sample assets.
// KNOWN LIMITS, RECORDED FOR WI-5b (sample assets; not fixed here, WI-5a is tooling only):
//  (a) The 80 ms refractory against the 90 ms tink -> smack spacing: the refractory runs from the TINK's onset, so a tink whose -30 dBFS crossing
//      comes more than ~17 ms late (a soft or slow-attack sample) leaves the smack's rise inside the refractory and the smack loses its onset.
//      The synth tink crosses at ~7 ms. Re-measure on the real tink sample; shorten refractoryMs, or key it to the PEAK, if it crosses later.
//  (b) The smack must sit about 10-12 dB above the tink's tail (the re-attack rule needs +10 dB over the smoothed recent minimum). On the synth the
//      tink has already decayed under -50 dBFS by +90 ms, so the quiet rule hears the smack and this margin is never exercised; with a long tink
//      sample it is, and a smack less than ~10 dB over the tail is not detected.
// The peak is envelope-smoothed so a noise whoosh's peak is not placed by one random sample; the 2 ms
// smoother biases it about +2 ms late (a constant; the calibration cues expose it).

import type { CueKind } from '../cues';

export const ONSET_TAP = Object.freeze({
  onDb: -30,
  offDb: -50,
  quietMs: 40,
  refractoryMs: 80,
  swingWindowMs: 200,
  envelopeTauMs: 2,
  holdMs: 4,
  riseMaxMs: 30,
  tailMs: 400,
  recentMs: 40,
  refTauMs: 15,
  swingSplitDb: 12,
  reattackDb: 10,
});

/**
 * The swing tap's levels. A whoosh is a band-passed noise swell: its smoothed envelope peaks near -35 dBFS
 * (measured on the calibration cues: 0.017-0.019), so the impact tap's -30 dBFS onset caught 2 of 8 known
 * whooshes (a noise sample only sometimes crosses it). The swing tap therefore uses -40 / -60 dBFS. Only the
 * LEVELS differ; the rise rule, hold, refractory and the 200 ms peak window are the impact tap's.
 */
export const SWING_TAP_LEVELS = Object.freeze({ onDb: -40, offDb: -60 });

/** The processorOptions of one tap mode. */
export function onsetTapOptions(mode: 'onset' | 'swing'): Record<string, number | string> {
  return { ...ONSET_TAP, ...(mode === 'swing' ? SWING_TAP_LEVELS : {}), mode };
}

/** The tap families, by cue kind (spec §B: "contact, clash and parry"; the whole impact family here). */
export type TapFamily = 'impact' | 'swing';

export function tapFamilyOf(kind: CueKind | undefined): TapFamily | null {
  switch (kind) {
    case 'contact':
    case 'counter':
    case 'clash':
    case 'parry':
    case 'shieldAbsorb':
    case 'koSweet':
      return 'impact';
    case 'swing':
      return 'swing';
    default:
      return null;
  }
}

export const ONSET_PROCESSOR_NAME = 'standoff-onset-tap';

// The worklet code is a string so it can be loaded from a Blob URL (no extra file, no build step) AND be
// evaluated by the unit test against fake worklet globals: the test exercises the very code that ships.
export const ONSET_WORKLET_SOURCE = `
class StandoffOnsetTap extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const o = (options && options.processorOptions) || {};
    this.mode = o.mode === 'swing' ? 'swing' : 'onset';
    this.on = Math.pow(10, o.onDb / 20);
    this.off = Math.pow(10, o.offDb / 20);
    this.quietNeed = Math.round((o.quietMs / 1000) * sampleRate);
    this.refNeed = Math.round((o.refractoryMs / 1000) * sampleRate);
    this.windowFrames = Math.round((o.swingWindowMs / 1000) * sampleRate);
    this.k = 1 - Math.exp(-1 / ((o.envelopeTauMs / 1000) * sampleRate));
    this.hold = Math.exp(-1 / ((o.holdMs / 1000) * sampleRate));
    this.pk = 0;
    this.sm = 0;
    this.smK = o.refTauMs > 0 ? 1 - Math.exp(-1 / ((o.refTauMs / 1000) * sampleRate)) : 1;
    this.quiet = this.quietNeed;
    this.armed = false;
    this.sinceRise = 0;
    this.tailNeed = Math.round((o.tailMs / 1000) * sampleRate);
    this.binFrames = Math.max(1, Math.round(sampleRate / 1000));
    this.bins = new Float32Array(o.recentMs).fill(Infinity);
    this.binAt = 0;
    this.binMin = Infinity;
    this.binCount = 0;
    this.reRatio = Math.pow(10, o.reattackDb / 20);
    this.reBlocked = false;
    this.riseMax = Math.round((o.riseMaxMs / 1000) * sampleRate);
    this.sinceOnset = this.tailNeed; // no earlier onset: the tail window starts closed
    this.lastOnsetFrame = null;
    this.env = 0;
    this.track = null;
    this.split = Math.pow(10, (o.swingSplitDb || 12) / 20);
  }
  process(inputs) {
    const inp = inputs[0];
    const n = inp && inp[0] ? inp[0].length : 128;
    const base = currentFrame;
    for (let i = 0; i < n; i += 1) {
      let a = 0;
      if (inp) {
        for (let c = 0; c < inp.length; c += 1) {
          const v = Math.abs(inp[c][i]);
          if (v > a) a = v;
        }
      }
      const frame = base + i;
      this.env += (a - this.env) * this.k;
      this.pk = a > this.pk * this.hold ? a : this.pk * this.hold;
      this.sm += (this.pk - this.sm) * this.smK;
      if (this.pk < this.off) {
        this.quiet += 1;
      } else {
        if (this.quiet >= this.quietNeed) {
          this.armed = true;
          this.sinceRise = 0;
        }
        this.quiet = 0;
      }
      // 1 ms bins of the lowest SMOOTHED peak-hold level (sm), kept for the last recentMs ms: the recent minimum a re-attack must rise 10 dB above
      if (this.sm < this.binMin) this.binMin = this.sm;
      this.binCount += 1;
      if (this.binCount >= this.binFrames) {
        this.bins[this.binAt] = this.binMin;
        this.binAt = (this.binAt + 1) % this.bins.length;
        this.binMin = Infinity;
        this.binCount = 0;
      }
      const riseOnset = this.armed && this.pk >= this.on && this.sinceRise <= this.riseMax && this.sinceOnset >= this.refNeed;
      // the re-attack condition must BECOME true after the refractory: a hit inside the refractory latches it, and the latch is
      // released only when the level has fallen well (30%) under the threshold, so ripple on a decaying tail cannot re-fire it
      let reCond = false;
      let reRelease = true;
      if (this.mode === 'onset' && this.sinceOnset < this.tailNeed) {
        let recent = this.binMin;
        for (let b = 0; b < this.bins.length; b += 1) if (this.bins[b] < recent) recent = this.bins[b];
        const thr = recent * this.reRatio;
        reCond = this.pk >= this.on && this.pk >= thr;
        reRelease = this.pk < this.on || this.pk < thr * 0.7;
      }
      if (reRelease) this.reBlocked = false;
      else if (reCond && this.sinceOnset < this.refNeed) this.reBlocked = true;
      const reattack = reCond && !riseOnset && !this.reBlocked && this.sinceOnset >= this.refNeed;
      if (riseOnset || reattack) {
        const prevFrame = this.lastOnsetFrame;
        this.lastOnsetFrame = frame;
        this.sinceOnset = 0;
        this.armed = false;
        if (this.mode === 'onset') {
          this.port.postMessage({ k: 'onset', frame: frame, peak: a, re: !riseOnset, prev: prevFrame });
        } else {
          // WI-5b fix round: a NEW onset ends the previous swing's peak search (its peak cannot lie in the next whoosh)
          if (this.track) this.port.postMessage({ k: 'swing', onsetFrame: this.track.onsetFrame, peakFrame: this.track.peakFrame, peak: this.track.peak });
          this.track = { onsetFrame: frame, peak: this.env, peakFrame: frame };
        }
      }
      // SWELL SPLIT (swing mode, WI-5b fix round): two whooshes closer than the quiet rule allows (a clip clash: each side's whoosh
      // at its own blow, often 60-140 ms apart) used to read as ONE swing whose peak was the later whoosh's. Once the smoothed
      // level has FALLEN swingSplitDb below the track's maximum and then RISES swingSplitDb out of its trough above the on level,
      // a new swell has begun: the current swing is posted with its own peak and a new one starts at the trough.
      if (this.track && this.mode === 'swing') {
        const t = this.track;
        if (t.maxSm === undefined || this.sm > t.maxSm) t.maxSm = this.sm;
        if (!t.fallen && this.sm < t.maxSm / this.split) t.fallen = true;
        if (t.fallen && (t.trough === undefined || this.sm < t.trough)) {
          t.trough = this.sm;
          t.troughFrame = frame;
        }
        if (t.fallen && this.pk >= this.on && this.sm > t.trough * this.split) {
          this.port.postMessage({ k: 'swing', onsetFrame: t.onsetFrame, peakFrame: t.peakFrame, peak: t.peak });
          this.track = { onsetFrame: t.troughFrame, peak: this.env, peakFrame: frame };
        }
      }
      if (this.track) {
        if (this.env > this.track.peak) {
          this.track.peak = this.env;
          this.track.peakFrame = frame;
        }
        if (frame - this.track.onsetFrame >= this.windowFrames) {
          this.port.postMessage({ k: 'swing', onsetFrame: this.track.onsetFrame, peakFrame: this.track.peakFrame, peak: this.track.peak });
          this.track = null;
        }
      }
      this.sinceOnset += 1;
      this.sinceRise += 1;
    }
    return true;
  }
}
registerProcessor('${ONSET_PROCESSOR_NAME}', StandoffOnsetTap);
`;

// --- context time -> performance time ---------------------------------------------------------

export interface ClockSample {
  /** ctx.getOutputTimestamp().contextTime, seconds */
  readonly c: number;
  /** ctx.getOutputTimestamp().performanceTime, ms */
  readonly p: number;
}

function median(xs: number[]): number {
  const s = xs.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Map a context time (s) to the performance time (ms) at which that frame is reported to reach the
 * output: `contextTime*1000 + median(performanceTime - contextTime*1000)` over the output-timestamp
 * samples taken within +-windowS of it (widened to 4x if fewer than 3 fall inside). The median over a
 * window, rather than the nearest sample, removes the timestamp's jitter. Null when there is no clock.
 */
export function ctxToPerf(samples: readonly ClockSample[], ctxS: number, windowS = 0.6): number | null {
  let near = samples.filter((s) => Math.abs(s.c - ctxS) <= windowS);
  if (near.length < 3) near = samples.filter((s) => Math.abs(s.c - ctxS) <= windowS * 4);
  if (near.length < 3) return null;
  return ctxS * 1000 + median(near.map((s) => s.p - s.c * 1000));
}

// --- the taps -----------------------------------------------------------------------------------

export interface TapOnset {
  readonly tap: 'impact' | 'master';
  readonly ctxS: number;
  readonly peak: number;
  /** True when the re-attack rule produced it (never a rise out of silence). Absent in an old dump. */
  readonly reattack: boolean;
  /** Context time (s) of the onset this one follows (re-attack tail rule), or null. */
  readonly prevCtxS: number | null;
  perf: number | null;
}

export interface TapSwing {
  readonly onsetCtxS: number;
  readonly peakCtxS: number;
  readonly peak: number;
  onsetPerf: number | null;
  peakPerf: number | null;
}

export interface TapReadout {
  readonly onsets: readonly TapOnset[];
  readonly swings: readonly TapSwing[];
  readonly masterOnsets: readonly TapOnset[];
  readonly clockSamples: number;
  /** Events whose perf-time mapping is still waiting for its clock window to close. */
  readonly unresolved: number;
}

export interface OnsetTaps {
  /** Pre-bus summing inputs; the backend connects a cue's pre-pan gain here. */
  readonly impactIn: AudioNode;
  readonly swingIn: AudioNode;
  ready(): boolean;
  readonly readyPromise: Promise<boolean>;
  read(): TapReadout;
  reset(): void;
}

/** What createOnsetTaps needs from the browser. `browserTapDeps()` is the real one. */
export interface TapDeps {
  makeWorkletNode(ctx: BaseAudioContext, processorOptions: Record<string, unknown>): AudioNode & { port: MessagePort };
  addModule(ctx: BaseAudioContext, source: string): Promise<void>;
  setInterval(fn: () => void, ms: number): unknown;
  setTimeout(fn: () => void, ms: number): unknown;
}

export function browserTapDeps(): TapDeps {
  return {
    async addModule(ctx, source) {
      const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
      try {
        await ctx.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    makeWorkletNode(ctx, processorOptions) {
      return new AudioWorkletNode(ctx, ONSET_PROCESSOR_NAME, {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [1],
        processorOptions,
      }) as AudioWorkletNode & { port: MessagePort };
    },
    setInterval: (fn, ms) => setInterval(fn, ms),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
  };
}

const CLOCK_POLL_MS = 20;
const CLOCK_SAMPLE_LIMIT = 6000;
/** An event's perf mapping is resolved this long after it arrives, once +-0.6 s of clock samples exist. */
export const TAP_RESOLVE_DELAY_MS = 700;
const EVENT_LIMIT = 4000;

/**
 * Build the debug taps on `ctx`. `masterSource` is the node after master -> limiter. The worklet module
 * loads asynchronously; the summing inputs exist at once (a cue routed before the module is ready is
 * simply not heard by the detector), so a driver waits for `ready()` before it measures anything.
 */
export function createOnsetTaps(ctx: AudioContext, masterSource: AudioNode, deps: TapDeps = browserTapDeps()): OnsetTaps {
  const impactIn = ctx.createGain();
  const swingIn = ctx.createGain();
  const onsets: TapOnset[] = [];
  const masterOnsets: TapOnset[] = [];
  const swings: TapSwing[] = [];
  const clock: ClockSample[] = [];
  let ready = false;
  let unresolved = 0;

  deps.setInterval(() => {
    try {
      const ts = typeof ctx.getOutputTimestamp === 'function' ? ctx.getOutputTimestamp() : null;
      if (!ts || typeof ts.contextTime !== 'number' || typeof ts.performanceTime !== 'number' || ts.performanceTime <= 0) return;
      const last = clock[clock.length - 1];
      if (last && last.c === ts.contextTime) return;
      clock.push({ c: ts.contextTime, p: ts.performanceTime });
      if (clock.length > CLOCK_SAMPLE_LIMIT) clock.shift();
    } catch {
      // debug clock only
    }
  }, CLOCK_POLL_MS);

  const later = (fn: () => void): void => {
    unresolved += 1;
    deps.setTimeout(() => {
      try {
        fn();
      } finally {
        unresolved -= 1;
      }
    }, TAP_RESOLVE_DELAY_MS);
  };
  const push = <T>(arr: T[], v: T): void => {
    arr.push(v);
    if (arr.length > EVENT_LIMIT) arr.shift();
  };

  const wire = (node: AudioNode & { port: MessagePort }, kind: 'impact' | 'swing' | 'master'): void => {
    node.port.onmessage = (ev: MessageEvent): void => {
      try {
        const m = ev.data as { k: string; frame?: number; peak: number; re?: boolean; prev?: number | null; onsetFrame?: number; peakFrame?: number };
        const sr = ctx.sampleRate;
        if (m.k === 'onset' && typeof m.frame === 'number') {
          const o: TapOnset = { tap: kind === 'master' ? 'master' : 'impact', ctxS: m.frame / sr, peak: m.peak, reattack: m.re === true, prevCtxS: typeof m.prev === 'number' ? m.prev / sr : null, perf: null };
          push(kind === 'master' ? masterOnsets : onsets, o);
          later(() => {
            o.perf = ctxToPerf(clock, o.ctxS);
          });
        } else if (m.k === 'swing' && typeof m.onsetFrame === 'number' && typeof m.peakFrame === 'number') {
          const s: TapSwing = { onsetCtxS: m.onsetFrame / sr, peakCtxS: m.peakFrame / sr, peak: m.peak, onsetPerf: null, peakPerf: null };
          push(swings, s);
          later(() => {
            s.onsetPerf = ctxToPerf(clock, s.onsetCtxS);
            s.peakPerf = ctxToPerf(clock, s.peakCtxS);
          });
        }
      } catch {
        // debug tap only
      }
    };
  };

  const readyPromise = (async (): Promise<boolean> => {
    try {
      await deps.addModule(ctx, ONSET_WORKLET_SOURCE);
      const impactNode = deps.makeWorkletNode(ctx, onsetTapOptions('onset'));
      const swingNode = deps.makeWorkletNode(ctx, onsetTapOptions('swing'));
      const masterNode = deps.makeWorkletNode(ctx, onsetTapOptions('onset'));
      wire(impactNode, 'impact');
      wire(swingNode, 'swing');
      wire(masterNode, 'master');
      // A worklet that feeds nothing may never be pulled; give each a silent route to the destination.
      const sink = ctx.createGain();
      sink.gain.value = 0;
      sink.connect(ctx.destination);
      impactIn.connect(impactNode);
      swingIn.connect(swingNode);
      masterSource.connect(masterNode);
      impactNode.connect(sink);
      swingNode.connect(sink);
      masterNode.connect(sink);
      ready = true;
      return true;
    } catch {
      return false;
    }
  })();

  return {
    impactIn,
    swingIn,
    ready: () => ready,
    readyPromise,
    read: () => ({
      onsets: onsets.slice(),
      swings: swings.slice(),
      masterOnsets: masterOnsets.slice(),
      clockSamples: clock.length,
      unresolved,
    }),
    reset: () => {
      onsets.length = 0;
      masterOnsets.length = 0;
      swings.length = 0;
    },
  };
}

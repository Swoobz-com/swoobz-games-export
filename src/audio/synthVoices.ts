// Synth voices (spec §B `synthVoices.ts`, §C "Synth fallback"). DOM glue: renders onto a given
// AudioContext at an ABSOLUTE context time, into a given destination node.
//
// The stab and noise tables are today's fightAudio.ts tables, moved verbatim (values unchanged), so
// the sound character is the same. What changed: each voice is scheduled at a context time instead
// of `ctx.currentTime`, it connects to a bus instead of `ctx.destination`, and it returns a handle
// that can stop every node it started. Two voices are new: `swing` (120 ms band-passed noise swell,
// peak at 40 ms, `syncMs = 40`) and `shieldAbsorb` (a frost tink).
//
// RG-C5: every HZ/VOL/MS is a module const; no voice takes a value-derived parameter.

export type SynthId =
  | 'pickTick'
  | 'lockIn'
  | 'clash'
  | 'strike'
  | 'throw'
  | 'parry'
  | 'counter'
  | 'ko'
  | 'roundBanner'
  | 'fightBanner'
  | 'flawless'
  | 'victory'
  | 'defeat'
  | 'clockTick'
  | 'commitChime'
  | 'bankNote'
  | 'swing'
  | 'swingQuick'
  | 'shieldAbsorb'
  | 'fighterSelect'
  | 'fighterConfirm'
  | 'fighterVictory';

export const SYNTH_IDS: readonly SynthId[] = Object.freeze([
  'pickTick',
  'lockIn',
  'clash',
  'strike',
  'throw',
  'parry',
  'counter',
  'ko',
  'roundBanner',
  'fightBanner',
  'flawless',
  'victory',
  'defeat',
  'clockTick',
  'commitChime',
  'bankNote',
  'swing',
  'swingQuick',
  'shieldAbsorb',
  'fighterSelect',
  'fighterConfirm',
  'fighterVictory',
] as const);

/** Each synth voice's sync point offset (onset; the swing's PEAK). Everything but `swing` hits at 0. */
export const SYNTH_SYNC_MS: Readonly<Record<SynthId, number>> = Object.freeze({
  pickTick: 0,
  lockIn: 0,
  clash: 0,
  strike: 0,
  throw: 0,
  parry: 0,
  counter: 0,
  ko: 0,
  roundBanner: 0,
  fightBanner: 0,
  flawless: 0,
  victory: 0,
  defeat: 0,
  clockTick: 0,
  commitChime: 0,
  bankNote: 0,
  swing: 40,
  swingQuick: 8,
  shieldAbsorb: 0,
  fighterSelect: 0,
  fighterConfirm: 0,
  fighterVictory: 0,
});

// --- Module-const timing/pitch tables (moved verbatim from fightAudio.ts) ---

const MASTER_VOL = 0.22;

const PICK_TICK_HZ = 900;
const PICK_TICK_MS = 40;
const PICK_TICK_VOL = 0.5;

const LOCK_IN_HZ = 520;
const LOCK_IN_END_HZ = 700;
const LOCK_IN_MS = 90;
const LOCK_IN_VOL = 0.6;

const CLASH_HZ = 260;
const CLASH_END_HZ = 90;
const CLASH_MS = 220;
const CLASH_VOL = 0.8;
const CLASH_NOISE_MS = 140;
const CLASH_NOISE_VOL = 0.5;

const HIT_STRIKE_HZ = 180;
const HIT_STRIKE_END_HZ = 60;
const HIT_STRIKE_MS = 130;
const HIT_STRIKE_VOL = 0.85;

const HIT_THROW_HZ = 140;
const HIT_THROW_END_HZ = 40;
const HIT_THROW_MS = 220;
const HIT_THROW_VOL = 0.85;
const HIT_THROW_NOISE_DELAY_MS = 20;
const HIT_THROW_NOISE_MS = 160;
const HIT_THROW_NOISE_VOL = 0.6;

// Block: the two halves of today's two-stage block sound. The tink is the parry, the smack is the
// counter; the 90 ms gap between them lives in the caller (BLOCK_TINK_MS / HIT_BLOCK_SMACK_DELAY_MS).
const HIT_BLOCK_TINK_HZ = 1400;
const HIT_BLOCK_TINK_MS = 60;
const HIT_BLOCK_TINK_VOL = 0.55;
const HIT_BLOCK_SMACK_HZ = 200;
const HIT_BLOCK_SMACK_END_HZ = 70;
const HIT_BLOCK_SMACK_MS = 110;
const HIT_BLOCK_SMACK_VOL = 0.75;

const KO_HZ = 110;
const KO_END_HZ = 30;
const KO_MS = 500;
const KO_VOL = 0.9;

const ROUND_BANNER_HZ = 440;
const ROUND_BANNER_END_HZ = 660;
const ROUND_BANNER_MS = 200;
const ROUND_BANNER_VOL = 0.5;

const FIGHT_BANNER_HZ = 600;
const FIGHT_BANNER_END_HZ = 900;
const FIGHT_BANNER_MS = 140;
const FIGHT_BANNER_VOL = 0.7;

const FLAWLESS_NOTES_HZ = [660, 880, 1100] as const;
const FLAWLESS_NOTE_MS = 120;
const FLAWLESS_NOTE_GAP_MS = 90;
const FLAWLESS_VOL = 0.6;

const VICTORY_NOTES_HZ = [523, 659, 784, 1046] as const;
const VICTORY_NOTE_MS = 180;
const VICTORY_NOTE_GAP_MS = 130;
const VICTORY_VOL = 0.65;

// WI-6 (A7): defeat — the victory's mirror, DESCENDING (A4 F4 D4 A3), slower and quieter. 3 x 200 + 220 = 820 ms (A7 caps it at 1200).
export const DEFEAT_NOTES_HZ = [440, 349, 294, 220] as const;
export const DEFEAT_NOTE_MS = 220;
export const DEFEAT_NOTE_GAP_MS = 200;
const DEFEAT_VOL = 0.55;

const CLOCK_TICK_HZ = 1000;
const CLOCK_TICK_MS = 30;
const CLOCK_TICK_VOL = 0.35;

// commitChime: a short two-note "locked in" chime.
const COMMIT_CHIME_NOTES_HZ = [440, 660] as const;
const COMMIT_CHIME_NOTE_MS = 90;
const COMMIT_CHIME_NOTE_GAP_MS = 70;
const COMMIT_CHIME_VOL = 0.5;

// bankNote: a single warm rising note. Identical every time; it has no inputs.
const BANK_NOTE_HZ = 784;
const BANK_NOTE_END_HZ = 1046;
const BANK_NOTE_MS = 200;
const BANK_NOTE_VOL = 0.55;

// NEW: swing — a 120 ms band-passed noise swell whose envelope PEAKS at 40 ms (SYNTH_SYNC_MS.swing).
export const SWING_MS = 120;
export const SWING_PEAK_MS = 40;
const SWING_VOL = 0.55;
const SWING_BAND_START_HZ = 700;
const SWING_BAND_PEAK_HZ = 2200;
const SWING_BAND_END_HZ = 900;
const SWING_Q = 1.1;
// NEW (WI-5b fix round): swingQuick, the same band-passed swell compressed to 70 ms with its PEAK at 8 ms
// (SYNTH_SYNC_MS.swingQuick). A blow with a short wind-up (its swing beat less than QUICK_WHOOSH_BELOW_MS after the
// anchor: the ir37 special, CSS lunges) cannot place a 40 ms pre-peak: the anchor is only known ~10-25 ms after
// clip time 0 and the device adds ~50 ms of output latency, so the long whoosh peaked a measured +47 ms late. A quick
// flick of 8 ms pre-peak fits the time that exists. Level and spectrum are the long whoosh's (module consts).
export const SWING_QUICK_MS = 70;
export const SWING_QUICK_PEAK_MS = 8;

// NEW: shieldAbsorb — a frost tink: two glassy high partials and a short high-passed shimmer.
const SHIELD_TINK_HZ = [2093, 3136] as const;
const SHIELD_TINK_MS = 140;
const SHIELD_TINK_VOL = [0.5, 0.3] as const;
const SHIELD_SHIMMER_MS = 50;
const SHIELD_SHIMMER_VOL = 0.25;
const SHIELD_SHIMMER_HP_HZ = 6000;

// NEW (WI-6b): the per-fighter identity hooks' synth PLACEHOLDERS (the samples of WI-12 replace them, fighter by fighter, through
// soundsets.ts). Fixed module-const tables, identical for every fighter until a manifest says otherwise.
//  - fighterSelect: a soft two-note blip up, the sound of a tile taking the highlight (once per selection);
//  - fighterConfirm: a rising triad, the selection being locked in;
//  - fighterVictory: a low saw swell with a short cloth-like noise flourish under the victory sting.
const FIGHTER_SELECT_NOTES_HZ = [620, 930] as const;
const FIGHTER_SELECT_NOTE_MS = 70;
const FIGHTER_SELECT_NOTE_GAP_MS = 55;
const FIGHTER_SELECT_VOL = 0.42;
const FIGHTER_CONFIRM_NOTES_HZ = [392, 523, 659] as const;
const FIGHTER_CONFIRM_NOTE_MS = 80;
const FIGHTER_CONFIRM_NOTE_GAP_MS = 60;
const FIGHTER_CONFIRM_VOL = 0.5;
const FIGHTER_VICTORY_HZ = 220;
const FIGHTER_VICTORY_END_HZ = 440;
const FIGHTER_VICTORY_MS = 280;
const FIGHTER_VICTORY_VOL = 0.45;
const FIGHTER_VICTORY_NOISE_DELAY_MS = 40;
const FIGHTER_VICTORY_NOISE_MS = 120;
const FIGHTER_VICTORY_NOISE_VOL = 0.25;

const STOP_TAIL_S = 0.02;

interface Stab {
  type: OscillatorType;
  freqHz: number;
  endFreqHz?: number;
  startAtMs: number;
  durationMs: number;
  peakVol: number;
}

export interface SynthHandle {
  /** Context time of the voice's first node start. */
  readonly startCtx: number;
  /** Context time after which every node of the voice has stopped. */
  readonly endCtx: number;
  /** stop(0) every node; a node scheduled in the future then never sounds. Never throws. */
  stop(): void;
}

class VoiceBuilder {
  readonly sources: AudioScheduledSourceNode[] = [];
  end: number;

  constructor(
    readonly ctx: BaseAudioContext,
    readonly at: number,
    readonly dest: AudioNode,
  ) {
    this.end = at;
  }

  /**
   * WI-7-R4 (mix headroom): a voice's gain node, SILENT until its first automation event. A GainNode's intrinsic value is 1.0, and that is
   * what an AudioParam holds before its first event; when a source starts exactly on a render frame (the backend's late-play path starts a
   * cue at ctx.currentTime, a render-quantum boundary) the rounding of `at + offset` can let the source's first sample through BEFORE the
   * setValueAtTime lands, at gain 1.0: a one-sample full-scale transient (a noise burst's first sample is up to 1.0, so x master .9 it read
   * -0.9 dBFS on the masterTap at a victory). Measured over 120 quantum-aligned starts: fighterVictory spiked to 0.884 in 7, throw to 1.037
   * in 8 (scripts/qa-audio-mix.mjs, start-phase sweep). An intrinsic 0 makes the pre-event value silence, so no start phase can leak it.
   * A module-const fix of the synth itself: nothing about a result reaches it.
   */
  private voiceGain(): GainNode {
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    return gain;
  }

  stab(stab: Stab): void {
    const { ctx } = this;
    const osc = ctx.createOscillator();
    const gain = this.voiceGain();
    osc.type = stab.type;
    const startTime = this.at + stab.startAtMs / 1000;
    const endTime = startTime + stab.durationMs / 1000;
    osc.frequency.setValueAtTime(stab.freqHz, startTime);
    if (stab.endFreqHz !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, stab.endFreqHz), endTime);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, stab.peakVol * MASTER_VOL), startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime);
    osc.connect(gain);
    gain.connect(this.dest);
    osc.start(startTime);
    osc.stop(endTime + STOP_TAIL_S);
    this.track(osc, endTime + STOP_TAIL_S);
  }

  noiseBuffer(durationSec: number, shape: (i: number, n: number) => number): AudioBuffer {
    const { ctx } = this;
    const n = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Cosmetic noise: Math.random only (never the outcome RNG).
    for (let i = 0; i < n; i += 1) data[i] = (Math.random() * 2 - 1) * shape(i, n);
    return buffer;
  }

  /** Today's linear-decay noise burst. */
  noiseBurst(startAtMs: number, durationMs: number, peakVol: number): void {
    const { ctx } = this;
    const startTime = this.at + startAtMs / 1000;
    const durationSec = durationMs / 1000;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(durationSec, (i, n) => 1 - i / n);
    const gain = this.voiceGain();
    gain.gain.setValueAtTime(peakVol * MASTER_VOL, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
    noise.connect(gain);
    gain.connect(this.dest);
    noise.start(startTime);
    noise.stop(startTime + durationSec + STOP_TAIL_S);
    this.track(noise, startTime + durationSec + STOP_TAIL_S);
  }

  swing(totalMs: number = SWING_MS, peakMs: number = SWING_PEAK_MS): void {
    const { ctx } = this;
    const t0 = this.at;
    const dur = totalMs / 1000;
    const peak = t0 + peakMs / 1000;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(dur, () => 1);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.setValueAtTime(SWING_Q, t0);
    band.frequency.setValueAtTime(SWING_BAND_START_HZ, t0);
    band.frequency.exponentialRampToValueAtTime(SWING_BAND_PEAK_HZ, peak);
    band.frequency.exponentialRampToValueAtTime(SWING_BAND_END_HZ, t0 + dur);
    const gain = this.voiceGain();
    // Swell: rises to its peak at exactly SWING_PEAK_MS, then decays out by SWING_MS.
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(SWING_VOL * MASTER_VOL, peak);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    noise.connect(band);
    band.connect(gain);
    gain.connect(this.dest);
    noise.start(t0);
    noise.stop(t0 + dur + STOP_TAIL_S);
    this.track(noise, t0 + dur + STOP_TAIL_S);
  }

  shieldAbsorb(): void {
    SHIELD_TINK_HZ.forEach((hz, i) => {
      this.stab({ type: 'sine', freqHz: hz, startAtMs: 0, durationMs: SHIELD_TINK_MS, peakVol: SHIELD_TINK_VOL[i] });
    });
    const { ctx } = this;
    const t0 = this.at;
    const dur = SHIELD_SHIMMER_MS / 1000;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(dur, (i, n) => 1 - i / n);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(SHIELD_SHIMMER_HP_HZ, t0);
    const gain = this.voiceGain();
    gain.gain.setValueAtTime(SHIELD_SHIMMER_VOL * MASTER_VOL, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.dest);
    noise.start(t0);
    noise.stop(t0 + dur + STOP_TAIL_S);
    this.track(noise, t0 + dur + STOP_TAIL_S);
  }

  notes(type: OscillatorType, notesHz: readonly number[], noteMs: number, gapMs: number, vol: number): void {
    notesHz.forEach((hz, i) => {
      this.stab({ type, freqHz: hz, startAtMs: i * gapMs, durationMs: noteMs, peakVol: vol });
    });
  }

  private track(node: AudioScheduledSourceNode, endsAt: number): void {
    this.sources.push(node);
    if (endsAt > this.end) this.end = endsAt;
  }

  handle(): SynthHandle {
    const sources = this.sources;
    return {
      startCtx: this.at,
      endCtx: this.end,
      stop(): void {
        for (const s of sources) {
          try {
            s.stop(0);
          } catch {
            // already stopped / never started: nothing to do
          }
        }
      },
    };
  }
}

/** Render one synth voice so that it starts at context time `at`, into `dest`. */
export function renderSynth(ctx: BaseAudioContext, id: SynthId, at: number, dest: AudioNode): SynthHandle {
  const v = new VoiceBuilder(ctx, at, dest);
  switch (id) {
    case 'pickTick':
      v.stab({ type: 'square', freqHz: PICK_TICK_HZ, startAtMs: 0, durationMs: PICK_TICK_MS, peakVol: PICK_TICK_VOL });
      break;
    case 'lockIn':
      v.stab({ type: 'triangle', freqHz: LOCK_IN_HZ, endFreqHz: LOCK_IN_END_HZ, startAtMs: 0, durationMs: LOCK_IN_MS, peakVol: LOCK_IN_VOL });
      break;
    case 'clash':
      v.stab({ type: 'sawtooth', freqHz: CLASH_HZ, endFreqHz: CLASH_END_HZ, startAtMs: 0, durationMs: CLASH_MS, peakVol: CLASH_VOL });
      v.noiseBurst(0, CLASH_NOISE_MS, CLASH_NOISE_VOL);
      break;
    case 'strike':
      v.stab({ type: 'square', freqHz: HIT_STRIKE_HZ, endFreqHz: HIT_STRIKE_END_HZ, startAtMs: 0, durationMs: HIT_STRIKE_MS, peakVol: HIT_STRIKE_VOL });
      break;
    case 'throw':
      v.stab({ type: 'sawtooth', freqHz: HIT_THROW_HZ, endFreqHz: HIT_THROW_END_HZ, startAtMs: 0, durationMs: HIT_THROW_MS, peakVol: HIT_THROW_VOL });
      v.noiseBurst(HIT_THROW_NOISE_DELAY_MS, HIT_THROW_NOISE_MS, HIT_THROW_NOISE_VOL);
      break;
    case 'parry':
      v.stab({ type: 'sine', freqHz: HIT_BLOCK_TINK_HZ, startAtMs: 0, durationMs: HIT_BLOCK_TINK_MS, peakVol: HIT_BLOCK_TINK_VOL });
      break;
    case 'counter':
      v.stab({
        type: 'square',
        freqHz: HIT_BLOCK_SMACK_HZ,
        endFreqHz: HIT_BLOCK_SMACK_END_HZ,
        startAtMs: 0,
        durationMs: HIT_BLOCK_SMACK_MS,
        peakVol: HIT_BLOCK_SMACK_VOL,
      });
      break;
    case 'ko':
      v.stab({ type: 'sawtooth', freqHz: KO_HZ, endFreqHz: KO_END_HZ, startAtMs: 0, durationMs: KO_MS, peakVol: KO_VOL });
      break;
    case 'roundBanner':
      v.stab({ type: 'triangle', freqHz: ROUND_BANNER_HZ, endFreqHz: ROUND_BANNER_END_HZ, startAtMs: 0, durationMs: ROUND_BANNER_MS, peakVol: ROUND_BANNER_VOL });
      break;
    case 'fightBanner':
      v.stab({ type: 'square', freqHz: FIGHT_BANNER_HZ, endFreqHz: FIGHT_BANNER_END_HZ, startAtMs: 0, durationMs: FIGHT_BANNER_MS, peakVol: FIGHT_BANNER_VOL });
      break;
    case 'flawless':
      v.notes('triangle', FLAWLESS_NOTES_HZ, FLAWLESS_NOTE_MS, FLAWLESS_NOTE_GAP_MS, FLAWLESS_VOL);
      break;
    case 'victory':
      v.notes('triangle', VICTORY_NOTES_HZ, VICTORY_NOTE_MS, VICTORY_NOTE_GAP_MS, VICTORY_VOL);
      break;
    case 'defeat':
      v.notes('triangle', DEFEAT_NOTES_HZ, DEFEAT_NOTE_MS, DEFEAT_NOTE_GAP_MS, DEFEAT_VOL);
      break;
    case 'clockTick':
      v.stab({ type: 'square', freqHz: CLOCK_TICK_HZ, startAtMs: 0, durationMs: CLOCK_TICK_MS, peakVol: CLOCK_TICK_VOL });
      break;
    case 'commitChime':
      v.notes('triangle', COMMIT_CHIME_NOTES_HZ, COMMIT_CHIME_NOTE_MS, COMMIT_CHIME_NOTE_GAP_MS, COMMIT_CHIME_VOL);
      break;
    case 'bankNote':
      v.stab({ type: 'triangle', freqHz: BANK_NOTE_HZ, endFreqHz: BANK_NOTE_END_HZ, startAtMs: 0, durationMs: BANK_NOTE_MS, peakVol: BANK_NOTE_VOL });
      break;
    case 'swing':
      v.swing();
      break;
    case 'swingQuick':
      v.swing(SWING_QUICK_MS, SWING_QUICK_PEAK_MS);
      break;
    case 'shieldAbsorb':
      v.shieldAbsorb();
      break;
    case 'fighterSelect':
      v.notes('sine', FIGHTER_SELECT_NOTES_HZ, FIGHTER_SELECT_NOTE_MS, FIGHTER_SELECT_NOTE_GAP_MS, FIGHTER_SELECT_VOL);
      break;
    case 'fighterConfirm':
      v.notes('triangle', FIGHTER_CONFIRM_NOTES_HZ, FIGHTER_CONFIRM_NOTE_MS, FIGHTER_CONFIRM_NOTE_GAP_MS, FIGHTER_CONFIRM_VOL);
      break;
    case 'fighterVictory':
      v.stab({ type: 'sawtooth', freqHz: FIGHTER_VICTORY_HZ, endFreqHz: FIGHTER_VICTORY_END_HZ, startAtMs: 0, durationMs: FIGHTER_VICTORY_MS, peakVol: FIGHTER_VICTORY_VOL });
      v.noiseBurst(FIGHTER_VICTORY_NOISE_DELAY_MS, FIGHTER_VICTORY_NOISE_MS, FIGHTER_VICTORY_NOISE_VOL);
      break;
    default: {
      const never: never = id;
      return never;
    }
  }
  return v.handle();
}

// WI-8 debug instrument: the BED TAP. Built ONLY under `?audiodebug=1` on a dev build (webAudioBackend gates it, like the WI-3 onset taps).
//
// Where it hangs: at the masterTap point, AFTER master -> limiter, so it hears exactly what reaches the destination. What it reports: the
// context FRAME of every click of the placeholder music (a 3 kHz click on each beat, accented on beat one; src/audio/loops.ts
// PLACEHOLDER_CLICK), so scripts/qa-audio-director.mjs can measure, from the audio itself, where the outgoing loop's grid lies and where the
// incoming loop's bar 0 landed. The WI-3 master onset detector cannot do this: it needs >= 40 ms below -50 dBFS before an onset, and a
// music bed never goes that quiet.
//
// Detector: a 4th-order high-pass at HP_HZ (two cascaded biquads; the placeholder pads stay under 600 Hz and the ambience is low-passed, so
// both sit > 40 dB down) -> |y| -> an onset when |y| crosses ON within RISE_MS of leaving a run of >= QUIET_MS below OFF (the rise of
// any attack passes through OFF..ON first, so the quiet run ARMS the detector rather than having to hold at the crossing: measured, the
// literal rule heard 0 clicks); then the peak over the next PEAK_MS. One message per click: { frame = the frame of its PEAK, onset = the
// crossing, peak }. The PEAK frame is what is timed: the crossing moves with the click's level (Opus spreads a little pre-echo ahead of a
// transient, so a loud accent crosses ON ~2.7 ms before a soft beat click; measured offline on menu.opus), while the peak of one click
// shape sits at the same place whatever its level (within a third of a 3 kHz cycle).
// It measures graph render time, NOT sound at the ear (no microphone): every report says so.

export const BED_TAP = Object.freeze({ hpHz: 2000, onLin: 0.003, offLin: 0.00075, quietMs: 25, riseMs: 3, peakMs: 10 });
export const BED_TAP_PROCESSOR = 'standoff-bed-tap';

export const BED_TAP_WORKLET_SOURCE = `
class StandoffBedTap extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const o = (options && options.processorOptions) || {};
    const fs = sampleRate;
    const w = 2 * Math.PI * o.hpHz / fs, cw = Math.cos(w), al = Math.sin(w) / (2 * Math.SQRT1_2);
    const a0 = 1 + al;
    this.b = [(1 + cw) / 2 / a0, -(1 + cw) / a0, (1 + cw) / 2 / a0];
    this.a = [(-2 * cw) / a0, (1 - al) / a0];
    this.s = [[0, 0, 0, 0], [0, 0, 0, 0]];
    this.on = o.onLin; this.off = o.offLin;
    this.quietN = Math.round(o.quietMs * fs / 1000);
    this.peakN = Math.round(o.peakMs * fs / 1000);
    this.riseN = Math.round(o.riseMs * fs / 1000);
    this.quiet = 0; this.armed = 0; this.inClick = -1; this.peak = 0; this.peakFrame = 0; this.onFrame = 0;
  }
  biquad(x, st) {
    const y = this.b[0] * x + this.b[1] * st[0] + this.b[2] * st[1] - this.a[0] * st[2] - this.a[1] * st[3];
    st[1] = st[0]; st[0] = x; st[3] = st[2]; st[2] = y;
    return y;
  }
  process(inputs) {
    const ch = inputs[0];
    if (!ch || ch.length === 0) return true;
    const n = ch[0].length;
    for (let i = 0; i < n; i++) {
      let x = 0;
      for (let c = 0; c < ch.length; c++) x += ch[c][i];
      x /= ch.length;
      const y = Math.abs(this.biquad(this.biquad(x, this.s[0]), this.s[1]));
      const f = currentFrame + i;
      if (this.inClick >= 0) {
        if (y > this.peak) { this.peak = y; this.peakFrame = f; }
        this.inClick += 1;
        if (this.inClick >= this.peakN) { this.port.postMessage({ frame: this.peakFrame, onset: this.onFrame, peak: this.peak }); this.inClick = -1; this.quiet = 0; }
        continue;
      }
      if (y >= this.off) {
        if (this.quiet >= this.quietN) this.armed = this.riseN; // a rise out of a quiet run
        this.quiet = 0;
      } else this.quiet += 1;
      if (this.armed > 0) {
        if (y >= this.on) { this.inClick = 0; this.peak = y; this.peakFrame = f; this.onFrame = f; this.armed = 0; continue; }
        this.armed -= 1;
      }
    }
    return true;
  }
}
registerProcessor('${BED_TAP_PROCESSOR}', StandoffBedTap);
`;

export interface BedClick {
  /** Context time of the crossing (frame / sampleRate). */
  readonly ctxS: number;
  readonly peak: number;
}

export interface BedTap {
  ready(): boolean;
  read(): readonly BedClick[];
  reset(): void;
}

const CLICK_LIMIT = 4000;

/** Build the bed tap on `ctx`, fed from `masterSource` (the node after master -> limiter). Never throws; `ready()` stays false on failure. */
export function createBedTap(ctx: AudioContext, masterSource: AudioNode): BedTap {
  const clicks: BedClick[] = [];
  let ready = false;
  void (async (): Promise<void> => {
    try {
      const url = URL.createObjectURL(new Blob([BED_TAP_WORKLET_SOURCE], { type: 'text/javascript' }));
      try {
        await ctx.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      const node = new AudioWorkletNode(ctx, BED_TAP_PROCESSOR, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { ...BED_TAP } });
      node.port.onmessage = (ev: MessageEvent): void => {
        try {
          const m = ev.data as { frame: number; onset: number; peak: number };
          clicks.push({ ctxS: m.frame / ctx.sampleRate, peak: m.peak });
          if (clicks.length > CLICK_LIMIT) clicks.shift();
        } catch {
          // debug tap only
        }
      };
      const sink = ctx.createGain();
      sink.gain.value = 0;
      sink.connect(ctx.destination);
      masterSource.connect(node);
      node.connect(sink);
      ready = true;
    } catch {
      ready = false;
    }
  })();
  return {
    ready: () => ready,
    read: () => clicks.slice(),
    reset: () => {
      clicks.length = 0;
    },
  };
}

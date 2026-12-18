/* SWOOBZ ARCADE framework — WebAudio synth kit. RG-C5 structural:
 *  - every play*() takes ZERO parameters
 *  - every Hz / gain / ms is a module-level const
 *  - the win cue is byte-identical for 1.5x and 1000x
 * Anti-LDW law (Swoobz DS): there is NO loss cue and no playMiss export exists on purpose (RG-C5 audit 2026-09-17:
 * a dormant zero-param miss cue is a loaded gun). A loss is silent. playWin fires only when payout >= wager. */

export const VOL = 0.18;
export const POP_MS = 90, BALL_MS = 110, HIT_MS = 140, WIN_MS = 800, TICK_MS = 40;
export const POP_HZ = 520, BALL_HZ = 660, HIT_HZ = 180, HIT_SUB_HZ = 55, TICK_HZ = 1400;
export const WIN_NOTES_HZ = [523, 659, 784, 1047];

let ctx = null, muted = false;
export function setMuted(m) { muted = !!m; }
export function isMuted() { return muted; }
export function unlock() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ctx = null; }
}

function tone(hz, ms, { type = 'square', gain = VOL, slideTo = null, at = 0 } = {}) {
  if (muted || !ctx) return;
  const t0 = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(hz, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + ms / 1000);
  g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
  o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + ms / 1000 + 0.02);
}

export function playPick()   { tone(POP_HZ, POP_MS, { slideTo: POP_HZ * 1.5 }); }
export function playUnpick() { tone(POP_HZ, POP_MS, { slideTo: POP_HZ * 0.66 }); }
export function playTick()   { tone(TICK_HZ, TICK_MS, { type: 'triangle', gain: VOL * 0.5 }); }
export function playBall()   { tone(BALL_HZ, BALL_MS, { type: 'triangle', slideTo: BALL_HZ * 0.8 }); }
export function playHit()    { tone(HIT_HZ, HIT_MS, { type: 'square', slideTo: HIT_HZ * 0.5 }); tone(HIT_SUB_HZ, HIT_MS, { type: 'sine', gain: VOL * 1.4 }); }
export function playWin()    { WIN_NOTES_HZ.forEach((hz, i) => tone(hz, WIN_MS / 2, { type: 'triangle', at: i * (WIN_MS / 1000) / 5 })); }

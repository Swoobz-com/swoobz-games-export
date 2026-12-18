/* SWOOBZ ORIGINALS framework — motion. One rAF loop, tweens with named eases, number count-up.
 * The smoothness law (Tim, 2026-09-17): nothing snaps. Every value the player watches — money,
 * a landing ball, a ladder rung, a plate — travels on a curve. Durations are supplied by the
 * game's CSS timing tokens (RG-C5: value and session state never select a duration).
 * Respects prefers-reduced-motion: tweens jump to their end value in one frame. */

export const EASE = {
  outExpo: t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  outCubic: t => 1 - Math.pow(1 - t, 3),
  outBack: t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  linear: t => t,
};

// the OS setting OR the game's own reduced-motion setting (a game mirrors it on <html data-rm="1">, e.g. SWOOB KENO's RUSTIG)
const reduced = () => (typeof document !== 'undefined' && document.documentElement.dataset.rm === '1') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const active = new Set();
let rafId = 0;
function frame(now) {
  for (const tw of active) {
    // S10 M3: clamped at 0 too. The rAF timestamp is the frame's START, which can lie before the moment the tween was made in the
    // same frame: the first frame got a NEGATIVE progress (a shell drawn up to 3 px behind its origin, V63 caught it; a count-up
    // a hair below its start value for one frame)
    const t = Math.max(0, Math.min(1, (now - tw.t0) / tw.ms));
    tw.onUpdate(tw.ease(t), t);
    if (t >= 1) { active.delete(tw); tw.resolve(); }
  }
  rafId = active.size ? requestAnimationFrame(frame) : 0;
}

/** tween(ms, onUpdate(easedT, rawT), ease) → Promise. Reduced motion → one frame at 1. */
export function tween(ms, onUpdate, ease = EASE.outExpo) {
  return new Promise(resolve => {
    if (reduced() || ms <= 0) { onUpdate(1, 1); resolve(); return; }
    const tw = { t0: performance.now(), ms, onUpdate, ease, resolve };
    active.add(tw);
    if (!rafId) rafId = requestAnimationFrame(frame);
  });
}

/** Count a bigint micro-unit value over the caller's CSS-sourced duration. Cancels a running count on the same node. */
const counting = new WeakMap();
export function countMoney(node, fromMicro, toMicro, fmt, durationMs) {
  const token = {}; counting.set(node, token);
  const from = Number(fromMicro), to = Number(toMicro); // display only; the ledger stays bigint
  return tween(durationMs, e => {
    if (counting.get(node) !== token) return;
    const v = BigInt(Math.round(from + (to - from) * e));
    node.textContent = fmt(v);
  }, EASE.outCubic).then(() => { if (counting.get(node) === token) node.textContent = fmt(toMicro); });
}

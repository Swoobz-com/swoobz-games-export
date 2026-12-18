/* SWOOB KENO — ONE source for reduced motion (HIT-RULES-D14 S8.42): the OS setting (prefers-reduced-motion) OR the player's
 * RUSTIG setting. Every presentation module reads isRM() live (never cached) and listens with onRMChange(), so a switch in
 * either source moves every module at once. The state is mirrored on <html data-rm="1|0"> for CSS and for framework/motion.js.
 * Presentation only: nothing here reads a wager, balance, outcome or round index. */

const mq = matchMedia('(prefers-reduced-motion: reduce)');
let rustig = false;
const listeners = new Set();
let last = null;

export const isOSReduced = () => mq.matches;
export const isRustig = () => rustig;
export const isRM = () => rustig || mq.matches;

function publish() {
  const now = isRM();
  const v = now ? '1' : '0';
  if (document.documentElement.dataset.rm !== v) document.documentElement.dataset.rm = v;   // M3b: called per shot too, so never a no-op write
  if (now === last) return;
  const into = now && last === false;
  last = now;
  for (const fn of listeners) { try { fn(now, into); } catch (error) { console.error('reduced-motion listener failed', error); } }
}
/** fn(isRM, switchedInto) — called on every change of the combined state (OS flip or RUSTIG). */
export function onRMChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function setRustig(on) { rustig = !!on; publish(); }

/** S10 M3 (verotty m-b): self-heal. Every reduced-motion rule hangs on <html data-rm>, which only this module sets, so a
 *  missed 'change' event must never leave the page without reduced motion. publish() re-reads the live state, always
 *  re-writes the attribute and notifies only on a real change, so calling it when nothing moved costs nothing. It runs on
 *  visibilitychange and pageshow (a hidden or bfcache document re-evaluates media queries only at its next rendering
 *  update), at every round start and at every shot start (js/game.js, M3b: 2 of 10 emulated flips were missed until the next
 *  round). */
export function syncRM() { publish(); }

(mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(publish);
document.addEventListener('visibilitychange', publish);
addEventListener('pageshow', publish);
publish();

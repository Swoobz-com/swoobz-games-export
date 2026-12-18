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

/* S11 t12b (HANDOFF S11b B.4): self-heal AT REST. During a round the game's frame clock calls syncRM() every frame; at rest there
 * is no frame loop, so a missed 'change' event left the board's endless idle loops running until the next PLAY. Two cheap heals:
 *  - publish() on every pointerdown (document, capture, passive): any touch re-reads the live state before the game handles it;
 *  - a slow idle poll (REST_POLL_MS) that runs ONLY at rest and only while the document is visible. js/game.js calls
 *    setRMAtRest(false) where its frame clock starts (round start) and setRMAtRest(true) where it stops (round end), so the poll and
 *    the frame clock never run together and a round pays nothing for it.
 * Both are module consts (RG-C5: device state only, never a wager, balance, outcome or streak). REST_HEAL = false switches both off;
 * the gate _s11-t12b-rm-rest-check.mjs serves this file with it flipped as its must-fail control. */
const REST_HEAL = true;
const REST_POLL_MS = 1000;
let atRest = true;      // the page loads at rest (round state idle)
let restTimer = 0;
function restPoll() {
  const want = REST_HEAL && atRest && !document.hidden;
  if (want && !restTimer) restTimer = setInterval(publish, REST_POLL_MS);
  else if (!want && restTimer) { clearInterval(restTimer); restTimer = 0; }
}
/** js/game.js: false at round start (the frame clock takes over), true at round end. Re-reads the state on every switch. */
export function setRMAtRest(on) { atRest = !!on; publish(); restPoll(); }

(mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(publish);
document.addEventListener('visibilitychange', () => { publish(); restPoll(); });
addEventListener('pageshow', () => { publish(); restPoll(); });
if (REST_HEAL) document.addEventListener('pointerdown', () => publish(), { capture: true, passive: true });
publish();
restPoll();

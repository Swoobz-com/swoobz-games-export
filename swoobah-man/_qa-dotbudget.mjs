/* DOTBUDGET — how many dots does the board actually need?
 *
 * Tim: "make the map a little bigger so there are more dots so people have the
 * chance to play a little bit before they reach the 96 RTP."
 *
 * Two of those three things are worth checking against the engine rather than
 * agreeing with, because the money model is counter-intuitive here:
 *
 *   1. RTP IS NOT A DESTINATION. `P_n = M[0]/M[n]` makes the return exactly
 *      96.000000% at EVERY rung — dot 1 and dot 400 alike. There is no point in
 *      a run at which 96% is "reached"; you are standing on it the whole time.
 *   2. RUN LENGTH IS SET BY THE PER-DOT BUST RATE, NOT BY THE DOT COUNT. The
 *      median run is where P_n crosses 0.5. That is a property of the PROFILE.
 *      Putting more dots on the board does not lengthen a run any more than a
 *      longer road makes a tank of petrol go further.
 *
 * What a bigger board DOES buy is HEADROOM: the run that never busts eventually
 * eats the last dot. This measures where that bites, per profile, so the board
 * is sized against a number instead of a feeling.
 *
 * Everything below is read off the REAL ladder in js/math.js — no closed form,
 * because the ladder is integer-rounded per rung and the exponential is only an
 * approximation of it.
 *
 * Usage: node _qa-dotbudget.mjs [dotCounts...]
 */
import { readFileSync } from 'node:fs';

/* js/math.js is a browser IIFE hanging itself on a root object. Give it one. */
const root = {};
new Function('window', 'module', readFileSync('js/math.js', 'utf8'))(root, undefined);
const SM = root.SwoobahMath;
if (!SM) { console.error('could not load SwoobahMath'); process.exit(1); }

const COUNTS = process.argv.slice(2).map(Number).filter((n) => n > 0);
const BOARDS = COUNTS.length ? COUNTS : [244, 277, 400, 500, 650, 800];
const PROFILES = ['low', 'medium', 'high', 'sheer'].filter((p) => {
  try { SM.multiplierBps(1, p); return true; } catch { return false; }
});

const survive = (n, p) => {
  const r = SM.survivalRational(n, p);
  return Number(r.num) / Number(r.den);
};
/* multiplierBps returns a BigInt — the whole money engine is integer by design
 * (no IEEE 754 anywhere near a payout). Convert only here, for display. */
const mult = (n, p) => Number(SM.multiplierBps(n, p)) / 10000;

const line = (s = '') => console.log(s);
line();
line('  DOTBUDGET — what a bigger board actually changes');
line('  ' + '─'.repeat(74));
line();
line('  RTP first, because it is the premise being questioned:');
for (const p of PROFILES) {
  const at = [1, 10, 50, 200].map((n) => {
    const s = survive(n, p), m = mult(n, p);
    return `${(100 * s * m).toFixed(4)}%`;
  });
  line(`    ${SM.PROFILES ? p.padEnd(7) : p.padEnd(7)}  survival x multiplier at dots 1/10/50/200:  ${at.join('  ')}`);
}
line();
line('  Every entry is 96%. RTP is flat along the whole run by construction, so');
line('  there is nothing to "play towards" — more dots cannot move it.');
line();

line('  ' + '─'.repeat(74));
line('  RUN LENGTH — where survival crosses 0.5, 0.1, 0.01. Board-size independent.');
line();
line('    profile   median   1-in-10   1-in-100   what the median run pays');
for (const p of PROFILES) {
  const find = (t) => { let n = 1; while (n < 5000 && survive(n, p) > t) n++; return n; };
  const med = find(0.5);
  line(`    ${p.padEnd(9)} ${String(med).padStart(6)}   ${String(find(0.1)).padStart(7)}   ${String(find(0.01)).padStart(8)}   ${mult(med, p).toFixed(3)}x`);
}
line();
line('  THIS is the lever for "play a little bit longer" — the profile dial, not');
line('  the dot count. js/math.js already holds the STEADY switch, tested and');
line('  parked since session 4.');
line();

line('  ' + '─'.repeat(74));
line('  HEADROOM — the share of runs that would EAT THE WHOLE BOARD and run out');
line('  of map. THIS is what a bigger board actually buys, and the only thing.');
line();
line('    dots      ' + PROFILES.map((p) => p.padStart(10)).join(''));
for (const d of BOARDS) {
  line(`    ${String(d).padStart(5)}     ` + PROFILES.map((p) => {
    const s = survive(d, p);
    return (s < 1e-6 ? '<0.0001%' : (100 * s).toFixed(4) + '%').padStart(10);
  }).join(''));
}
line();
line('    A run that clears the board is a run the game has no answer for, so the');
line('    board wants to be big enough that this stays rare. Read DOWN the column');
line('    of whichever profile ships.');
line();
line('  ' + '─'.repeat(74));
line('  THE CEILING — the most a player can reach ON FOOT, by board size.');
line();
line('    dots      ' + PROFILES.map((p) => p.padStart(12)).join(''));
for (const d of BOARDS) {
  line(`    ${String(d).padStart(5)}     ` + PROFILES.map((p) => {
    const cap = SM.capRung(p);
    const n = Math.min(d, cap);
    return (mult(n, p).toFixed(2) + 'x' + (d > cap ? '*' : '')).padStart(12);
  }).join(''));
}
line();
line('    * board is longer than the ladder — the cap rung is reached before the');
line('      last dot, so those extra dots buy nothing at all.');
line();
for (const p of PROFILES) line(`    ${p.padEnd(8)} cap rung ${SM.capRung(p)}`);
line();

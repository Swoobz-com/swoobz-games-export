/* _qa-swoobz-vocab.mjs — C2/C4: the COMPLETE published vocabulary of the engine,
 * captured by RUNNING it, not by reading it. READ ONLY.
 *
 * Two inventories:
 *   A · static  — every `type:` literal and every returned verb, taken from the
 *                 COMMENT-STRIPPED source so a word in prose cannot inflate it.
 *   B · live    — every event type and every verb actually emitted across N
 *                 seeded rounds played to settlement. This is what a UI will see.
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const MATH = readFileSync('js/xlmath.js', 'utf8');
const ROUND = readFileSync('js/xlround.js', 'utf8');
new Function(MATH).call(globalThis);
new Function(ROUND).call(globalThis);
const X = globalThis.SwoobahXL;
const R = globalThis.SwoobahXLRound;

/* ---------- A · static inventory from comment-stripped source ---------- */
function stripComments(src) {
  let out = '';
  let i = 0, state = 'code', quote = '';
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (state === 'code') {
      if (c === '/' && d === '/') { state = 'line'; i += 2; continue; }
      if (c === '/' && d === '*') { state = 'block'; i += 2; continue; }
      if (c === '"' || c === "'" || c === '`') { state = 'str'; quote = c; out += c; i++; continue; }
      out += c; i++; continue;
    }
    if (state === 'line') { if (c === '\n') { state = 'code'; out += c; } i++; continue; }
    if (state === 'block') { if (c === '*' && d === '/') { state = 'code'; i += 2; continue; } if (c === '\n') out += c; i++; continue; }
    if (state === 'str') { out += c; if (c === '\\') { out += src[i + 1] || ''; i += 2; continue; } if (c === quote) state = 'code'; i++; continue; }
  }
  return out;
}
const codeOnly = stripComments(ROUND);
const evTypes = new Set();
for (const m of codeOnly.matchAll(/type:\s*'([^']+)'/g)) evTypes.add(m[1]);
for (const m of codeOnly.matchAll(/type:\s*\w+\s*\?\s*'([^']+)'\s*:\s*'([^']+)'/g)) { evTypes.add(m[1]); evTypes.add(m[2]); }
const returned = new Set();
for (const m of codeOnly.matchAll(/return\s+'([^']+)'/g)) returned.add(m[1]);
const phaseKinds = new Set();
for (const m of codeOnly.matchAll(/kind:\s*'([^']+)'/g)) phaseKinds.add(m[1]);
for (const m of codeOnly.matchAll(/kind\s*[!=]==\s*'([^']+)'/g)) phaseKinds.add(m[1]);
const verbs = new Set();
for (const m of codeOnly.matchAll(/verb\s*=\s*'([^']+)'/g)) verbs.add(m[1]);
for (const m of codeOnly.matchAll(/verb\s*=\s*[^;]*\?\s*'([^']+)'\s*:\s*'([^']+)'/g)) { verbs.add(m[1]); verbs.add(m[2]); }

console.log('=== A · STATIC INVENTORY (comment-stripped source) ===');
console.log('  event type: literals   ', [...evTypes].sort().join(' · '));
console.log('  phase kinds            ', [...phaseKinds].sort().join(' · '));
console.log('  verbs assigned         ', [...verbs].sort().join(' · '));
console.log('  every returned string  ', [...returned].sort().join(' · '));
console.log('  xlmath outcome consts  ', [X.CLIMB, X.CUT, X.BUST].join(' · '));

/* ---------- B · live inventory: play real rounds ---------- */
const SHA = (buf) => createHash('sha256').update(buf).digest();
R.__installSyncDigest(SHA);

const seenEvents = new Map();
const seenVerbs = new Map();
const seenOutcomeKeys = new Set();
const seenPhase = new Map();
R.subscribe((s, e) => {
  const key = e.type + (e.fake === true ? ' {fake:true}' : e.fake === false ? ' {fake:false}' : '');
  seenEvents.set(key, (seenEvents.get(key) || 0) + 1);
});

const N = Number(process.argv[2] || 400);
let settled = 0, wins = 0;
for (let r = 0; r < N; r++) {
  const st = R.makeState();
  const seed = new Uint8Array(32);
  new DataView(seed.buffer).setUint32(0, r + 1);
  R.commitSyncWithSeed(st, seed, new Uint8Array(8));
  seenPhase.set(st.phase.kind, (seenPhase.get(st.phase.kind) || 0) + 1);
  let guard = 0;
  while (st.phase.kind !== 'settled' && guard++ < 5000) {
    R.pumpTapes(st);
    const v = R.eatDot(st);
    seenVerbs.set(v, (seenVerbs.get(v) || 0) + 1);
    seenPhase.set(st.phase.kind, (seenPhase.get(st.phase.kind) || 0) + 1);
    /* every 40th dot, exercise the pellet and (once whole) the rope */
    if (guard % 40 === 0) {
      const p = R.eatPowerPellet(st);
      seenVerbs.set('[pellet] ' + p, (seenVerbs.get('[pellet] ' + p) || 0) + 1);
    }
    if (r % 3 === 0 && R.ropeIsLive(st) && guard > 60) { R.grabRope(st); }
    if (r % 7 === 0 && !R.ropeIsLive(st) && guard === 5) { R.grabRope(st); }
  }
  if (st.phase.kind === 'settled') {
    settled++;
    if (st.outcome.won) wins++;
    for (const k of Object.keys(st.outcome)) seenOutcomeKeys.add(k);
    /* an after-settle dot, to see the 'ignored' verb */
    const v = R.eatDot(st);
    seenVerbs.set(v, (seenVerbs.get(v) || 0) + 1);
    const p = R.eatPowerPellet(st);
    seenVerbs.set('[pellet] ' + p, (seenVerbs.get('[pellet] ' + p) || 0) + 1);
    R.newRound(st);
    seenPhase.set(st.phase.kind, (seenPhase.get(st.phase.kind) || 0) + 1);
  }
}

console.log(`\n=== B · LIVE INVENTORY over ${N} seeded rounds (${settled} settled, ${wins} paid) ===`);
console.log('  EVENT TYPES a UI subscriber actually receives:');
for (const [k, v] of [...seenEvents.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`    ${k.padEnd(26)} x${v}`);
}
console.log('  VERBS eatDot()/eatPowerPellet() actually return:');
for (const [k, v] of [...seenVerbs.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`    ${String(k).padEnd(26)} x${v}`);
}
console.log('  PHASE kinds actually observed:', [...seenPhase.keys()].sort().join(' · '));
console.log('  outcome object keys (the settle record a UI reads):');
console.log('   ', [...seenOutcomeKeys].join(', '));

/* ---------- C4 · naming cohesion ---------- */
console.log('\n=== C4 · GLOBALS ON THE PAGE ===');
const before = new Set(Object.keys(globalThis));
const M2 = readFileSync('js/math.js', 'utf8');
const R2 = readFileSync('js/round.js', 'utf8');
new Function(M2).call(globalThis);
new Function(R2).call(globalThis);
const added = Object.keys(globalThis).filter((k) => !before.has(k));
console.log('  from js/xlmath.js + js/xlround.js : SwoobahXL, SwoobahXLRound');
console.log('  from js/math.js  + js/round.js    :', added.join(', '));
console.log('  SwoobahXL frozen?      ', Object.isFrozen(globalThis.SwoobahXL));
console.log('  SwoobahXLRound frozen? ', Object.isFrozen(globalThis.SwoobahXLRound));
console.log('  SwoobahMath frozen?    ', Object.isFrozen(globalThis.SwoobahMath));
console.log('  SwoobahRound frozen?   ', Object.isFrozen(globalThis.SwoobahRound));
const xlKeys = Object.keys(globalThis.SwoobahXL);
const mKeys = Object.keys(globalThis.SwoobahMath);
console.log('  names in BOTH SwoobahXL and SwoobahMath (same word, two engines):');
console.log('   ', xlKeys.filter((k) => mKeys.includes(k)).join(', '));
const rKeys = Object.keys(globalThis.SwoobahRound);
const xrKeys = Object.keys(globalThis.SwoobahXLRound);
console.log('  names in BOTH SwoobahXLRound and SwoobahRound:');
console.log('   ', xrKeys.filter((k) => rKeys.includes(k)).join(', '));
console.log('  in SwoobahMath but MISSING from SwoobahXL:');
console.log('   ', mKeys.filter((k) => !xlKeys.includes(k)).join(', '));

mkdirSync('output/swoobzqa', { recursive: true });
writeFileSync('output/swoobzqa/vocab.json', JSON.stringify({
  staticEventTypes: [...evTypes].sort(), phaseKinds: [...phaseKinds].sort(),
  verbs: [...verbs].sort(), returned: [...returned].sort(),
  liveEvents: Object.fromEntries(seenEvents), liveVerbs: Object.fromEntries(seenVerbs),
  outcomeKeys: [...seenOutcomeKeys], rounds: N, settled, wins,
}, null, 2));
console.log('\nwrote output/swoobzqa/vocab.json');

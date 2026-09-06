/**
 * _qa-hunter-clip.mjs — the WARDEN'S CLIP SELECTOR, gated (S34 R6).
 *
 *   node _qa-hunter-clip.mjs            # 8 assertions, all green
 *   node _qa-hunter-clip.mjs --control  # the same run with the selector reading the seal; 5 and 6 RED
 *
 * WHAT THIS PROVES, and why it is worth its own file.
 *
 * `hunterClip(h)` is the whole of the Buster's new acting: it decides which of the four sheets and
 * which of its thirty frames the warden shows at this instant. It is drawn on the same canvas as the
 * indistinguishability claim 13k makes — a fake Buster and a real one must be BYTE-IDENTICAL from the
 * moment each fires until the turn — so a selector that consulted anything other than the stage and
 * the Buster's own clock would be a channel through which the seal leaks into the pixels.
 *
 * So this file lifts the function OUT OF THE SOURCE TEXT of js/xlplay.js (not out of a rewritten copy
 * of it, not out of a browser where a hundred other things could be supplying the answer) and asks it
 * three questions:
 *
 *   (a) RANGE      for every stage x every millisecond on a dense grid, the frame it names exists —
 *                  an integer in 0..29 — and the clip it names is one of the four that are on disk.
 *   (b) PURE       calling it twice with the same stage and the same h.t gives the same answer, and
 *                  calling it on TWO DIFFERENT hunter objects that agree on stage and t — one carrying
 *                  __sealedFake true, the other false, plus different paths, scripts and squares —
 *                  gives the same answer. That is the 13k shape, made cheap enough to run in a second.
 *   (c) SHAPE      approach/approach2 select no clip at all (the walk sheet paints), the one-shots
 *                  hold their last frame instead of wrapping, 'caught' carries the lunge clip across
 *                  the stage line and only then starts its own loop, and the loop wraps.
 *
 * THE CONTROL is not a mood: `--control` rewrites the lifted text so the selector reads h.__sealedFake
 * (the exact defect the whole file exists to forbid — a paint that knows). Assertions 5 and 6 must go
 * RED under it, and 4 must NOT: the defect is deterministic, so 'same input, same answer' is the wrong
 * instrument for it. A gate whose control passes is not measuring anything.
 */
import { readFileSync } from 'fs';

const CONTROL = process.argv.includes('--control');
const SRC = readFileSync(new URL('./js/xlplay.js', import.meta.url), 'utf8');

/* ── LIFT THE FUNCTION, AND THE CONSTANTS IT READS, OUT OF THE SHIPPED FILE ──────────────────────
 * Nothing here re-implements the selector. If the function is renamed, moved or deleted, this file
 * throws rather than quietly testing a copy that no longer exists. */
function lift(name) {
  const at = SRC.indexOf('\n  function ' + name + '(');
  if (at < 0) throw new Error('could not find function ' + name + ' in js/xlplay.js');
  let i = SRC.indexOf('{', at), depth = 0, end = -1;
  for (let j = i; j < SRC.length; j++) {
    if (SRC[j] === '{') depth += 1;
    else if (SRC[j] === '}') { depth -= 1; if (depth === 0) { end = j + 1; break; } }
  }
  if (end < 0) throw new Error('unbalanced braces lifting ' + name);
  return SRC.slice(at, end);
}
function constOf(name) {
  const m = SRC.match(new RegExp('\\n  var ' + name + ' = ([^;]+);'));
  if (!m) throw new Error('could not find constant ' + name + ' in js/xlplay.js');
  return m[1].trim();
}

/* S35: the frame count is PER CLIP now (HUNTER_CLIP_FRAMES; `lunge` was re-keyed 30 -> 60 over the
 * same duration), and hunterClip plays every clip at frames/durationMs through the shared helper
 * clipFrame. Both are READS of the contract — no assertion below changed, they just ask the right
 * object for "how many frames does THIS clip have". */
const CONSTS = ['HUNTER_CLIP_FRAMES', 'HUNTER_SEARCH_MS', 'HUNTER_STEP_MS',
                'HUNTER_CLIP_LUNGE_MS', 'HUNTER_CLIP_CAUGHT_MS', 'HUNTER_CLIP_WITHDRAW_MS'];
const preamble = CONSTS.map((c) => 'var ' + c + ' = ' + constOf(c) + ';').join('\n');
let body = lift('clipFrame') + '\n' + lift('hunterClip');
if (CONTROL) {
  /* THE DEFECT: the paint takes a look at the seal and shows a fake one frame behind. Same stage,
   * same clock, same square — and a different picture. */
  body = body.replace('if (h.stage === \'search\') return { clip: \'search\', frame: once(\'search\', h.t, HUNTER_SEARCH_MS) };',
                      'if (h.stage === \'search\') return { clip: \'search\', frame: once(\'search\', h.t - (h.__sealedFake === true ? 40 : 0), HUNTER_SEARCH_MS) };');
  if (body.indexOf('__sealedFake') < 0) throw new Error('the control did not apply — its anchor moved');
}
const K = CONSTS.reduce((o, c) => o, null);
const fn = new Function(preamble + '\nvar hunterClipsReady = function () { return true; };\n' + body +
                        '\nreturn hunterClip;')();
const C = Object.fromEntries(CONSTS.map((c) => {
  const v = new Function(preamble + 'return ' + c + ';')();
  return [c, typeof v === 'object' ? v : Number(v)];
}));
/* how many frames THIS clip has — the one thing that used to be a single global */
const FR = (clip) => C.HUNTER_CLIP_FRAMES[clip];

/* ── the scoreboard ─────────────────────────────────────────────────────────────────────────── */
let ran = 0, failed = 0;
const reds = [];
function ok(id, name, pass, detail) {
  ran += 1; if (!pass) { failed += 1; reds.push(id); }
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${id}  ${name}`);
  if (detail) console.log(`        ${detail}`);
}

const STAGES = ['approach', 'search', 'approach2', 'lunge', 'caught', 'withdraw'];
const CLIPS = ['search', 'lunge', 'caught', 'withdraw'];
/* two hunters that agree on the only two things the selector is allowed to see, and disagree on
 * everything else a Buster carries — including the seal */
const mk = (stage, t, fake) => ({
  stage, t,
  __sealedFake: fake, script: fake ? 'B' : 'A', spawn: fake ? [3, 4] : [40, 19],
  path: fake ? [[1, 1]] : [[9, 9]], approachSteps: fake ? 10 : 7, revealReads: fake ? 1 : 0,
});

/* a dense grid: every stage across 0..4000 ms in 1 ms steps for the first 1200 (where every
 * transition lives) and 5 ms after */
function grid() {
  const out = [];
  for (let t = 0; t <= 1200; t += 1) out.push(t);
  for (let t = 1205; t <= 4000; t += 5) out.push(t);
  return out;
}
const TS = grid();

console.log('');
console.log('  the warden\'s clip selector' + (CONTROL ? '   [CONTROL: the paint reads the seal]' : ''));
console.log('');

/* 1 · RANGE ───────────────────────────────────────────────────────────────────────────────── */
let bad = null, seen = new Set();
for (const st of STAGES) for (const t of TS) {
  const r = fn(mk(st, t, false));
  if (r === null) { seen.add(st + ':null'); continue; }
  seen.add(st + ':' + r.clip);
  if (!CLIPS.includes(r.clip)) { bad = bad || ['clip', st, t, r]; }
  if (!(Number.isInteger(r.frame) && r.frame >= 0 && r.frame < FR(r.clip))) bad = bad || ['frame', st, t, r];
}
ok('1', `every stage x ${TS.length} instants names a real sheet and an integer frame inside that clip's own count ${JSON.stringify(C.HUNTER_CLIP_FRAMES)}`,
   bad === null, bad ? 'first offender ' + JSON.stringify(bad) : [...seen].sort().join(' · '));

/* 2 · NULL FOR A HUNTER WITH NO CLIPS ─────────────────────────────────────────────────────── */
ok('2', 'a null hunter selects nothing (the walk sheet paints, never a placeholder)',
   fn(null) === null && fn(undefined) === null);

/* 3 · THE WALKING STAGES SELECT NO CLIP ───────────────────────────────────────────────────── */
let walkOnly = true;
for (const st of ['approach', 'approach2']) for (const t of TS) if (fn(mk(st, t, false)) !== null) walkOnly = false;
ok('3', 'approach and approach2 select NO clip — the warden walks on his walk sheet', walkOnly);

/* 4 · DETERMINISTIC: the same input twice ─────────────────────────────────────────────────── */
let same = true, firstD = null;
for (const st of STAGES) for (const t of TS) {
  const a = JSON.stringify(fn(mk(st, t, false))), b = JSON.stringify(fn(mk(st, t, false)));
  if (a !== b) { same = false; firstD = firstD || [st, t, a, b]; }
}
ok('4', 'called twice with the same stage and the same h.t it answers the same thing', same,
   firstD ? 'first divergence ' + JSON.stringify(firstD) : `${STAGES.length * TS.length} calls`);

/* 5 · THE 13k SHAPE: a fake and a real agree ──────────────────────────────────────────────── */
let agree = true, firstF = null, compared = 0;
for (const st of STAGES) for (const t of TS) {
  const a = JSON.stringify(fn(mk(st, t, true))), b = JSON.stringify(fn(mk(st, t, false)));
  compared += 1;
  if (a !== b) { agree = false; firstF = firstF || [st, t, a, b]; }
}
ok('5', 'two Busters with the same stage and h.t — one sealed FAKE, one REAL — select the same frame',
   agree, firstF ? 'first divergence ' + JSON.stringify(firstF) : `${compared} pairs identical`);

/* 6 · AND IT NEVER MENTIONS THE SEAL ──────────────────────────────────────────────────────── */
/* the text under test is `body` — the ACTIVE selector, control applied — and not a fresh lift of the
 * file, or this assertion could never be turned red and would be a tautology dressed as a check. */
ok('6', 'the selector own text',
   !/__sealedFake|Date\.now|Math\.random|clockMs/.test(body),
   'the lifted text is ' + body.length + ' bytes');

/* 7 · THE ONE-SHOTS HOLD, THE LOOP WRAPS ──────────────────────────────────────────────────── */
const last = (clip) => FR(clip) - 1;
const holdSearch = fn(mk('search', C.HUNTER_SEARCH_MS, false)).frame === last('search') &&
                   fn(mk('search', C.HUNTER_SEARCH_MS * 9, false)).frame === last('search');
const holdWith = fn(mk('withdraw', C.HUNTER_CLIP_WITHDRAW_MS * 4, false)).frame === last('withdraw');
const holdLunge = fn(mk('lunge', C.HUNTER_CLIP_LUNGE_MS * 4, false)).frame === last('lunge');
const startsAt0 = STAGES.every((st) => { const r = fn(mk(st, 0, false)); return r === null || r.frame === 0 || st === 'caught'; });
ok('7', 'the one-shots start on frame 0 and HOLD their last frame instead of wrapping',
   holdSearch && holdWith && holdLunge && startsAt0,
   `search@end ${fn(mk('search', C.HUNTER_SEARCH_MS, false)).frame} · withdraw@4x ${fn(mk('withdraw', C.HUNTER_CLIP_WITHDRAW_MS * 4, false)).frame} · lunge@4x ${fn(mk('lunge', C.HUNTER_CLIP_LUNGE_MS * 4, false)).frame}`);

/* 8 · 'caught' CARRIES THE LUNGE ACROSS THE STAGE LINE, THEN LOOPS ────────────────────────── */
const handover = C.HUNTER_CLIP_LUNGE_MS - C.HUNTER_STEP_MS;
const atLunge = fn(mk('caught', 0, false));
const justBefore = fn(mk('caught', handover - 1, false));
const justAfter = fn(mk('caught', handover, false));
const wrapped = fn(mk('caught', handover + C.HUNTER_CLIP_CAUGHT_MS, false));
/* the seam: the lunge's last frame is the caught clip's first frame, and the sheets are built so
 * those two images are byte-identical (assets/hunter-clips, lunge f29 == caught f0) */
const seamOk = justBefore.clip === 'lunge' && justBefore.frame === last('lunge') &&
               justAfter.clip === 'caught' && justAfter.frame === 0 &&
               atLunge.clip === 'lunge' && wrapped.clip === 'caught' && wrapped.frame === 0;
ok('8', "'caught' finishes the lunge clip first, then loops its own — and the loop wraps to frame 0",
   seamOk, `t=0 ${JSON.stringify(atLunge)} · t=${handover - 1} ${JSON.stringify(justBefore)} · ` +
           `t=${handover} ${JSON.stringify(justAfter)} · +one loop ${JSON.stringify(wrapped)}`);

console.log('');
console.log(`  ${ran - failed} of ${ran} · ${failed} failed`);
if (CONTROL) {
  /* the control injects ONE defect — a selector that reads the seal — and exactly two assertions can
   * see it: 5 (a fake and a real disagree) and 6 (the text names the seal). 4 stays green on purpose:
   * the defect is deterministic, so "same input, same answer" is the wrong instrument for it, and
   * saying so is the difference between a control and a wish. */
  const want = ['5', '6'];
  const exact = reds.length === want.length && want.every((r) => reds.includes(r));
  console.log(`  (control: exactly 5 and 6 must be red — red were [${reds.join(', ')}])`);
  process.exit(exact ? 0 : 1);
}
process.exit(failed ? 1 : 0);

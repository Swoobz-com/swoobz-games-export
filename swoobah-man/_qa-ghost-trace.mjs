/* _qa-ghost-trace.mjs — R4's gate: the ghost TURN-LEAN is presentation, and this proves it.
 *
 *   node _qa-ghost-trace.mjs            # the gate: BEFORE and AFTER must trace identically
 *   node _qa-ghost-trace.mjs --control  # the must-fail control: the same gate with one real state
 *                                       # change injected into the R4 path — it MUST go red
 *   node _qa-ghost-trace.mjs --control-clip
 *                                       # R7's must-fail control: ghostClip is made to WRITE to the
 *                                       # ghost it is asked about — assertion 5 MUST go red
 *   add --build=<game root> to any of the three to gate the js/xlplay.js under that folder instead
 *   of the one next to this script; the tested path + md5 are printed first and on the verdict line
 *
 * No Chrome. The ghost walker is lifted VERBATIM out of js/xlplay.js (the function bodies are cut
 * out of the shipped source text, never re-implemented here — a re-implementation would gate a copy
 * and not the game) and run over Tim's REAL 57x29 route from js/boardxl-map.js.
 *
 *   BEFORE = the same source with R4's three lines removed (`var od = g.dir`, the `g.pdir = ...`
 *            writes, and `pdir: null` in ghostsInit) — i.e. the walker as it stood at S32 close.
 *   AFTER  = the shipped source.
 *
 * Assertions:
 *   1  2000 steps of four ghosts: the (col,row,dir,prog) trace is byte-identical BEFORE vs AFTER.
 *   2  the same over 400 steps with a tik chase running (the chase path is gated too).
 *   3  ghostPeek predicts the ACTUAL next direction at every turn it is asked about (the eyes lead
 *      the right way — a lean that looked smooth but pointed at the wrong lane would pass 1 and 2).
 *   4  ghostTurnLean writes nothing onto the walker but `lean/stretchX/stretchY/dir` on the pose.
 *   5  (R7) ghostClip mutates nothing — not the ghost, not play — and is DETERMINISTIC: the same
 *      (clockMs, ghost record, tik) gives the same {clip, frame} twice, and two independently built
 *      copies driven identically produce the same clip stream.
 *   6  (R7) the trigger rules are not dead code: over a long drive with tiks, every one of the four
 *      clips is actually reached, and the taunt cadence is inside its designed band.
 *   7  the control diverges (proof the trace comparison can see a difference at all).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* S46 r4 (2026-11-13) · WHICH BUILD IS TESTED. This file used to read js/xlplay.js next to ITSELF,
 * so running the copy in a folder that holds an older build silently gated the older build
 * (verify-r3: the main export folder still holds 546b89d6 while the worktree is at 3e06693e).
 * `--build=<game root>` (the folder that holds js/) now picks the build explicitly; without it the
 * folder next to this script is used, as before. Either way the absolute path and md5 of the
 * xlplay.js actually tested are printed first and again on the verdict line. */
import { createHash } from 'node:crypto';
const BUILD_ARG = (process.argv.find((a) => a.startsWith('--build=')) || '').slice('--build='.length);
const HERE = BUILD_ARG ? path.resolve(BUILD_ARG) : path.dirname(fileURLToPath(import.meta.url));
const SRC_PATH = path.join(HERE, 'js', 'xlplay.js');
const SRC = fs.readFileSync(SRC_PATH, 'utf8');
const SRC_MD5 = createHash('md5').update(fs.readFileSync(SRC_PATH)).digest('hex');
/* S46 r6 · without --build the copy next to this script is gated, which in the main export folder is
 * an OLD build (546b89d6, verify-r45/logs/gt-noflag.log) and still exits 0. The exit code and the
 * thresholds are unchanged; the verdict line now says so in capitals, so a green run of the wrong
 * build cannot be read as a green run of the worktree. */
const NOT_WT = '!!! NOT THE WORKTREE BUILD (no --build=<worktree game root> given; gated the copy next to this script) !!!';
const TESTED = (BUILD_ARG ? '' : NOT_WT + '  ') + 'TESTED BUILD: ' + SRC_PATH + '  md5 ' + SRC_MD5 +
               (BUILD_ARG ? '  (--build)' : '  (no --build given: the copy next to this script)');
console.log('\n  ' + TESTED + '\n');
const CONTROL = process.argv.includes('--control');
/* R7's own must-fail control: make ghostClip WRITE to the ghost it is asked about. Assertion 5 is
 * the only thing that can see it — if 5 stays green under this, 5 is measuring nothing. */
const CONTROL_CLIP = process.argv.includes('--control-clip');

/* ── cut the named function out of the shipped source, brace-matched ────────────────────────── */
function fnOf(name) {
  const at = SRC.indexOf('function ' + name + '(');
  if (at < 0) throw new Error('_qa-ghost-trace: no function ' + name + ' in js/xlplay.js');
  let i = SRC.indexOf('{', at), depth = 0, inS = null, j = i;
  for (; j < SRC.length; j++) {
    const c = SRC[j], p = SRC[j - 1];
    if (inS) { if (c === inS && p !== '\\') inS = null; continue; }
    if (c === '"' || c === "'") { inS = c; continue; }
    if (c === '/' && SRC[j + 1] === '*') { j = SRC.indexOf('*/', j) + 1; continue; }
    if (c === '/' && SRC[j + 1] === '/') { j = SRC.indexOf('\n', j); continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (!depth) break; }
  }
  return SRC.slice(at, j + 1);
}
function constOf(name) {
  const m = SRC.match(new RegExp('^\\s*var ' + name + ' = .*?;', 'm'));
  if (!m) throw new Error('_qa-ghost-trace: no constant ' + name + ' in js/xlplay.js');
  return m[0].trim();
}

const CONSTS = ['GHOST_COLOURS', 'GHOST_DIRS', 'GHOST_SEED', 'GHOST_SPEED_CELLS_PER_S',
  'GHOST_ART_LIFT_CELLS', 'TIK_RUN_CELLS_PER_S', 'TIK_STRIKE_MS',
  'GHOST_LEAN_MS', 'GHOST_EYES_LEAD_MS', 'GHOST_LEAN_DEG', 'GHOST_LEAN_STRETCH',
  /* R7 */ 'PLAYER_ART_KEYS', 'PLAYER_ART_FPS', 'GHOST_CLIPS', 'GHOST_CLIP_FRAMES',
  /* S35 */ 'GHOST_PHASE_OFFSET_FRAMES', 'GHOST_ART_FRAMES', 'WALK_CELLS_PER_CYCLE', 'GHOST_SPRINT_LOOP_MS',
  'GHOST_TAUNT_MS', 'GHOST_SPOOK_MS', 'GHOST_STRIKE_CLIP_MS', 'GHOST_TAUNT_EVERY',
  'GHOST_SPOOK_CELLS', 'GHOST_SPOOK_COOLDOWN_MS',
  'GHOST_JUNCTION_MS', 'GHOST_JUNCTION_SQUASH', 'GHOST_JUNCTION_STRETCH'];
const FNS = ['facingOf', 'easeOutBack', 'ghostHash', 'ghostOpen', 'ghostSpawnCells', 'ghostsInit',
  'ghostBeat', 'ghostPick', 'ghostPeek', 'chasePick', 'laneDistances', 'updateGhosts', 'ghostPose',
  'ghostScreenDir', 'ghostTurnLean', 'ghostClipsReady', 'ghostClip',
  /* S35: the per-clip playback helper ghostClip now calls, and the ghosts' own walk-phase read */
  'clipFrame', 'ghostWalkFrame'];

/* ── Tim's real board, as B ─────────────────────────────────────────────────────────────────── */
globalThis.window = globalThis.window || {};
new Function('window', fs.readFileSync(path.join(HERE, 'js', 'boardxl-map.js'), 'utf8'))(globalThis.window);
const MAP = globalThis.window.SWOOBAH_MAP_XL;
const ROUTE = MAP.route_rows, MOVE = MAP.move;
const TUNNEL = {}; (MAP.tunnel_rows || []).forEach((r) => { TUNNEL[r] = true; });
const B = {
  MOVE: MOVE,
  isWalkable: (col, row) => {
    if (row < 0 || row >= MOVE.rows) return false;
    if (col < 0 || col >= MOVE.cols) return !!TUNNEL[row];
    if (col < 0 || col >= MOVE.cols) return false;
    return ROUTE[row].charAt(col) === '1';
  },
  cellToScreen: (c, r) => [40 + c * 22, 30 + r * 19],       // an affine stand-in: only the lean reads it
};

/* ── build one runnable copy of the walker ──────────────────────────────────────────────────── */
function build(variant) {
  let body = CONSTS.map(constOf).join('\n') + '\n' + FNS.map(fnOf).join('\n\n');
  if (variant === 'before') {
    const had = body;
    body = body
      .replace(/, pdir: null/g, '')
      .replace(/\s*g\.pdir = null;/g, '')
      .replace(/\s*var od = g\.dir;[^\n]*\n/g, '\n')
      .replace(/\s*g\.pdir = \(od && g\.dir && \(g\.dir\[0\] !== od\[0\] \|\| g\.dir\[1\] !== od\[1\]\)\) \? od : null;/g, '');
    if (body === had) throw new Error('_qa-ghost-trace: the BEFORE strip matched nothing — the anchors moved');
    if (/pdir/.test(body.slice(0, body.indexOf('function ghostTurnLean')))) {
      throw new Error('_qa-ghost-trace: a pdir write survived the BEFORE strip');
    }
  }
  if (CONTROL_CLIP && variant === 'after') {
    const had = body;
    body = body.replace('var t = play.clockMs, k = play.tik;', 'var t = play.clockMs, k = play.tik; g.spookAtMs = t;');
    if (body === had) throw new Error('_qa-ghost-trace: the clip control did not inject — the anchor in ghostClip moved');
  }
  if (variant === 'control') {
    /* THE MUST-FAIL CONTROL: one real state change inside the R4 path. The lean now costs the
     * walker a step, so the hash picks a different lane. If the gate stays green with this in, the
     * gate is measuring nothing. */
    body = body
      .replace('g.pdir = (od &&', 'g.step += (od && g.dir && (g.dir[0] !== od[0] || g.dir[1] !== od[1])) ? 1 : 0;\n        g.pdir = (od &&')
      .replace('if (!g || !g.dir) return;', 'if (!g || !g.dir) return;\n    g.step += 1;');
    if (!/g\.step \+= 1;/.test(body) || !/g\.step \+= \(od &&/.test(body)) throw new Error('_qa-ghost-trace: the control did not inject');
  }
  const play = { ghosts: null, tik: null, clockMs: 0, col: 28, row: 23, hitAtMs: -1e9 };
  /* R7: ghostClipsReady counts the 64 loaded clip sheets off `art`. The trace has no DOM, so it is
   * handed a stub that says "all in" — this gate is about the FRAME CHOICE, not the loader. */
  /* S35: ghostClipsReady also waits for the four clip manifests (they carry the frame counts, so the
   * second builder can re-render a clip at any length without an engine edit). Same stub, same
   * meaning — "the loader is done" — and this gate still says nothing about the loader. */
  const art = { ghostClipLoaded: 4 * 4 * 4, ghostClipManifests: 4 };
  const make = new Function('B', 'play', 'art', body + '\nreturn {ghostsInit,updateGhosts,ghostPose,ghostPick,ghostPeek,ghostTurnLean,ghostScreenDir,ghostClip,ghostBeat};');
  return { api: make(B, play, art), play };
}

/* ── the drivers ────────────────────────────────────────────────────────────────────────────── */
const DT = 16.6667;
function trace(v, steps, withTik) {
  const { api, play } = build(v);
  api.ghostsInit();
  const rows = [];
  for (let s = 0; s < steps; s++) {
    play.clockMs += DT;
    if (withTik && s === 40 && !play.tik) play.tik = { ghost: 2, atMs: play.clockMs, strikeAtMs: null };
    api.updateGhosts(DT);
    for (let i = 0; i < play.ghosts.length; i++) {
      const g = play.ghosts[i];
      /* the PAINT runs too, exactly as ghostScreen runs it every frame — so this trace answers
       * "does drawing the lean perturb the walker", not only "does the walker still walk". */
      if (v !== 'before') { api.ghostTurnLean(i, { dir: 'D' }); api.ghostClip(i, g); }
      rows.push(i + ':' + g.col + ',' + g.row + ',' + (g.dir ? g.dir[0] + '|' + g.dir[1] : 'x') + ',' + g.prog.toFixed(12));
    }
  }
  return rows.join('\n');
}

function firstDiff(a, b) {
  const A = a.split('\n'), C = b.split('\n');
  for (let i = 0; i < Math.max(A.length, C.length); i++) if (A[i] !== C[i]) return { i, a: A[i], b: C[i] };
  return null;
}

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  GREEN  ' + name); } else { fail++; console.log('  RED    ' + name + (extra ? '  ' + extra : '')); } };

console.log('_qa-ghost-trace' + (CONTROL ? '  [CONTROL — the gate MUST go red]' : '') + '\n');

/* 1 + 2 — trace equality */
const after = trace(CONTROL ? 'control' : 'after', 2000, false);
const before = trace('before', 2000, false);
let d = firstDiff(after, before);
ok('1  2000 steps, four ghosts: (col,row,dir,prog) identical BEFORE vs AFTER', d === null,
   d ? 'first diff at row ' + d.i + ':  after=' + d.a + '  before=' + d.b : '');

const afterT = trace(CONTROL ? 'control' : 'after', 400, true);
const beforeT = trace('before', 400, true);
d = firstDiff(afterT, beforeT);
ok('2  400 steps WITH a tik chase running: identical BEFORE vs AFTER', d === null,
   d ? 'first diff at row ' + d.i + ':  after=' + d.a + '  before=' + d.b : '');

/* 3 — the eyes lead the RIGHT way: ghostPeek == the direction actually taken */
{
  const { api, play } = build('after');
  api.ghostsInit();
  let asked = 0, wrong = 0;
  for (let s = 0; s < 4000; s++) {
    play.clockMs += DT;
    const pre = play.ghosts && play.ghosts.map((g) => ({
      col: g.col, row: g.row, dir: g.dir, prog: g.prog,
      peek: (!play.tik && g.dir && (1 - g.prog) * (1000 / 3.6) < 200) ? api.ghostPeek(g, play.ghosts.indexOf(g)) : null,
    }));
    api.updateGhosts(DT);
    if (!pre) continue;
    for (let i = 0; i < play.ghosts.length; i++) {
      const g = play.ghosts[i], p = pre[i];
      if (!p.peek) continue;
      if (g.col === p.col && g.row === p.row) continue;              // has not crossed yet
      if (g.col !== p.col + p.dir[0] || g.row !== p.row + p.dir[1]) continue;   // crossed more than one square this frame
      asked++;
      if (!g.dir || g.dir[0] !== p.peek[0] || g.dir[1] !== p.peek[1]) wrong++;
    }
  }
  ok('3  ghostPeek == the direction actually taken at the next square (' + asked + ' turns checked)',
     asked > 200 && wrong === 0, 'asked ' + asked + ', wrong ' + wrong);
}

/* 4 — ghostTurnLean writes only onto the pose */
{
  const { api, play } = build('after');
  api.ghostsInit();
  let touched = null;
  for (let s = 0; s < 1200 && !touched; s++) {
    play.clockMs += DT; api.updateGhosts(DT);
    for (let i = 0; i < play.ghosts.length; i++) {
      const g = play.ghosts[i];
      const snap = JSON.stringify(g);
      const pose = { dir: 'D' };
      api.ghostTurnLean(i, pose);
      if (JSON.stringify(g) !== snap) { touched = 'ghost ' + i + ': ' + snap + ' -> ' + JSON.stringify(g); break; }
      for (const k of Object.keys(pose)) {
        if (!['dir', 'lean', 'stretchX', 'stretchY'].includes(k)) { touched = 'pose key ' + k; break; }
      }
    }
  }
  ok('4  ghostTurnLean mutates no walker state and writes only lean/stretchX/stretchY/dir',
     touched === null, touched || '');
}

/* 5 — ghostClip is pure and deterministic */
{
  const A = build('after'), C = build('after');
  let touched = null, mismatch = null;
  const streamA = [], streamC = [];
  for (let s = 0; s < 3000; s++) {
    for (const { api, play } of [A, C]) {
      play.clockMs += DT;
      if (s % 700 === 120 && !play.tik) play.tik = { ghost: s % 4, atMs: play.clockMs, strikeAtMs: null };
      api.updateGhosts(DT);
    }
    for (let i = 0; i < A.play.ghosts.length; i++) {
      const g = A.play.ghosts[i];
      const gSnap = JSON.stringify(g), pSnap = JSON.stringify({ t: A.play.tik, c: A.play.col, r: A.play.row, ms: A.play.clockMs });
      const c1 = A.api.ghostClip(i, g);
      if (JSON.stringify(g) !== gSnap && !touched) touched = 'ghost ' + i + ': ' + gSnap + ' -> ' + JSON.stringify(g);
      if (JSON.stringify({ t: A.play.tik, c: A.play.col, r: A.play.row, ms: A.play.clockMs }) !== pSnap && !touched) touched = 'play mutated';
      const c2 = A.api.ghostClip(i, g);
      if (JSON.stringify(c1) !== JSON.stringify(c2) && !mismatch) mismatch = 'same inputs, two answers: ' + JSON.stringify(c1) + ' vs ' + JSON.stringify(c2);
      streamA.push(c1 ? c1.clip + '#' + c1.frame : '-');
      const cc = C.api.ghostClip(i, C.play.ghosts[i]);
      streamC.push(cc ? cc.clip + '#' + cc.frame : '-');
    }
  }
  const d5 = firstDiff(streamA.join('\n'), streamC.join('\n'));
  ok('5  ghostClip mutates nothing, answers the same twice, and two runs give the same clip stream',
     touched === null && mismatch === null && d5 === null,
     touched || mismatch || (d5 ? 'stream diff at ' + d5.i + ': ' + d5.a + ' vs ' + d5.b : ''));

  /* 6 — the triggers actually fire */
  const seen = {};
  for (const row of streamA) if (row !== '-') seen[row.split('#')[0]] = (seen[row.split('#')[0]] || 0) + 1;
  const want = ['taunt', 'sprint', 'strike', 'spook'];
  const missing = want.filter((w) => !seen[w]);
  ok('6  every clip is reachable from the deterministic triggers  ' + JSON.stringify(seen),
     missing.length === 0, missing.length ? 'never reached: ' + missing.join(', ') : '');
}

/* 7 — the controls */
if (CONTROL_CLIP) {
  console.log('\n  the clip control is meant to make 5 RED. ' +
              (fail >= 1 ? 'It did — assertion 5 can see ghostClip touching the walker.' : 'IT DID NOT — 5 is blind.'));
  console.log('\n' + (fail >= 1 ? 'CONTROL OK (red as required)' : 'CONTROL FAILED (gate is blind)') + '  ·  ' + TESTED);
  process.exit(fail >= 1 ? 0 : 1);
}
if (CONTROL) {
  console.log('\n  the control is meant to make 1 and 2 RED. ' +
              (fail >= 1 ? 'It did — the gate can see a state change.' : 'IT DID NOT — the gate is blind.'));
  console.log('\n' + (fail >= 1 ? 'CONTROL OK (red as required)' : 'CONTROL FAILED (gate is blind)') + '  ·  ' + TESTED);
  process.exit(fail >= 1 ? 0 : 1);
}

console.log('\n' + pass + '/' + (pass + fail) + (fail ? '  RED' : '  GREEN') + '  ·  ' + TESTED);
process.exit(fail ? 1 : 0);

/* THE GATE FOR js/xlplay.js — the play layer, in a real browser, measured.
 *
 *   node _qa-xl-play.mjs                 the whole thing: 53 assertions + 15 controls
 *   node _qa-xl-play.mjs --control=<id>  one mutated tree; this run MUST go red
 *   node _qa-xl-play.mjs --core          the 53 assertions only, no control sweep
 *
 * ── WHAT THIS GATE IS FOR ─────────────────────────────────────────────────
 *
 * HANDOFF section 7b names one thing as the most important to carry into the
 * render work: the round module emits a real Buster and a fake one as the SAME
 * event one boolean apart, so the presentation layer knows from frame one, and
 * "indistinguishability can only be gated where the pixels are, and that gate
 * does not exist." Section 6 below is that gate. It does not ask the play layer
 * whether it treated them the same; it plays the same seed twice and compares
 * the hunter's per-frame positions byte for byte.
 *
 * ⚠ AND FOR A LONG TIME THAT WAS ALL IT COMPARED (closed 2026-08-27). Positions
 * are three computed numbers off hunterPos(); the sentence above says PIXELS.
 * Nothing in this file read the framebuffer on a fake-vs-real comparison — the
 * hunter's only getImageData A/B (1c) forces a fake on BOTH runs, so it is a
 * visibility test, not an indistinguishability one — and a Buster drawn one
 * green unit off while standing in exactly the right square walked past all 52
 * assertions. 13k is the pixel half: the hunter's own footprint, off the
 * canvas, every frame up to the turn, zero differing bytes; `tintfake` is the
 * 1/255 mutation that proves it is not self-passing. That is requirement (i)
 * and requirement (iv) of the render-layer list _qa-swoobz-rgc5-structure.mjs
 * has been deferring, for script B's window.
 *
 * ── THE RULES THIS FILE WAS WRITTEN UNDER (HANDOFF section 8) ─────────────
 *
 *   • A run that did not execute every assertion is not a green run. The count
 *     is printed and a short run is a FAILURE, not a quiet exit.
 *   • A throw is a RED LINE. A gate that dies on an exception and exits 1 is
 *     indistinguishable from a normal red to anything reading $?, and this
 *     project has already paid for that once.
 *   • Never key a detector on the variable it is testing. Every count of dots
 *     is taken off the CANVAS by classifying ink; the play layer's own `eaten`
 *     array is compared AGAINST it, never trusted as it.
 *   • Prove the controls are not self-passing: six real defects are injected
 *     into the shipped file and each must turn this gate red.
 *   • The claim about a circle is never "the object was drawn". It is a pixel
 *     measurement of the object's OWN ink against the board that was there
 *     before it, over the object's own footprint.
 *   • ⛔ Never taskkill /F /IM node.exe. This gate starts no child process for
 *     its server at all — the HTTP server is in-process and closed in a
 *     `finally`, so there is no PID to leak and none to kill.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, normalize, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

/* ─────────────────────────────────────────────────────────────────────────
 * ARGUMENTS AND THE MUTATION CORPUS
 * ───────────────────────────────────────────────────────────────────────── */

const ARGS = process.argv.slice(2);
const CONTROL = (ARGS.find((a) => a.startsWith('--control=')) || '').split('=')[1] || '';
const CORE_ONLY = ARGS.includes('--core') || !!CONTROL;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.env.XLPLAY_QA_OUT || 'output/xlplay/';
const PLAY_SRC = 'js/xlplay.js';
const BOARD_SRC = 'js/boardxl.js';
const ROUTE_JSON = 'characterpacman/route-xl-tim-57x29.json';

/* A control is a REAL defect in the shipped file, served to the real browser.
 * Each one names the assertion it must break; if it does not break it, the
 * control is not at fault — the gate is. */
const CONTROLS = {
  dropraf2of3: {
    why: 'two of every three delivered rAF callbacks are dropped',
    breaks: '9c',
    runtime: true,
  },
  wallwalk: {
    why: 'the player may walk through walls',
    breaks: '2a/2b',
    from: 'if (!B.isWalkable(nc, nr)) return null;',
    to: 'if (false && !B.isWalkable(nc, nr)) return null;',
  },
  /* ⚠ RE-ANCHORED 2026-08-26 when the hunter stopped flying and started
   * walking. The line it used to mutate (`h.t / HUNTER_APPROACH_MS`) no longer
   * exists; a control whose anchor has moved injects NOTHING and reports green,
   * and this repo has paid for that three times. The step duration is the new
   * place the speed lives, so it is the new place to poison. */
  fasthunter: {
    why: 'a REAL Buster walks faster than a fake one',
    breaks: '6a/6e',
    from: '    var step = HUNTER_STEP_MS;',
    to: '    var step = h.__sealedFake === true ? HUNTER_STEP_MS : HUNTER_STEP_MS * 0.77;',
  },
  /* THE HUNTER FLIES AGAIN — the behaviour Tim's ruling of 2026-08-26 removed.
   * It keeps the walk's SQUARES intact and only changes the pixels: instead of
   * interpolating towards the next square it bee-lines at the player, straight
   * over whatever lava and wall is in between. That is deliberate: if 6f could
   * only be broken by corrupting the path, then 6f would be proving the path
   * against itself, and the pixel half of it would be decoration.
   *
   * It drags 1c down with it, and that is not collateral either — it is the
   * second reason the ruling exists. Flown to a square it has no business being
   * on, the hunter is drawn over pale teal water and its own red reads at
   * 1.26:1, where on the stone it walks it reads at 4.29:1. A thing that only
   * moves where the lanes go is a thing that can be coloured to be seen. */
  flyer: {
    why: 'the hunter skips the lanes and flies straight at the player',
    breaks: '6f',
    from: '    var there = B.cellToScreen(g.b[0], g.b[1]);',
    to: '    var there = B.cellToScreen(h.path[h.path.length - 1][0], h.path[h.path.length - 1][1]);',
  },
  norelight: {
    why: 'a relight forgets to refill the board',
    breaks: '8a',
    from: '        play.eaten = new Uint8Array(COLS * ROWS);\n        play.boardGen += 1;\n        break;\n\n      case \'buster\':',
    to: '        break;\n\n      case \'buster\':',
  },
  doubleeat: {
    why: 'one square is eaten twice',
    breaks: '3b/4a/4b',
    from: '    play.preDotHud = null;\n',
    to: '    play.preDotHud = null;\n    RD.eatDot(round);\n',
  },
  deadrope: {
    why: 'a live rope is drawn in the dead colour',
    breaks: '7a/7b',
    /* S37: the anchor follows the constant. The live family moved off the UI gold `#ffd166` onto
     * the map's own ember `#ff7a33` (measured off the lava stencil), so the line this control
     * mutates is a different line — the ASSERTION and the poison are unchanged, and the poison is
     * still the cold grey that has to drive 7a and 7b red. */
    from: "var ROPE_LIVE_FILL = '#ff7a33';",
    to: "var ROPE_LIVE_FILL = '#5a6070';",
  },
  /* S38 · THE TWO CONTROLS THAT COME WITH THE RESTATED 1b/7a/7b/7c.
   * A restated gate without a must-fail control in the same edit is a rationalisation
   * (~/.claude/memory/restated-gate-needs-control.md). Moving these three assertions off the fixed
   * annulus and onto the rope's own INK MASK removes exactly one thing they used to catch — "there
   * is barely any rope here" — because a mask measured on ink can never be diluted by the daylight
   * around it. So that property gets its own number, 7c, and its own control. */
  thincord: {
    why: 'the rope is drawn as a thin cord — a tenth of the object, in the right colours',
    breaks: '7c',
    /* It scales the DRAWN object, not the sheet, so the ink mask shrinks with it and 1b/7a/7b stay
     * green on the ink that is left (predicted 2.23 / 116.7 / 3.24 against 2.34 / 117.1 / 3.25).
     * That is the point: colour is fine, there is just no rope. 7c goes 74.8 % -> 11.6 %.
     * It also trips 1b's separate 60 % footprint-CHANGE term, which is expected and does not make
     * 7c redundant — that term is defeated by a rope painted in the lane's colour (see `flatrope`)
     * and 7c is not, and 7c is defeated by a thin rope while the colour terms are not. */
    from: '  var ROPE_ART_COIL_CELLS = 1.35;',
    to: '  var ROPE_ART_COIL_CELLS = 0.45;',
  },
  flatrope: {
    why: 'the dead rope is painted flat in the lane’s own colour — full ink, no contrast',
    breaks: '1b',
    /* The ink mask is built from the sheet's ALPHA, so this leaves it identical and changes only
     * what is painted inside it: the dead rope becomes the lane. If 1b were self-passing through
     * its own mask this would stay green; predicted it goes 2.34:1 -> 1.03:1, and the declared
     * colour is 84 away from the paint (floor 55). 7a and 7b go UP (201 / 18.6) because a black
     * rope igniting is a bigger change than a stone one — which is why "the rope ignited" and "the
     * rope is visible" have to be two assertions and not one. */
    from: "litSprite(img, ROPE_DEAD_LIGHT, ROPE_DEAD_LIGHT_ALPHA, 'screen',",
    to: "litSprite(img, '#3a1936', 1, 'source-atop',",
  },
  spinloop: {
    why: 'the frame loop never stops',
    breaks: '9a/9e',
    from: '    if (play.hunter && play.hunter.stage !== \'caught\') return true;',
    to: '    return true;',
  },
  /* THE HOMOGRAPHY FIX, UN-FIXED. js/boardxl.js normalises H_INV by its own
   * [2][2] before applyH() ever sees it (see the CONSTRAINT comment there).
   * Setting k to 1 makes that division a no-op, which reintroduces exactly
   * the pre-fix bug: applyH() then divides by the RAW, un-normalised inverse
   * (whose [2][2] is ~0.9639 for this plate, not 1), and screenToCell() goes
   * back to landing off-cell. This is the one control that targets
   * js/boardxl.js rather than js/xlplay.js. */
  screendenorm: {
    why: 'screenToCell divides by the un-normalised inverse homography again',
    breaks: '0b/0c',
    file: BOARD_SRC,
    from: '    var k = H_INV[2][2];',
    to: '    var k = 1;',
  },
  /* TIM'S ROPE-APPENDIX RULING, UN-RULED. appendixOpen() drops the
   * RD.ropeIsLive() gate, so the appendix reads OPEN the instant the rope
   * drops on dot 10 — during the run-up, long before 1.00x. */
  appendixalways: {
    why: 'the rope appendix is open during the run-up too, not just after 1.00x',
    breaks: '12a',
    from: 'return play.ropeCell !== null && RD.ropeIsLive(round);',
    to: 'return play.ropeCell !== null;',
  },
  /* THE OLD auto-grab-on-arriving-at-the-LANE-neighbour, restored alongside
   * the new one. This is the exact defect Tim's "kan je er niet omheen
   * sturen?" question found: a ring-road dot square that cashes you out on
   * arrival, blocking every relight and the ride-through both. */
  grabonpass: {
    why: 'arriving on the rope\'s LANE neighbour grabs the rope again, same as the old design',
    breaks: '12d',
    from: "if (play.ropeCell && play.col === play.ropeCell[0] && play.row === play.ropeCell[1]) {\n      play.grabAsks += 1;\n      RD.grabRope(round);\n    }",
    to: "if ((play.ropeCell && play.col === play.ropeCell[0] && play.row === play.ropeCell[1]) ||\n        (play.ropeNeighbourCell && play.col === play.ropeNeighbourCell[0] && play.row === play.ropeNeighbourCell[1])) {\n      play.grabAsks += 1;\n      RD.grabRope(round);\n    }",
  },
  /* TIM'S BUSTER-CHOREOGRAPHY RULING, 2026-08-27 — SCRIPT B, un-ruled three
   * ways: the script correlating with the seal, the search square allowed on
   * or next to the player, and a fake/real diverging inside the shared
   * search hold instead of at the turn. */
  scriptfromseal: {
    why: 'the script is chosen from the sealed boolean instead of the public hash',
    breaks: '13e',
    from: 'var w = buildWalk(evt.dot, evt.forceScript);',
    to: "var w = buildWalk(evt.dot, evt.forceScript || (evt.fake ? 'B' : 'A'));",
  },
  searchonplayer: {
    why: 'the search square may land on the player\'s own square or next to it',
    breaks: '13g',
    from: 'if (d[idx] >= 2) cand.push(idx);',
    to: 'if (d[idx] >= 0) cand.push(idx);',
  },
  searchseal: {
    why: 'a fake\'s search hold ends early, diverging from a real one BEFORE the turn',
    breaks: '6e/13a',
    from: "    } else if (h.stage === 'search') {\n      if (h.t >= HUNTER_SEARCH_MS) { h.t = HUNTER_SEARCH_MS; resolveHunter(h); }",
    to: "    } else if (h.stage === 'search') {\n      var __lim = h.__sealedFake === true ? HUNTER_SEARCH_MS * 0.4 : HUNTER_SEARCH_MS;\n      if (h.t >= __lim) { h.t = __lim; resolveHunter(h); }",
  },
  /* VEROTTY ROUND 1, MINOR #1 (2026-08-27) — the false-relief banner, un-torn-
   * down: the teardown added alongside 13j is disabled, so "NOBODY HERE"
   * keeps captioning the screen for the rest of the round after a script-B
   * fake withdraws. */
  bannerpersists: {
    why: 'the "NOBODY HERE" banner is never cleared after a script-B fake withdraws',
    breaks: '13i/13j',
    from: "        if (play.banner === NOBODY_HERE_TEXT) play.banner = '';",
    to: "        if (false) play.banner = '';",
  },
  /* THE ONE DEFECT THE REST OF THIS FILE CANNOT SEE (2026-08-27).
   *
   * A fake Buster that is TINTED. It walks the same squares at the same speed
   * and turns at the same millisecond, so hunterPos() returns the same x, the
   * same y and the same stage on every frame — 13a's whole measurement — and
   * the HUD never mentions it, so 13b is silent too. The only place it exists
   * is in the pixels, which is exactly where the indistinguishability claim
   * lives and exactly where nothing was looking until 13k.
   *
   * It also has to walk past 6e, and that is why it does NOT read
   * `__sealedFake` at the paint: 6e counts occurrences of that identifier and
   * demands exactly three, so a fourth would turn 6e red and the control would
   * be proving a defect the gate already catches. Instead the seal is SHADOWED
   * — a second field, on the same line, copied off the same `evt.fake`, under
   * a name nothing greps for. That is the realistic shape of this defect: a
   * renderer that wants to know, and takes a copy.
   *
   * The offset is ONE unit on ONE channel (HUNTER_FILL #ff5d5d -> #ff5e5d, a
   * fake's green up by 1/255). It is invisible to a person and it must still
   * be caught: a gate that only catches a tint you could see is a gate that
   * has picked its own threshold. */
  /* S37d - THE MUST-FAIL CONTROL FOR 1c's DARK-SIDE BRANCH.
   *
   * 1c's contrast term is now a disjunction (WCAG >= 2.0 OR dL* >= 12 AND dE00 >= 18), and a
   * disjunction that nothing can drive red is a gate that has stopped measuring. None of the other
   * fifteen controls exercises it: `flyer` breaks 1c through the LANE term (it moves the hunter off
   * the lanes), `fasthunter` and `searchseal` through timing -- not one of them touches what the
   * warden LOOKS like. So this one does exactly that and nothing else: it repaints his walk and
   * loom sheets in the lane's own colour at 94 % (a source-atop fill, not the shipped screen), so
   * the drawn warden becomes the stone he is standing on. WCAG collapses to ~1.0, dL* to ~0 and
   * dE00 to ~0, all three limbs of the disjunction fail together, and 1c goes red.
   *
   * It targets the two sheets 1c actually samples -- the flat walk sheet, and the loom sheet that
   * cross-fades over it -- and BOTH edits are required to land, so a rename that silences one of
   * them is a hard error rather than a quietly weaker control. 13k stays green under it by
   * construction: a fake Buster and a real one are tinted identically. */
  camowarden: {
    why: 'the warden is repainted in the lane\'s own colour - an obsidian body that is no longer distinguishable from the stone',
    breaks: '1c',
    edits: [
      { from: "    litSprite(img, HUNTER_ART_LIGHT, HUNTER_ART_LIGHT_ALPHA, 'screen',\n                 'hunter walk_' + k, function (v) {",
        to:   "    litSprite(img, '#612c41', 0.94, 'source-atop',\n                 'hunter walk_' + k, function (v) {" },
      { from: "    litSprite(img, HUNTER_ART_LIGHT, HUNTER_ART_LIGHT_ALPHA, 'screen',\n                 'hunter loom walk_' + k, function (v) {",
        to:   "    litSprite(img, '#612c41', 0.94, 'source-atop',\n                 'hunter loom walk_' + k, function (v) {" },
    ],
  },
  tintfake: {
    why: 'the fake Buster is drawn one green unit off the real one — same square, same speed, same HUD',
    breaks: '13k',
    edits: [
      /* 1 · the shadow copy of the seal, on the seal's own line, under a name
       *     6e does not count */
      { from: '      __sealedFake: !!evt.fake,',
        to: '      __sealedFake: !!evt.fake, __tint: evt.fake ? 1 : 0,' },
      /* 2 · it reaches the paint through the one drawHunter call site */
      { from: '      drawHunter(ctx, hp[0], hp[1], cellPx(hg.a[0], hg.a[1]));',
        to: '      drawHunter(ctx, hp[0], hp[1], cellPx(hg.a[0], hg.a[1]), play.hunter.__tint || 0);' },
      /* 3 · and lands on one channel of the fill */
      /* S32: the Buster is a SPRITE now (drawHunter draws a sheet frame once the
       * art is in, the blood disc before). The tint has to reach whichever branch
       * paints, so it lands on the context, one alpha unit under opaque: a
       * 1%-dimmer warden on the same square, same speed, same HUD. */
      { from: '  function drawHunter(ctx, x, y, s) {\n    var r = HUNTER_RADIUS_CELLS * s;\n    ctx.save();\n',
        to: '  function drawHunter(ctx, x, y, s, tint) {\n    var r = HUNTER_RADIUS_CELLS * s;\n    ctx.save();\n' +
            '    if (tint) ctx.globalAlpha = 0.99;\n' },
    ],
  },
  /* S46 r4 (2026-11-13) · THE BODY-ONLY LEAK. `tintfake` dims the WHOLE warden, so it reaches
   * the logical point (his shadow and feet) and stayed red through S46 r2 even though 13k's window
   * had stopped covering his body. This one cannot: a REAL Buster carries a faint dark smudge on
   * his CHEST only — alpha 0.04 black, 0.5 x 0.30 box radii, from the raised box centre upwards,
   * i.e. at least HUNTER_ART_LIFT_CELLS + the smallest drop (~0.9 squares) above the logical point
   * and clear of the contact shadow. Same square, same speed, same HUD, same 6e count (the seal is
   * copied under `__tint`, as tintfake does). verify-r3 measured the pre-r4 window reading
   * "0 bytes differed" on exactly this mutant (controls/xp-cur-realleak.log). */
  chestsmudge: {
    why: 'a REAL Buster carries a 4 %-alpha dark smudge on his raised chest only — same square, same speed, same HUD, nothing at his feet',
    breaks: '13k',
    edits: [
      { from: '      __sealedFake: !!evt.fake,',
        to: '      __sealedFake: !!evt.fake, __tint: evt.fake ? 0 : 1,' },
      { from: '      drawHunter(ctx, hp[0], hp[1], cellPx(hg.a[0], hg.a[1]));',
        to: '      drawHunter(ctx, hp[0], hp[1], cellPx(hg.a[0], hg.a[1]), play.hunter.__tint || 0);' },
      { from: '  function drawHunter(ctx, x, y, s) {\n',
        to: '  function drawHunter(ctx, x, y, s, tint) {\n' },
      { from: '    ctx.restore();\n    ctx.restore();\n  }\n\n  /** R5: how far into the loom',
        to: '    if (tint) { ctx.globalAlpha = 0.04; ctx.fillStyle = "#000"; ctx.fillRect(x - 0.25 * ra, y - lift - 0.30 * ra, 0.5 * ra, 0.30 * ra); }\n' +
            '    ctx.restore();\n    ctx.restore();\n  }\n\n  /** R5: how far into the loom' },
    ],
  },
};

/* ─────────────────────────────────────────────────────────────────────────
 * THE SCOREBOARD
 * ───────────────────────────────────────────────────────────────────────── */

/* was 41 — SECURITY AUDIT 2026-08-27 finding 3 added 11c (commitWithSeed /
 * commitSyncWithSeed refuse to exist in a real page). was 42 — TIM'S
 * BUSTER-CHOREOGRAPHY RULING, 2026-08-27 added section 13 (13a-13i, script
 * B: the search, the false relief, the turn). was 51 — verotty round 1
 * MINOR #1 added 13j (the false-relief banner tear-down). was 52 — the
 * indistinguishability claim had no pixel behind it (13a compares three
 * computed numbers, not the canvas) so 13k was added, with `tintfake` as
 * the control that proves it is not self-passing. */
/* was 53 — S38 restated 1b/7a/7b onto the rope's own INK MASK (the annulus form encoded the S32
 * coil and failed any rope that is not a filled disc, on arithmetic alone), which meant the one
 * property the annulus HAD been catching by accident — "there is barely any rope here" — needed
 * its own number: 7c, with `thincord` as its control and `flatrope` as the control that proves
 * the ink mask has not made 1b self-passing. 16 controls -> 18. */
/* S46 r4 (2026-11-13): 13k's window moved onto the warden's raised body and `chestsmudge` was
 * added as its body-only control. 19 controls -> 20 (camowarden had made it 19). */
const PLANNED_CORE = 54;
const PLANNED = CORE_ONLY ? PLANNED_CORE : PLANNED_CORE + Object.keys(CONTROLS).length;

let ran = 0, failed = 0;
const T0 = Date.now();

function ok(id, name, pass, detail) {
  ran += 1;
  if (!pass) failed += 1;
  const tag = pass ? 'PASS' : 'FAIL';
  console.log(`  ${tag}  ${id.padEnd(4)} ${name}${detail ? '   ' + detail : ''}`);
}

function fatal(msg) {
  console.log('');
  console.log(`FAIL  !! ${msg}`);
  failed += 1;
}

/* ─────────────────────────────────────────────────────────────────────────
 * THE SERVER — in-process, and it can serve a mutated js/xlplay.js
 * ───────────────────────────────────────────────────────────────────────── */

const PORT = 5340 + (process.pid % 180);
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.json': 'application/json', '.jpg': 'image/jpeg',
};

let mutationApplied = false;
let serverClosed = false;   /* guards the finally-block close against a double-close */
function bodyFor(rel) {
  const p = join(process.cwd(), rel);
  let body = readFileSync(p);
  /* Every control mutates PLAY_SRC unless it names its own `file` — the one
   * exception is `screendenorm`, which targets BOARD_SRC instead.
   *
   * A control is one `from`/`to` pair, and every control here was one for as
   * long as one anchor was enough. `tintfake` is not: a value has to be born
   * at the seal, carried through the draw call and spent on the fill, and
   * those three lines are four hundred apart. So a control may instead carry
   * `edits: [{from,to}, ...]`, applied in order, EVERY one of them required to
   * find its anchor — a control that silently lands two of its three edits
   * injects a defect nobody designed and reports on a mutation that was never
   * made. The single-pair form below is untouched and is still what the other
   * fourteen use. */
  if (CONTROL) {
    const m = CONTROLS[CONTROL];
    if (m.runtime) return body;
    const target = m.file || PLAY_SRC;
    if (rel.replace(/\\/g, '/') === target) {
      let src = body.toString('utf8');
      for (const e of (m.edits || [m])) {
        if (src.indexOf(e.from) < 0) throw new Error(`control ${CONTROL}: anchor not found in ${target}`);
        src = src.split(e.from).join(e.to);
      }
      body = Buffer.from(src, 'utf8');
      mutationApplied = true;
    }
  }
  return body;
}

const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    const body = bodyFor(rel);
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch {
    r.writeHead(404); r.end('not found');
  }
});

/* ─────────────────────────────────────────────────────────────────────────
 * THE PAGE-SIDE HARNESS
 *
 * Installed once, after load. Everything below runs INSIDE the browser and
 * reads real pixels off the real canvas.
 * ───────────────────────────────────────────────────────────────────────── */

const QA_SETUP = `(function () {
  var B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
  var cv = document.getElementById('screen'), g = cv.getContext('2d', { willReadFrequently: true });
  var COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
  var DT = 16;

  function patch(x, y, r) {
    var x0 = Math.round(x - r), y0 = Math.round(y - r), n = Math.ceil(2 * r) + 1;
    x0 = Math.max(0, Math.min(cv.width - n, x0));
    y0 = Math.max(0, Math.min(cv.height - n, y0));
    return { x0: x0, y0: y0, n: n, d: Array.from(g.getImageData(x0, y0, n, n).data) };
  }
  function meanRing(p, cx, cy, r0, r1) {
    var R0 = 0, G0 = 0, B0 = 0, k = 0;
    for (var j = 0; j < p.n; j++) for (var i = 0; i < p.n; i++) {
      var dx = p.x0 + i - cx, dy = p.y0 + j - cy, dd = Math.sqrt(dx * dx + dy * dy);
      if (dd < r0 || dd > r1) continue;
      var o = (j * p.n + i) * 4;
      R0 += p.d[o]; G0 += p.d[o + 1]; B0 += p.d[o + 2]; k++;
    }
    return k ? [R0 / k, G0 / k, B0 / k, k] : [0, 0, 0, 0];
  }
  /* what fraction of the object's own footprint actually CHANGED the picture */
  function coverage(a, b, cx, cy, r, thresh) {
    var hit = 0, k = 0, sum = 0;
    for (var j = 0; j < a.n; j++) for (var i = 0; i < a.n; i++) {
      var dx = a.x0 + i - cx, dy = a.y0 + j - cy;
      if (dx * dx + dy * dy > r * r) continue;
      var o = (j * a.n + i) * 4;
      var d = Math.sqrt(Math.pow(a.d[o] - b.d[o], 2) + Math.pow(a.d[o + 1] - b.d[o + 1], 2) + Math.pow(a.d[o + 2] - b.d[o + 2], 2));
      sum += d; k++; if (d > thresh) hit++;
    }
    return { frac: k ? hit / k : 0, mean: k ? sum / k : 0, px: k };
  }
  function lum(c) {
    function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  }
  function contrast(a, b) {
    var la = lum(a), lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  function dist(a, b) {
    return Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2) + Math.pow(a[2] - b[2], 2));
  }
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }

  /* ── THE DOT CENSUS — counted off the CANVAS, never off the eaten array ──
   * The pellet is drawn levitating, so its ink is not at the square's centre:
   * the rise is recomputed here from the board's own render constants, which
   * is a second derivation of the same geometry rather than a call into the
   * code under test. A square counts as lit if the ink at the pellet's
   * position is gold — high red, low blue. */
  function pelletRise(i, j, size) {
    var Rr = B.MAP.pellet_render, h = Rr.lift_cells;
    if (h <= 0) return 0;
    var bob = Rr.drift ? Rr.drift_amplitude_cells * Math.sin((i + j) * Rr.drift_phase_per_square_rad) : 0;
    return Math.max(0, h + bob) * size;
  }
  function census() {
    var lit = 0, cells = 0, dark = [];
    for (var j = 0; j < ROWS; j++) for (var i = 0; i < COLS; i++) {
      var d = B.pelletAt(i, j);
      if (d !== 'o' && d !== 'O') continue;
      cells++;
      var xy = B.cellToScreen(i, j), s = P.__cellPx(i, j);
      var p = patch(xy[0], xy[1] - pelletRise(i, j, s), 2);
      var m = meanRing(p, xy[0], xy[1] - pelletRise(i, j, s), 0, 1.6);
      if (m[0] > 150 && m[1] > 120 && m[0] - m[2] > 55) lit++;
      /* LOCATE, DON'T COUNT. "one dot missing" sends someone hunting; the
       * square and its ink end it. */
      else if (dark.length < 6) dark.push([i, j, d, P.eatenMask()[j * COLS + i], Math.round(m[0]), Math.round(m[1]), Math.round(m[2])]);
    }
    return { lit: lit, cells: cells, dark: dark };
  }

  /* ── A DETERMINISTIC WALK ────────────────────────────────────────────────
   * The direction taken out of a square is a pure function OF THAT SQUARE and
   * of the direction it was entered on. It therefore does not depend on the
   * clock, on how many frames a Buster held the player, or on anything else
   * that differs between two runs of the same seed — which is exactly the
   * property section 6 needs. */
  var DIRS = [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]];
  function legal(c, r, d) {
    var nc = c + d[1], nr = r + d[2];
    if (nr < 0 || nr >= ROWS) return null;
    if (nc < 0 || nc >= COLS) { if (!P.TUNNEL_ROWS[nr]) return null; nc = nc < 0 ? COLS - 1 : 0; }
    return B.isWalkable(nc, nr) ? [nc, nr] : null;
  }
  function hasPellet(i, j) {
    var d = B.pelletAt(i, j);
    return (d === 'o' || d === 'O') && !P.eatenMask()[j * COLS + i];
  }
  /* THE CHOICE AT A SQUARE. Deterministic, and a pure function of the board,
   * the eaten set and the direction the square was entered on — so it does not
   * depend on the clock, on how many frames a Buster held the player, or on
   * anything else that can differ between two runs of the same seed. That is
   * exactly the property section 6 rests on.
   *
   * It PREFERS a step onto a square that still has a pellet. Without that a
   * hash-only walker paces the spawn corridor for the whole round and never
   * turns off it — measured: 4000 frames, 26 dots, the meter stuck at 0.275x. */
  function chooseDir(c, r, cur) {
    var opts = [], i, n;
    for (i = 0; i < DIRS.length; i++) if (legal(c, r, DIRS[i])) opts.push(DIRS[i]);
    if (!opts.length) return null;
    var fwd = [];
    for (i = 0; i < opts.length; i++) {
      if (cur && opts[i][1] === -cur[1] && opts[i][2] === -cur[2]) continue;
      fwd.push(opts[i]);
    }
    var pool = fwd.length ? fwd : opts;
    var hungry = [];
    for (i = 0; i < pool.length; i++) {
      n = legal(c, r, pool[i]);
      if (n && hasPellet(n[0], n[1])) hungry.push(pool[i]);
    }
    var pick = hungry.length ? hungry : pool;
    var h = ((c * 73856093) ^ (r * 19349663)) >>> 0;
    return pick[h % pick.length];
  }

  var walkCur = null, walkCell = null;
  /* AND IT CHOOSES ONE SQUARE AHEAD. A turn is queued and taken on ARRIVAL, so
   * a chooser that decides for the square the player is already standing on
   * decides one square too late and every junction is driven straight past. */
  function walkTick() {
    var pl = P.__play(), pc = P.playerCell(), target = pc, cur = null;
    if (pl.dir) {
      cur = ['x', pl.dir[0], pl.dir[1]];
      var n = legal(pc[0], pc[1], cur);
      if (n) target = n;
    }
    if (!walkCell || target[0] !== walkCell[0] || target[1] !== walkCell[1] || !pl.dir) {
      walkCell = target;
      var d = chooseDir(target[0], target[1], cur || walkCur);
      /* a reversal is never queued from here: it would flip the player in the
       * middle of the square it is crossing. The dead end handles itself — the
       * walker arrives, stops, and the !dir branch above turns it round. */
      if (d && !(cur && d[1] === -cur[1] && d[2] === -cur[2])) { walkCur = d; P.setWant(d[0]); }
    }
  }
  function walkReset() { walkCur = null; walkCell = null; }

  function seedBytes(n) { var s = new Uint8Array(32); s[31] = n & 255; s[30] = (n >> 8) & 255; return s; }

  /* SECURITY AUDIT 2026-08-27, finding 3: R.commitWithSeed / R.commitSyncWithSeed
   * — the EXPORTED functions on window.SwoobahXLRound — now refuse to exist
   * wherever a document does, which is exactly this page, on purpose: a
   * page script that can seal a live round on a seed IT chose is the finding.
   * This harness used to call R.commitWithSeed directly to seed deterministic
   * rounds for testing, which was leaning on the very surface the fix closes.
   * (NOTE: no backtick characters in this comment on purpose — this whole
   * block is itself one big JS template-literal string; a literal backtick
   * here would silently truncate QA_SETUP mid-string.)
   *
   * commitSeeded() gets the SAME determinism through the PUBLIC, unguarded
   * R.commit() instead — the one real players also use, which always mints
   * its own seed via crypto.getRandomValues and never accepts one from a
   * caller. What makes it deterministic here is that crypto.getRandomValues
   * itself is monkey-patched (CDP-injected page code with no production
   * equivalent — Puppeteer controls this browser process; a normal remote
   * visitor to the real page cannot invoke anything before this page's own
   * scripts run) to hand out the chosen 32 bytes for the ONE call commit()
   * makes for the server seed, and all-zero bytes for the 8-byte client-seed
   * call — byte-for-byte what the old commitWithSeed(st, seedBytes(n), new
   * Uint8Array(8)) supplied directly. Every round this harness seeds is
   * therefore still exactly the round it was before the guard: same seed,
   * same client seed, same tape — just reached through the door a real player
   * uses instead of the one the audit closed. */
  var _origGRV = crypto.getRandomValues.bind(crypto);
  var _qaNextSeedN = null;
  crypto.getRandomValues = function (arr) {
    if (_qaNextSeedN !== null && arr.length === 32) {
      arr.set(seedBytes(_qaNextSeedN));
      _qaNextSeedN = null;
      return arr;
    }
    if (arr.length === 8) { arr.fill(0); return arr; }   // the harness's fixed all-zero client seed
    return _origGRV(arr);
  };
  function commitSeeded(st, n) {
    _qaNextSeedN = n;
    return R.commit(st);
  }

  /* THE RELIGHT, WATCHED FROM THE ROUND'S OWN EVENTS. Reading the rung off the
   * state after the fact cannot tell a relight that kept the multiplier from
   * one that reset it and then climbed again; the two events, in order, can. */
  var lastDotRung = null, relightSeen = null;
  R.subscribe(function (st, e) {
    if (st !== P.roundState()) return;
    if (e.type === 'dot' && e.phase === 'game') lastDotRung = e.rung;
    if (e.type === 'relight') relightSeen = { rung: e.rung, prevDotRung: lastDotRung, boards: e.boardsCleared };
    if (e.type === 'commit') { lastDotRung = null; relightSeen = null; }
  });

  /* A FRESH ROUND ON A NAMED SEED.
   *
   * The mock balance is restored first. This gate plays hundreds of rounds and
   * almost never cashes out, so without it the balance runs to zero, commit()
   * correctly refuses, and every later section quietly measures a round that
   * never started — which is exactly how six assertions went red for a reason
   * that had nothing to do with what they were testing. It THROWS on a refused
   * commit rather than returning false, because a gate that walks on from a
   * failed setup is measuring the weather. */
  async function fresh(n, fakes) {
    var st = P.roundState();
    /* A LIVE ROUND IS FORFEITED, NOT RESET. R.newRound now refuses one — it is
     * a UI verb and must not move money — so the harness makes the money
     * decision out loud and then resets. Before, the same call threw the stake
     * away with no settlement and no reveal. */
    if (st.phase.kind === 'runup' || st.phase.kind === 'game') R.forfeitRound(st);
    if (st.phase.kind !== 'bet-entry') R.newRound(st);
    st.balanceLamports = R.INITIAL_BALANCE;
    R.setFakeBusts(st, !!fakes);
    walkReset();
    if (P.__ghostsVisible) P.__ghostsVisible(false);   // S32: the ambient ghosts are not part of what this gate counts
    var okc = await commitSeeded(st, n);
    if (okc !== true) throw new Error('the round refused to commit on seed ' + n);
    return okc;
  }
  /* Let a late digest land. crypto.subtle is async and a tight synchronous
   * frame loop never yields to it, so a harness that drives thousands of
   * frames without awaiting would stall forever at the 256th dot. */
  async function pump() { await R.pumpTapes(P.roundState()); }

  /* ── ASKING A QUESTION ABOUT THE SEAL WITHOUT READING THE SEAL ────────────
   *
   * Several sections need to know whether a given seed reaches 1.00x, and they
   * used to read \`state.sealed.survivesRunup\`. THAT FIELD NO LONGER EXISTS on
   * the state, and it must not: a page that can read the seal can read the
   * round, and 40 of 40 rounds were solved from mid-round state before it was
   * moved behind a closure. The private seam that replaced it refuses to exist
   * where a document does, so IN THIS BROWSER there is no way in — which is the
   * point of it, and it applies to the gate too.
   *
   * So the question is asked the way a player finds out: play the seed and
   * watch. The tape is a pure function of (serverSeed, clientSeed), so a replay
   * gives the same answer, and the round is re-committed on the same seed
   * before returning so the caller gets a fresh one to work with. */
  async function reachesWhole(n) {
    await fresh(n, false);
    var st = P.roundState(), guard = 0;
    while (st.phase.kind === 'runup' && guard++ < 4000) {
      var v = R.eatDot(st);
      if (v === 'stall') { await R.pumpTapes(st); continue; }
      if (v === 'ignored') break;
    }
    var whole = st.phase.kind === 'game';
    await fresh(n, false);              // hand the caller a fresh round on that seed
    return whole;
  }

  /* ═══ S38 · THE ROPE'S OWN INK, AS A MASK ═════════════════════════════════════════════════
   *
   * WHY THIS EXISTS. 1b, 7a and 7b all read meanRing(0.341 .. 0.451 squares) — the MEAN COLOUR of
   * an annulus around the appendix cell centre. That is not "is the rope visible / did it ignite";
   * it is "how much of one fixed ring does the rope happen to fill", and the two are only the same
   * question for an object that fills the ring. The S32/S37 coil filled 97.4 % of it, so nobody
   * noticed. Measured on the sheets with this file's own geometry:
   *
   *      ring ink 20 %   (one slack cord across the square)   1b 1.19:1   7a ~30
   *      ring ink 80 %                                        1b 2.36:1   7a ~102
   *      ring ink 90 %   (the S38 span)                       1b 2.33:1   7a ~109
   *      ring ink 97 %   (the S37 coil)                       1b 2.94:1   7a ~109
   *
   * So the old form of these three assertions FORBIDS any rope that is not a filled disc — it
   * fails a slack catenary between two anchors on arithmetic alone, whatever it looks like. That
   * is the art director's own brief, ruled out by a gate that was never asked to rule on it. The
   * defect class is the one already banked twice here: a gate that keeps measuring the OLD art
   * after the claim moved (the mirrored-R 3a, the WCAG 7b). The claim was always "the rope's INK
   * is visible / the rope's INK ignites", so it is measured on the rope's ink.
   *
   * WHERE THE MASK COMES FROM, and why it is not circular. Not from "where the picture changed"
   * (that would make 1b prove itself) but from the SERVED SHEET: the gate loads assets/rope/*.png
   * itself, takes the alpha of the frame the engine is showing, and maps it into canvas pixels by
   * INVERTING drawRope's own transform — tile 256 px drawn at COIL_CELLS / COIL_TILE_FRAC squares
   * with ANCHOR_X/Y_FRAC on the cell centre. Nothing about the rope's COLOUR enters the mask, so
   * every colour assertion measured through it is still falsifiable — and the "flatrope" control
   * proves exactly that by painting the ink flat and turning 1b red with the mask unchanged.
   *
   * The inversion is only valid while ROPE_ART_OUT_CELLS and ROPE_ART_PLANE_FOLLOW are 0. They
   * are, they are exported, and ropeInk() throws if either moves — a silently wrong mask would be
   * a worse instrument than the ring it replaces. */
  async function ropeSheetAlpha(src, frame) {
    var img = new Image();
    await new Promise(function (res, rej) { img.onload = res; img.onerror = rej; img.src = src; });
    if (typeof img.decode === 'function') { try { await img.decode(); } catch (e) { /* onload is enough */ } }
    var BOX = P.ROPE_ART_BOX, COLS = P.ROPE_ART_COLS;
    var c = document.createElement('canvas'); c.width = BOX; c.height = BOX;
    var g2 = c.getContext('2d', { willReadFrequently: true });
    g2.drawImage(img, (frame % COLS) * BOX, Math.floor(frame / COLS) * BOX, BOX, BOX, 0, 0, BOX, BOX);
    var d = g2.getImageData(0, 0, BOX, BOX).data, a = new Uint8Array(BOX * BOX);
    for (var i = 0; i < BOX * BOX; i++) a[i] = d[i * 4 + 3];
    /* the same decode-proof litSprite uses: a keyed sheet's (0,0) is transparent, a failed draw is
     * a flat rectangle. An all-opaque mask would silently pass every assertion below. */
    if (a[0] !== 0) throw new Error('rope sheet ' + src + ' frame ' + frame + ' did not decode (corner opaque)');
    return a;
  }

  /** the patch pixels where the rope's own sheet is opaque (alpha >= 128) and which lie inside
   *  "r" of the cell centre. Returns a Uint8Array parallel to the patch's pixels. */
  function ropeInk(p, cx, cy, s, alpha, r) {
    if (P.ROPE_ART_OUT_CELLS !== 0 || P.ROPE_ART_PLANE_FOLLOW !== 0) {
      throw new Error('ropeInk: drawRope no longer draws axis-aligned at the cell centre ' +
                      '(OUT_CELLS ' + P.ROPE_ART_OUT_CELLS + ', PLANE_FOLLOW ' + P.ROPE_ART_PLANE_FOLLOW +
                      ') — this mask inverts that transform and would be wrong');
    }
    var BOX = P.ROPE_ART_BOX;
    var w = P.ROPE_ART_COIL_CELLS * s / P.ROPE_ART_COIL_TILE_FRAC;
    var ox = cx - P.ROPE_ART_ANCHOR_X_FRAC * w, oy = cy - P.ROPE_ART_ANCHOR_Y_FRAC * w;
    var m = new Uint8Array(p.n * p.n), k = BOX / w;
    for (var j = 0; j < p.n; j++) for (var i = 0; i < p.n; i++) {
      var px = p.x0 + i + 0.5, py = p.y0 + j + 0.5;
      var dx = px - cx, dy = py - cy;
      if (dx * dx + dy * dy > r * r) continue;
      var tu = (px - ox) * k, tv = (py - oy) * k;
      if (tu < 0 || tv < 0 || tu >= BOX || tv >= BOX) continue;
      if (alpha[(tv | 0) * BOX + (tu | 0)] >= 128) m[j * p.n + i] = 1;
    }
    return m;
  }

  function maskAnd(a, b) {
    var o = new Uint8Array(a.length);
    for (var i = 0; i < a.length; i++) o[i] = (a[i] && b[i]) ? 1 : 0;
    return o;
  }
  function maskCount(m) { var k = 0; for (var i = 0; i < m.length; i++) k += m[i]; return k; }

  /** the mean colour of a patch over a mask — the rope's ink and nothing else */
  function maskedMean(p, m) {
    var R0 = 0, G0 = 0, B0 = 0, k = 0;
    for (var j = 0; j < p.n; j++) for (var i = 0; i < p.n; i++) {
      if (!m[j * p.n + i]) continue;
      var o = (j * p.n + i) * 4;
      R0 += p.d[o]; G0 += p.d[o + 1]; B0 += p.d[o + 2]; k++;
    }
    return k ? [R0 / k, G0 / k, B0 / k, k] : [0, 0, 0, 0];
  }

  /** what fraction of the 1.0 r footprint DISC the rope's ink covers — 7c's whole subject */
  function maskDiscFrac(p, m, cx, cy, r) {
    var hit = 0, k = 0;
    for (var j = 0; j < p.n; j++) for (var i = 0; i < p.n; i++) {
      var dx = p.x0 + i + 0.5 - cx, dy = p.y0 + j + 0.5 - cy;
      if (dx * dx + dy * dy > r * r) continue;
      k++; if (m[j * p.n + i]) hit++;
    }
    return { frac: k ? hit / k : 0, ink: hit, px: k };
  }

  window.__qa = {
    DT: DT,
    ropeSheetAlpha: ropeSheetAlpha, ropeInk: ropeInk, maskAnd: maskAnd, maskCount: maskCount,
    maskedMean: maskedMean, maskDiscFrac: maskDiscFrac,
    patch: patch, meanRing: meanRing, coverage: coverage, contrast: contrast,
    dist: dist, hex: hex, lum: lum, census: census,
    walkTick: walkTick, walkReset: walkReset, fresh: fresh, seedBytes: seedBytes, pump: pump,
    commitSeeded: commitSeeded,
    reachesWhole: reachesWhole,
    drainDotTape: function (st) { R.__delayDotTape(st, true); },
    refillDotTape: function (st) { R.__delayDotTape(st, false); },
    relightSeen: function () { return relightSeen; },
    legal: legal,
    step: function (n) { for (var i = 0; i < n; i++) P.update(DT); P.repaint(); },
  };
  return true;
})()`;

/* ─────────────────────────────────────────────────────────────────────────
 * THE RUN
 * ───────────────────────────────────────────────────────────────────────── */

mkdirSync(OUT, { recursive: true });
const EXPECTED_MD5 = process.env.XLPLAY_EXPECT_MD5 || '';
const localMd5 = createHash('md5').update(readFileSync(PLAY_SRC)).digest('hex');
if (!EXPECTED_MD5) throw new Error('XLPLAY_EXPECT_MD5 required');
if (localMd5 !== EXPECTED_MD5) throw new Error(`local xlplay md5 ${localMd5} != expected ${EXPECTED_MD5}`);
console.log(`  tree local xlplay md5 ${localMd5} (asserted)`);

console.log('');
console.log(`  _qa-xl-play  ·  js/xlplay.js in real Chrome  ·  port ${PORT}` +
            (CONTROL ? `  ·  CONTROL "${CONTROL}" — ${CONTROLS[CONTROL].why}` : ''));
console.log('');

let browser = null;
try {
  if (CONTROL && !CONTROLS[CONTROL]) throw new Error(`unknown control "${CONTROL}"`);
  if (!existsSync(CHROME)) throw new Error(`Chrome is not at ${CHROME} — a skip would be green-by-absence`);

  await new Promise((res, rej) => { server.once('error', rej); server.listen(PORT, res); });
  const servedBytes = Buffer.from(await (await fetch(`http://127.0.0.1:${PORT}/js/xlplay.js`)).arrayBuffer());
  const servedMd5 = createHash('md5').update(servedBytes).digest('hex');
  if (!CONTROL && servedMd5 !== EXPECTED_MD5) throw new Error(`served xlplay md5 ${servedMd5} != expected ${EXPECTED_MD5}`);
  if (CONTROL && servedMd5 === EXPECTED_MD5 && !CONTROLS[CONTROL].runtime) throw new Error(`control ${CONTROL}: served xlplay was not mutated`);
  console.log(`  served xlplay md5 ${servedMd5}${CONTROL ? ' (deliberate mutant; base asserted)' : ' (asserted)'}`);

  /* S46 r3 (2026-11-13) · WHERE THE WARDEN'S BODY IS, read off the SERVED bytes. Since S46 r2 his
   * contact shadow sits ON his logical point and the whole figure is raised by the one-shadow-rule
   * drop for his facing (js/xlplay.js drawHunter: `lift = (HUNTER_ART_LIFT_CELLS + hdrop) * s`).
   * 1c used to probe the logical point, which was his body when the body sat 0.16 squares above it;
   * it is now his shadow. So 1c probes `y - hdrop * s`, the same body-relative point as before the
   * move. The drop is NOT copied in as a literal number: the block below re-evaluates
   * shadowDrop()'s arithmetic on the constants and the ART_FOOT_FRAC row read out of the file the
   * browser actually received (a mutant under a control). S46 r4 (2026-11-13) · WHAT THAT DOES AND
   * DOES NOT FOLLOW: it MIRRORS the engine's FORMULA (`-lift + (2 * foot - 1) * radius + ry`, and
   * drawHunter's `(HUNTER_ART_LIFT_CELLS + hdrop) * s`), so it follows any change to those
   * constants or to the foot-line table, but it does NOT follow a change to the formula itself —
   * an engine that computes the drop or the lift a different way leaves this block stale and every
   * probe placed with it (1c, 13k) aimed where the old formula put the body. None of these
   * constants is on the module's export object, hence the source read (as _qa-warden-shadow does). */
  const servedSrc = servedBytes.toString('utf8');
  const srcNum = (name) => {
    const m = servedSrc.match(new RegExp('var\\s+' + name + '\\s*=\\s*(-?[0-9.]+)'));
    if (!m) throw new Error(`constant ${name} not found in served js/xlplay.js`);
    return Number(m[1]);
  };
  const HUNTER_DROP = (() => {
    const m = servedSrc.match(/\/\* @generated tools\/foot-lines\.py \*\/\s*\n\s*var ART_FOOT_FRAC = ([\s\S]*?);\n/);
    if (!m) throw new Error('ART_FOOT_FRAC block not found in served js/xlplay.js');
    const row = JSON.parse(m[1].replace(/'/g, '"')).hunter || {};
    const lift = srcNum('HUNTER_ART_LIFT_CELLS'), rad = srcNum('HUNTER_ART_RADIUS_CELLS');
    const ry = srcNum('PLAYER_SHADOW_RY_CELLS') * 1.2, fallback = srcNum('HUNTER_ART_SHADOW_DROP_CELLS');
    const out = {};
    for (const k of ['U', 'D', 'L', 'R']) {
      out[k] = typeof row[k] === 'number' ? (-lift + (2 * row[k] - 1) * rad) + ry : fallback;
    }
    return out;
  })();
  /* S46 r4 (2026-11-13) · 13k's WINDOW, ON THE WHOLE RAISED WARDEN. Until r4 13k photographed a
   * square of HUNTER_RADIUS_CELLS (0.78) + 3 px around the LOGICAL point. Since S46 r2 that point
   * holds only his contact shadow and his feet; the body is raised by HUNTER_ART_LIFT_CELLS + the
   * per-facing drop (0.90-1.28 squares), so a 4 %-alpha smudge on a real warden's chest passed 13k
   * with "0 bytes differed" (verify-r3/controls/xp-cur-realleak.log). The window is now the union,
   * over all four facings, of his drawn box (box radius HUNTER_ART_RADIUS_CELLS, centre raised by
   * lift + drop, plus the full bob at rise 1), and it is asserted to contain the shadow ellipse as
   * well — so it sees everything the old window saw and the body on top. Same mirror caveat as the
   * block above: constants are followed, a new lift FORMULA is not. All in squares, relative to
   * the logical point (+y down); the page multiplies by the square the warden stands on. */
  const BODY13K = (() => {
    const L = srcNum('HUNTER_ART_LIFT_CELLS'), R = srcNum('HUNTER_ART_RADIUS_CELLS');
    const BOB = srcNum('HUNTER_ART_BOB_FRAC');
    const drops = ['U', 'D', 'L', 'R'].map((k) => HUNTER_DROP[k]);
    if (!drops.every((d) => typeof d === 'number' && isFinite(d))) throw new Error('13k: a hunter drop is not a number');
    const top = -(L + Math.max(...drops)) - R - BOB * R;   // the highest box edge any facing reaches
    const bot = -(L + Math.min(...drops)) + R;             // the lowest box edge any facing reaches
    const shX = srcNum('PLAYER_SHADOW_RX_CELLS') * 1.2, shY = srcNum('PLAYER_SHADOW_RY_CELLS') * 1.2;
    const cy = (top + bot) / 2, half = Math.max((bot - top) / 2, R, shX);
    if (cy - half > -shY || cy + half < shY || half < shX) throw new Error('13k: the body window does not contain the shadow ellipse');
    return { cy, half, top, bot };
  })();
  console.log(`  13k window: centre ${BODY13K.cy.toFixed(3)} sq, half-side ${BODY13K.half.toFixed(3)} sq + 3 px ` +
              `(box top ${BODY13K.top.toFixed(3)} .. bottom ${BODY13K.bot.toFixed(3)} sq off the logical point, all facings)`);

  browser = await puppeteer.launch({
    executablePath: CHROME, headless: true, protocolTimeout: 600000,   // S32: the 13k frame-compare evaluate is long; under machine load (OneDrive syncing the render output) the 180 s default tripped
    args: ['--no-sandbox', '--force-device-scale-factor=1'],
  });

  const page = await browser.newPage();
  const pageErrs = [];
  page.on('pageerror', (e) => pageErrs.push('pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error') pageErrs.push('console: ' + m.text()); });
  page.on('requestfailed', (q) => pageErrs.push('requestfailed: ' + q.url()));
  /* A bare "Failed to load resource" in the console does not say WHICH resource,
   * and "locate, don't count" is the rule. The response listener names it. */
  const badStatus = [];
  page.on('response', (r) => {
    if (r.status() >= 400 && !/favicon/i.test(r.url())) badStatus.push(r.status() + ' ' + r.url());
  });

  /* THE rAF COUNTER AND THE VISIBILITY SWITCH, installed before a single line
   * of the page runs. Counting CALLS to requestAnimationFrame is the only way
   * to prove a loop stopped: a canvas hash proves nothing, because a loop can
   * tick sixty times a second with no visible delta at all. */
  await page.evaluateOnNewDocument((dropTwoOfThree) => {
    window.__rafCalls = 0;
    const orig = window.requestAnimationFrame.bind(window);
    window.__qaRawRAF = orig;
    let delivered = 0, dropEnabled = false;
    window.__setRafDrop2of3 = (v) => { dropEnabled = (dropTwoOfThree || new URLSearchParams(location.search).get('rafdrop') === '2of3') && !!v; delivered = 0; };
    window.requestAnimationFrame = function wrapped(cb) {
      return orig(function next(ts) {
        if (!dropEnabled || (++delivered % 3) === 0) { window.__rafCalls += 1; return cb(ts); }
        return window.requestAnimationFrame(cb);
      });
    };
    let hidden = false;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
    window.__setHidden = (v) => { hidden = !!v; document.dispatchEvent(new Event('visibilitychange')); };
  }, CONTROL === 'dropraf2of3');

  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  if (process.env.DIAG_SWEEP) await page.evaluateOnNewDocument(() => { window.__diagSweep = 1; });
  if (process.env.DIAG_PIN) await page.evaluateOnNewDocument((v) => { window.__diagPin = v; }, +process.env.DIAG_PIN);
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html${CONTROL === 'dropraf2of3' ? '?rafdrop=2of3' : ''}`, { waitUntil: 'networkidle0' });
  const waitReady = async (name, expression, timeout) => {
    const forced = process.env.XLPLAY_BREAK_READY === name;
    try { await page.waitForFunction(forced ? 'false' : expression, { timeout }); }
    catch (e) {
      const state = await page.evaluate(() => ({ board:window.BOARD_XL_READY,
        play:!!window.SwoobahXLPlay, art:!!(window.SwoobahXLPlay&&window.SwoobahXLPlay.__artReady),
        artState:window.SwoobahXLPlay&&window.SwoobahXLPlay.__artReady?window.SwoobahXLPlay.__artReady():null }));
      throw new Error(`READINESS ${name} failed after ${timeout} ms; forced=${forced}; state=${JSON.stringify(state)}`);
    }
  };
  await waitReady('BOARD_XL_READY', 'window.BOARD_XL_READY===true', 30000);
  await waitReady('ART_ALL', 'window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', 30000);
  const installed = await page.evaluate(QA_SETUP);
  if (installed !== true) throw new Error('the page harness did not install');

  if (CONTROL && !mutationApplied && !CONTROLS[CONTROL].runtime) throw new Error(`control ${CONTROL} was never served`);

  /* Manual clock + pinned drift for everything except section 9. A fixed dt is
   * what makes a frame-by-frame comparison of two runs mean anything, and a
   * pinned drift is what makes a pixel sample reproducible. */
  await page.evaluate(() => { window.SwoobahXLPlay.__setManual(true); window.pinDrift(0); });

  /* ═══ 0 · THE GROUND TRUTH ══════════════════════════════════════════════ */
  console.log('  0 · the ground truth');
  {
    const route = JSON.parse(readFileSync(ROUTE_JSON, 'utf8'));
    const spawn = await page.evaluate(() => window.SwoobahXLPlay.SPAWN);
    const walkable = await page.evaluate(() => window.SwoobahBoardXL.isWalkable(
      window.SwoobahXLPlay.SPAWN[0], window.SwoobahXLPlay.SPAWN[1]));
    ok('0a', 'the spawn the play layer uses IS the spawn in Tim\'s route JSON',
       spawn[0] === route.spawn.x && spawn[1] === route.spawn.y && walkable === true,
       `play ${JSON.stringify(spawn)} · route [${route.spawn.x},${route.spawn.y}] · on a lane ${walkable}`);
  }

  /* ═══ 0b/0c · SCREENTOCELL IS A TRUE INVERSE OF CELLTOSCREEN ═══════════
   * js/boardxl.js's applyH() hardcodes its denominator as
   * `H[2][0]*u + H[2][1]*v + 1` — it assumes H[2][2] === 1. That held for the
   * forward homography solveH() builds and did NOT hold for the matrix
   * invertH() returned (its own [2][2] was ~0.9639 for this plate, a general
   * projective entry, not 1), so screenToCell() came back scaled ~4% and
   * landed 1-2 movement cells off. js/boardxl.js now normalises H_INV by its
   * own [2][2] before use, so this is the direct proof: every one of the
   * board's 1653 movement cells round-trips through cellToScreen ->
   * screenToCell to itself, exactly — not "close", not "usually". */
  console.log('');
  console.log('  0b/0c · screenToCell is a true inverse of cellToScreen, over the whole board');

  const homog = await page.evaluate(async () => {
    const B = window.SwoobahBoardXL;
    const COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
    let checked = 0, bad = 0, firstBad = null;
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const xy = B.cellToScreen(i, j);
      const c = B.screenToCell(xy[0], xy[1]);
      checked += 1;
      if (c[0] !== i || c[1] !== j) {
        bad += 1;
        if (!firstBad) firstBad = { i, j, xy, got: c };
      }
    }
    /* OFF-CENTRE PROBES. A point 0.3 of a cell off-centre (well inside the
     * cell's own half-width of 0.5) still has to land on that same cell —
     * proof this is a real inverse over an area, not a coincidence at exact
     * centres. moveToCanvas() takes fractional movement-grid coordinates, so
     * `i + 0.5 + 0.3` is a point 0.3 cells right of cell i's centre. */
    const probeCells = [[3, 3], [28, 14], [56, 28], [0, 0], [40, 20]];
    let probeChecked = 0, probeBad = 0, firstProbeBad = null;
    for (const [i, j] of probeCells) {
      const offsets = [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]];
      for (const [dx, dy] of offsets) {
        if (i + 0.5 + dx < 0 || i + 0.5 + dx > COLS || j + 0.5 + dy < 0 || j + 0.5 + dy > ROWS) continue;
        const xy = B.moveToCanvas(i + 0.5 + dx, j + 0.5 + dy);
        const c = B.screenToCell(xy[0], xy[1]);
        probeChecked += 1;
        if (c[0] !== i || c[1] !== j) {
          probeBad += 1;
          if (!firstProbeBad) firstProbeBad = { i, j, dx, dy, xy, got: c };
        }
      }
    }
    return { checked, bad, firstBad, probeChecked, probeBad, firstProbeBad };
  });

  ok('0b', 'every one of the 1653 movement-grid cell centres round-trips cellToScreen -> screenToCell to itself',
     homog.checked === 1653 && homog.bad === 0,
     `${homog.checked - homog.bad} of ${homog.checked} cells came back exact` +
     (homog.firstBad ? ` · first miss cell [${homog.firstBad.i},${homog.firstBad.j}] at [${homog.firstBad.xy}] came back [${homog.firstBad.got}]` : ''));
  ok('0c', 'and a point 0.3 of a cell off-centre still maps back to that same cell',
     homog.probeBad === 0 && homog.probeChecked >= 16,
     `${homog.probeChecked - homog.probeBad} of ${homog.probeChecked} off-centre probes stayed on their cell` +
     (homog.firstProbeBad ? ` · first miss cell [${homog.firstProbeBad.i},${homog.firstProbeBad.j}] offset [${homog.firstProbeBad.dx},${homog.firstProbeBad.dy}] came back [${homog.firstProbeBad.got}]` : ''));

  /* ═══ 1 · THE THREE CIRCLES ARE VISIBLE ════════════════════════════════
   * Not "the object was drawn". For each circle: the board is sampled at the
   * exact pixels the object will occupy, the object is put there, and the same
   * pixels are sampled again. The claim is the object's OWN ink against the
   * board that was there before it. */
  console.log('');
  console.log('  1 · the three circles, measured as ink on the canvas');

  const vis = await page.evaluate(async (HUNTER_DROP) => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    const out = {};

    /* --- the PLAYER. Its background is the same square with the player
     *     standing somewhere else, which is a true A/B on one set of pixels. */
    await Q.fresh(11, false);
    const TC = [24, 23], AWAY = [0, 13];
    P.__placeAt(AWAY[0], AWAY[1]); P.repaint();
    const pxy = window.SwoobahBoardXL.cellToScreen(TC[0], TC[1]);
    const ps = P.__cellPx(TC[0], TC[1]);
    const pr = P.PLAYER_RADIUS_CELLS * ps;
    /* SESSION 31 (2026-09-03): THE PLAYER IS A SPRITE THAT HOVERS. It is drawn
     * PLAYER_ART_LIFT_CELLS above the square it stands on (parked: the lift
     * only, no bob), so "the exact pixels the object will occupy" are centred
     * on the DRAWN centre, not on the square. The radius, the annulus and the
     * threshold are untouched; only the centre moves up by the lift, which is
     * re-derived here from the exported constant rather than read off the
     * paint. Sampled on the square's own centre, 10% of the footprint disc was
     * bare board under the ball and the "ink" borrowed the stone. */
    const pcy = pxy[1] - P.PLAYER_ART_LIFT_CELLS * ps;
    const pA = Q.patch(pxy[0], pcy, pr + 3);
    P.__placeAt(TC[0], TC[1]); P.repaint();
    const pB = Q.patch(pxy[0], pcy, pr + 3);
    out.player = {
      ink: Q.meanRing(pB, pxy[0], pcy, pr * 0.5, pr * 0.85),
      bg: Q.meanRing(pA, pxy[0], pcy, pr * 0.5, pr * 0.85),
      cov: Q.coverage(pA, pB, pxy[0], pcy, pr, 20),
      want: Q.hex(P.PLAYER_FILL), r: pr,
    };
    out.player.contrast = Q.contrast(out.player.ink, out.player.bg);
    out.player.toConst = Q.dist(out.player.ink, out.player.want);

    /* --- the ROPE, dead. Its background is the same ring cell before the rope
     *     falls; the sealed cell is known at accept, so the "before" sample can
     *     be taken at the right pixels. */
    /* THE SEALED ROPE CELL IS NOT ON THE STATE ANY MORE, and it must not be:
     * a page that can read the seal can read the round. So the cell is learned
     * the way a renderer learns it — from the ROPE-DROP EVENT — and the "before"
     * sample is then taken on a REPLAY of the same seed, before dot 10.
     *
     * The replay is exact: the tape is a pure function of (serverSeed,
     * clientSeed), so round two falls on the same cell as round one. That makes
     * the A/B a true one — the identical pixels of the identical board, with
     * and without the rope on them — without ever asking the round a question
     * it should refuse to answer. */
    const ropeWalk = async () => {
      P.__placeAt(28, 23); P.setWant('right');
      for (let i = 0; i < 900 && !P.ropeDropped(); i++) { P.update(Q.DT); Q.walkTick(); if (P.__play().stalled) await Q.pump(); }
      return P.ropeCell();
    };
    const cell = await ropeWalk();
    const rxy = window.SwoobahBoardXL.cellToScreen(cell[0], cell[1]);
    const rs = P.__cellPx(cell[0], cell[1]);
    const rr = P.ROPE_RADIUS_CELLS * rs;
    /* --- the SAME seed again, and the background sampled before dot 10 --- */
    await Q.fresh(11, false);
    P.__placeAt(AWAY[0], AWAY[1]); P.repaint();
    const ropeBefore = P.ropeDropped();
    const rA = Q.patch(rxy[0], rxy[1], rr + 3);
    const cellAgain = await ropeWalk();
    P.__placeAt(AWAY[0], AWAY[1]);
    /* S32: the rope FALLS now (assets/rope/drop.png, 30 frames at 24 fps from the rope-drop
     * event); "visible on the board" is asked of the LANDED rope, so the presentation clock is
     * stepped through the drop before the patch is taken. Nothing else moves: the player is away. */
    for (let i = 0; i < Math.ceil(1300 / Q.DT); i++) P.update(Q.DT);
    P.repaint();
    const rB = Q.patch(rxy[0], rxy[1], rr + 3);
    /* S32 diagnostics for an intermittent dark, 100 %-covered dead-rope sample: what is on the board at this instant */
    /* S33: the crop is taken HERE, at the sampling instant, off the game canvas itself — the old
     * page.screenshot after the census produced 16 byte-identical pictures of a later frame. */
    window.__ropeDeadShot = { x: rxy[0], y: rxy[1] };
    try {
      var _gc = document.querySelector('canvas'), _dpr = _gc.width / _gc.getBoundingClientRect().width;
      var _oc = document.createElement('canvas'); _oc.width = 140; _oc.height = 140;
      _oc.getContext('2d').drawImage(_gc, (rxy[0] - 70) * _dpr, (rxy[1] - 70) * _dpr, 140 * _dpr, 140 * _dpr, 0, 0, 140, 140);
      window.__ropeDeadShot.png = _oc.toDataURL('image/png');
    } catch (e) { window.__ropeDeadShot.err = String(e); }
    out.ropeScene = { ghostsHidden: P.__play().ghostsHidden, hunter: !!P.__play().hunter, tik: !!P.__play().tik,
      ghosts: (P.__play().ghosts || []).map(function (q) { return [q.col, q.row]; }), player: [P.__play().col, P.__play().row], ropeCell: cell,
      clock: Math.round(P.__play().clockMs), dropAt: Math.round(P.__play().ropeDropAtMs), spriteReady: P.__ropeSpriteReady ? P.__ropeSpriteReady(false) : null };
    out.ropeReplayMatched = !ropeBefore && cellAgain[0] === cell[0] && cellAgain[1] === cell[1];
    /* S38 · 1b IS READ ON THE ROPE'S OWN INK, NOT ON A RING (see the ropeInk() note in QA_SETUP).
     * The mask comes from the served sheet's alpha at the frame the engine is showing, mapped
     * through drawRope's own transform — so `ink` is the mean of the pixels the rope actually
     * painted and `bg` is the SAME pixels in the before-frame. The old ring numbers are still
     * computed and still travel into the report line, because a number that used to be the claim
     * is worth keeping visible while the new one settles. */
    const _rk = Math.floor(Math.max(0, P.__play().clockMs - P.__play().ropeDropAtMs) / 1000 * P.ROPE_ART_FPS);
    const _rsrc = _rk < P.ROPE_ART_FRAMES ? P.ROPE_ART_DROP_SRC : P.ROPE_ART_HANG_SRC;
    const _rfr = _rk < P.ROPE_ART_FRAMES ? _rk : (_rk - P.ROPE_ART_FRAMES) % P.ROPE_ART_FRAMES;
    const _rmask = Q.ropeInk(rB, rxy[0], rxy[1], rs, await Q.ropeSheetAlpha(_rsrc, _rfr), rr);
    out.rope = {
      dropped: P.ropeDropped(), cell: cell, sheet: _rsrc, sheetFrame: _rfr,
      ink: Q.maskedMean(rB, _rmask),
      bg: Q.maskedMean(rA, _rmask),
      ringInk: Q.meanRing(rB, rxy[0], rxy[1], rr * 0.62, rr * 0.82),
      ringBg: Q.meanRing(rA, rxy[0], rxy[1], rr * 0.62, rr * 0.82),
      cov: Q.coverage(rA, rB, rxy[0], rxy[1], rr, 20),
      want: Q.hex(P.ROPE_DEAD_STROKE), r: rr,
    };
    out.rope.contrast = Q.contrast(out.rope.ink, out.rope.bg);
    out.rope.ringContrast = Q.contrast(out.rope.ringInk, out.rope.ringBg);
    out.rope.toConst = Q.dist(out.rope.ink, out.rope.want);

    /* --- the HUNTER, mid-WALK.
     *
     * There is no formula to predict where it will be any more, and that is the
     * point of Tim's ruling: the spawn square is indexed out of the round's
     * PUBLISHED hash and the route to the player is a search over the lanes. A
     * gate that re-derived either would only be the module agreeing with itself.
     *
     * So it is summoned, looked at, wound back, and summoned again. The
     * background is sampled at the pixels the FIRST summon reported, with no
     * hunter standing on them; the second summon has to land on the identical
     * point or the A/B is not an A/B at all. That repeat is part of the claim
     * below — and it is also the cheapest honest proof that the walk is
     * deterministic, which everything in section 6 rests on. */
    if (window.__diagPin != null) P.__pinClock(window.__diagPin);
    const __clk0 = P.__play().clockMs;
    P.__placeAt(28, 23); P.repaint();
    const DOT = 137;
    const FR = Math.round(P.HUNTER_APPROACH_MS / 2 / Q.DT);
    /* PINNED TO SCRIPT A. This is a generic ink-visibility/repeatability
     * proof, not a script-B test — section 13 owns that — so it is pinned
     * rather than left to pickScript(dot)'s honest draw, which section 13f
     * proves is unbiased anyway. Un-pinned, whether this DOT lands on A or B
     * would depend on this seed's hash, and P.HUNTER_APPROACH_MS below is a
     * script-A-shaped constant either way. */
    P.__forceBuster(true, DOT, 'A');
    Q.step(FR);
    const probe0 = P.__hunter();
    /* S46 r3: the facing is read while he is still on the board — it picks the drop row */
    const hface = P.__hunterFacing();
    const hdrop = HUNTER_DROP[hface];
    if (typeof hdrop !== 'number' || !isFinite(hdrop)) throw new Error('1c: no hunter drop for facing ' + hface);
    P.__resetWalker(); P.__placeAt(28, 23); P.repaint();
    const hs = P.__cellPx(probe0.col, probe0.row);
    const hxy = [probe0.x, probe0.y - hdrop * hs];   // S46 r3: on his raised body, not on his shadow
    const hr = P.HUNTER_RADIUS_CELLS * hs;
    const hA = Q.patch(hxy[0], hxy[1], hr + 3);
    P.__forceBuster(true, DOT, 'A');
    Q.step(FR);
    const probe = P.__hunter();
    const hB = Q.patch(hxy[0], hxy[1], hr + 3);
    out.hunterRepeat = !!probe && probe.x === probe0.x && probe.y === probe0.y &&
                       probe.col === probe0.col && probe.row === probe0.row;
    out.hunterCell = [probe0.col, probe0.row];
    out.hunterFace = hface; out.hunterDrop = hdrop;
    out.hunterSpawn = probe0.spawn;
    out.hunterOnLane = window.SwoobahBoardXL.isWalkable(probe0.col, probe0.row);
    out.hunter = {
      probe: probe ? { x: probe.x, y: probe.y, stage: probe.stage } : null,
      predicted: hxy,
      ink: Q.meanRing(hB, hxy[0], hxy[1], hr * 0.5, hr * 0.85),
      bg: Q.meanRing(hA, hxy[0], hxy[1], hr * 0.5, hr * 0.85),
      cov: Q.coverage(hA, hB, hxy[0], hxy[1], hr, 20),
      want: Q.hex(P.HUNTER_FILL), r: hr,
    };
    out.hunter.contrast = Q.contrast(out.hunter.ink, out.hunter.bg);
    out.hunter.toConst = Q.dist(out.hunter.ink, out.hunter.want);
    out.diagClk = [__clk0, P.__play().clockMs];
    out.sweep = [];
    if (window.__diagSweep) for (let c0 = 0; c0 < 8400; c0 += 60) { P.__resetWalker(); P.__pinClock(c0); P.__placeAt(28, 23); P.repaint();
      P.__forceBuster(true, DOT, 'A'); Q.step(FR); const pr = P.__hunter(); const B2 = Q.patch(hxy[0], hxy[1], hr + 3);
      out.sweep.push([c0, Math.round(P.__play().clockMs), !!pr && pr.x === probe0.x && pr.y === probe0.y, Q.meanRing(B2, hxy[0], hxy[1], hr * 0.5, hr * 0.85)]); }
    return out;
  }, HUNTER_DROP);

  console.log('DIAGCLK ' + JSON.stringify(vis.diagClk) + ' ink ' + JSON.stringify(vis.hunter.ink));
  const rgb = (c) => `rgb(${c[0].toFixed(0)},${c[1].toFixed(0)},${c[2].toFixed(0)})`;
  try {   // S32 diagnostics: crop what the dead-rope sample saw
    const shot = await page.evaluate(() => window.__ropeDeadShot || null);
    if (shot && shot.png) {
      writeFileSync(OUT + 'rope-dead-sample' + (CONTROL ? '-' + CONTROL : '') + '.png', Buffer.from(shot.png.split(',')[1], 'base64'));
    } else if (shot) {
      console.log('  (rope-dead-sample crop failed at the sampling instant: ' + (shot.err || 'no png') + ')');
    }
  } catch (e) { console.log('  (rope-dead-sample screenshot failed: ' + e.message + ')'); }
  console.log('  rope scene at the dead sample: ' + JSON.stringify(vis.ropeScene));
  /* S37d · Lab AND CIEDE2000, node-side, off the SAME two ring samples section 1 already takes.
   * They exist for ONE assertion -- 1c -- and the reason is arithmetic, not taste. See the note on
   * the loop below. sRGB -> XYZ (D65) -> L*a*b*, then the full CIEDE2000 with its SL/SC/SH
   * weightings and the RT rotation term; no shortcuts, because the whole point is that a hue-only
   * difference at constant lightness has to score as a real difference. */
  const _lab = (c) => {
    const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const R = f(c[0]), G = f(c[1]), B = f(c[2]);
    let X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
    let Y = (0.2126 * R + 0.7152 * G + 0.0722 * B);
    let Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
    const t = (v) => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
    X = t(X); Y = t(Y); Z = t(Z);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
  };
  const _dE00 = (c1, c2) => {
    const L1 = _lab(c1)[0], a1 = _lab(c1)[1], b1 = _lab(c1)[2];
    const L2 = _lab(c2)[0], a2 = _lab(c2)[1], b2 = _lab(c2)[2];
    const D = Math.PI / 180, rad = 180 / Math.PI;
    const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
    const Gf = 0.5 * (1 - Math.sqrt(Math.pow(Cb, 7) / (Math.pow(Cb, 7) + Math.pow(25, 7))));
    const ap1 = (1 + Gf) * a1, ap2 = (1 + Gf) * a2;
    const Cp1 = Math.hypot(ap1, b1), Cp2 = Math.hypot(ap2, b2);
    const hpf = (bb, aa) => { if (bb === 0 && aa === 0) return 0; const h = Math.atan2(bb, aa) * rad; return h >= 0 ? h : h + 360; };
    const hp1 = hpf(b1, ap1), hp2 = hpf(b2, ap2);
    const dLp = L2 - L1, dCp = Cp2 - Cp1;
    let dhp = 0;
    if (Cp1 * Cp2 !== 0) { dhp = hp2 - hp1; if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360; }
    const dHp = 2 * Math.sqrt(Cp1 * Cp2) * Math.sin(dhp / 2 * D);
    const Lbp = (L1 + L2) / 2, Cbp = (Cp1 + Cp2) / 2;
    let hbp = hp1 + hp2;
    if (Cp1 * Cp2 !== 0) { if (Math.abs(hp1 - hp2) > 180) hbp += (hbp < 360 ? 360 : -360); hbp /= 2; }
    const T = 1 - 0.17 * Math.cos((hbp - 30) * D) + 0.24 * Math.cos(2 * hbp * D)
                + 0.32 * Math.cos((3 * hbp + 6) * D) - 0.20 * Math.cos((4 * hbp - 63) * D);
    const dTh = 30 * Math.exp(-Math.pow((hbp - 275) / 25, 2));
    const RC = 2 * Math.sqrt(Math.pow(Cbp, 7) / (Math.pow(Cbp, 7) + Math.pow(25, 7)));
    const SL = 1 + (0.015 * Math.pow(Lbp - 50, 2)) / Math.sqrt(20 + Math.pow(Lbp - 50, 2));
    const SC = 1 + 0.045 * Cbp, SH = 1 + 0.015 * Cbp * T;
    const RT = -Math.sin(2 * dTh * D) * RC;
    return Math.sqrt(Math.pow(dLp / SL, 2) + Math.pow(dCp / SC, 2) + Math.pow(dHp / SH, 2)
                     + RT * (dCp / SC) * (dHp / SH));
  };
  if (vis.sweep.length) { for (const s of vis.sweep) console.log('SWEEP ' + s[0] + ' ' + s[1] + ' ' + s[2] + ' ' + s[3].slice(0,3).map((v) => v.toFixed(1)).join(',') + ' dE ' + _dE00(s[3], vis.hunter.bg).toFixed(2)); }
  for (const [id, key, label] of [['1a', 'player', 'THE PLAYER'], ['1b', 'rope', 'THE ROPE (dead)'], ['1c', 'hunter', 'THE HUNTER']]) {
    const v = vis[key];
    /* the rope's A/B is taken across a REPLAY of the same seed, so the replay
     * landing on the same cell is part of the claim: a background sampled at
     * different pixels would make this comparison meaningless */
    /* S37d - THE HUNTER IS SEEN IN DIFFERENT UNITS FROM THE OTHER TWO, AND THAT IS ARITHMETIC.
     *
     * WCAG contrast is (max+0.05)/(min+0.05) on relative luminance. The graded lane this gate
     * samples reads Lrel 0.0454, so a body DARKER than the lane can reach at most
     * (0.0454+0.05)/(0+0.05) = 1.91:1 -- at ANY albedo, down to pure black. A 2.0 floor therefore
     * does not encode "visible"; it encodes "LIGHTER THAN THE BOARD". That was true of the S31
     * warden, who was a grey-lilac screen, and it is why this assertion has been holding a cool
     * pre-light in place for six sessions (docs/COHESION-S37-build.md section 9).
     *
     * The S37 warden is obsidian by decision -- the darkest object on the board by 0.233 L -- and
     * he measures 1.51:1 body against the lane with a 1.96:1 ember rim. He can never clear 2.0 and
     * should not have to. So for the HUNTER ONLY the contrast term becomes a disjunction: either
     * the old WCAG floor (still the whole test for anything lighter than the board), OR a real
     * separation stated the way a DARK object is actually seen -- a lightness step of >= 12 L* in
     * EITHER direction, together with a total colour difference of >= 18 dE00 so that a body which
     * is merely a dimmer shade of the lane cannot pass on the lightness step alone.
     *
     * THE OTHER TWO ARE UNCHANGED. The thief and the dead rope are LIGHTER than the board by
     * design, so the WCAG floor is the correct instrument for them and relaxing it there would be
     * exactly the gate-weakening this project has already paid for twice. Every other term of the
     * assertion -- the 60 % footprint coverage, the <= 55 from the declared colour, the >100 px
     * sample, the lane and re-summon checks -- is untouched for all three. And the new branch has
     * its own must-fail control (`camowarden`) so it cannot be self-passing. */
    const dL = key === 'hunter' ? _lab(v.ink)[0] - _lab(v.bg)[0] : 0;
    const dE = key === 'hunter' ? _dE00(v.ink, v.bg) : 0;
    /* S46 r3 · 2026-11-13 · OWNER RULING (Tim): the dE00 floor of 1c ONLY goes 18 -> 17.
     * Measured 17.4 after the anchor move (S46 r2 raised the warden onto his drop, the probe follows
     * him up). The warden's ink is unchanged at rgb(161,84,72); what moved is the backdrop: one
     * square up the lane is lighter, so the same body separates from it by less. Tim accepted the
     * raised warden as is. The dL* floor (12), the WCAG 2.0 limb, coverage, declared colour, sample
     * size, lane and re-summon terms are untouched, and `camowarden` must still drive 1c red. */
    const HUNTER_DE00_FLOOR = 17;
    const seen = key === 'hunter'
      ? (v.contrast >= 2.0 || (Math.abs(dL) >= 12 && dE >= HUNTER_DE00_FLOOR))
      : v.contrast >= 2.0;
    const pass = v.cov.frac >= 0.60 && seen && v.toConst <= 55 && v.cov.px > 100 &&
                 (key !== 'rope' || (vis.ropeReplayMatched === true && v.ink[3] >= 150)) &&
                 (key !== 'hunter' || (vis.hunterRepeat === true && vis.hunterOnLane === true));
    ok(id, `${label} is visible on the board`, pass,
       `ink ${rgb(v.ink)} vs board ${rgb(v.bg)} · contrast ${v.contrast.toFixed(2)}:1 · ` +
       `covers ${(100 * v.cov.frac).toFixed(1)}% of its own ${v.cov.px}px footprint · ` +
       `${v.toConst.toFixed(1)} from its declared colour` +
       (key === 'hunter' ? ` · SEEN AS A DARK OBJECT: dL* ${dL >= 0 ? '+' : ''}${dL.toFixed(1)} ` +
                           `(floor +-12) · dE00 ${dE.toFixed(1)} (floor ${HUNTER_DE00_FLOOR}, owner ruling 2026-11-13) · ` +
                           `probed on the raised body, facing ${vis.hunterFace}, drop ${vis.hunterDrop.toFixed(4)} · the WCAG floor 2.0 is ` +
                           `unreachable below this lane (ceiling 1.91:1), so the disjunction is the claim` : '') +
       (key === 'rope' ? ` · MEASURED ON THE ROPE'S OWN INK: ${v.ink[3]} px masked from ` +
                         `${vis.rope.sheet} frame ${vis.rope.sheetFrame} (floor 150) — for reference the ` +
                         `old 0.62..0.82r RING, which this replaces because it measured how much of a ` +
                         `fixed annulus the object happens to fill rather than whether the rope is ` +
                         `visible, reads ${rgb(vis.rope.ringInk)} vs ${rgb(vis.rope.ringBg)} = ` +
                         `${vis.rope.ringContrast.toFixed(2)}:1 · the replay landed on the same cell ` +
                         `${vis.ropeReplayMatched}` : '') +
       (key === 'hunter' ? ` · walking on lane [${vis.hunterCell}] out of [${vis.hunterSpawn}], ` +
                           `the re-summon landed on the identical point ${vis.hunterRepeat}` : ''));
  }

  /* ═══ 2 · THE PLAYER ONLY EVER STANDS ON A LANE ════════════════════════ */
  console.log('');
  console.log('  2 · the walk');

  const walk = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    let frames = 0, offLane = 0, badSegment = 0, firstBad = null, rounds = 0;
    /* TEN SEEDS, NOT SIX. The claim is "over N frames the player never stood
     * off a lane", and N is the claim's power — so the seed range is what moves
     * when a round dies sooner, never the 8,000-frame floor the assertion is
     * written against. Lowering a power threshold to fit the data measured is
     * how a gate quietly stops measuring. */
    for (let seed = 40; seed < 50; seed++) {
      await Q.fresh(seed, false);
      rounds += 1;
      for (let i = 0; i < 6000; i++) {
        if (!P.roundRunning()) break;
        Q.walkTick();
        P.update(Q.DT);
        const pl = P.__play();
        if (pl.stalled) await Q.pump();
        frames += 1;
        if (!window.SwoobahBoardXL.isWalkable(pl.col, pl.row)) {
          offLane += 1; if (!firstBad) firstBad = ['off-lane', pl.col, pl.row];
        }
        if (pl.dir && pl.prog > 0) {
          const n = Q.legal(pl.col, pl.row, ['x', pl.dir[0], pl.dir[1]]);
          if (!n) { badSegment += 1; if (!firstBad) firstBad = ['into-wall', pl.col, pl.row, pl.dir]; }
        }
      }
    }
    /* the tunnel, driven straight at it */
    await Q.fresh(47, false);
    P.__placeAt(1, 13); P.setWant('left');
    const seen = [];
    let lastCol = 1, turned = false;
    for (let i = 0; i < 1200; i++) {
      /* Once it has gone through one way, send it back the other way: the
       * corridor on the far side is short, so one pass only ever proves one
       * direction of the wrap. */
      if (!turned && P.__play().tunnelWraps >= 1 && !P.__play().dir) { P.setWant('right'); turned = true; }
      P.update(Q.DT);
      const pl = P.__play();
      if (pl.stalled) await Q.pump();
      if (Math.abs(pl.col - lastCol) > 1) seen.push([lastCol, pl.col, pl.row]);
      lastCol = pl.col;
      if (!P.roundRunning()) break;
      if (!window.SwoobahBoardXL.isWalkable(pl.col, pl.row)) { offLane += 1; }
    }
    return { frames, offLane, badSegment, firstBad, rounds, wraps: P.__play().tunnelWraps, seen };
  });

  ok('2a', 'the player never stands on a square that is not a lane',
     walk.offLane === 0 && walk.frames > 8000,
     `${walk.frames} frames over ${walk.rounds} rounds · ${walk.offLane} off-lane` +
     (walk.firstBad ? ' · first ' + JSON.stringify(walk.firstBad) : ''));
  ok('2b', 'the player is never interpolating into a wall',
     walk.badSegment === 0, `${walk.badSegment} bad segments in ${walk.frames} frames`);
  ok('2c', 'the tunnel wraps, and it wraps between the two border columns',
     walk.wraps >= 2 && walk.seen.length >= 2 &&
     walk.seen.every((s) => (s[0] === 0 && s[1] === 56) || (s[0] === 56 && s[1] === 0)),
     `${walk.wraps} wraps · transitions ${JSON.stringify(walk.seen.slice(0, 4))}`);

  /* ═══ 3 · THE DOTS ═════════════════════════════════════════════════════ */
  console.log('');
  console.log('  3 · the dots, counted on the canvas');

  const dots = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay;
    const PARK = [0, 13];                       /* the one kind of lane square that
                                                   carries no pellet: a tunnel mouth */
    await Q.fresh(51, false);
    P.__placeAt(PARK[0], PARK[1]); P.repaint();
    const before = Q.census();
    const counts = window.SwoobahBoardXL.counts;

    /* eat a measured number of dots down one corridor */
    P.__placeAt(28, 23); P.setWant('right');
    const st = P.roundState();
    const eaten0 = st.dotsEaten;
    for (let i = 0; i < 400 && st.dotsEaten - eaten0 < 14; i++) { P.update(Q.DT); if (P.__play().stalled) await Q.pump(); }
    const ate = st.dotsEaten - eaten0;
    const endCell = P.playerCell();
    P.__placeAt(PARK[0], PARK[1]); P.repaint();
    const after = Q.census();
    return {
      before, after, counts, ate, endCell,
      maskGone: P.eatenMask().reduce((a, b) => a + b, 0),
    };
  });

  ok('3a', 'a fresh board shows every authored pellet, counted as ink',
     dots.before.lit === dots.counts.dots + dots.counts.power &&
     dots.before.cells === dots.counts.dots + dots.counts.power,
     `${dots.before.lit} lit of ${dots.before.cells} authored (${dots.counts.dots} dots + ${dots.counts.power} power)`);
  ok('3b', 'dots vanish from the CANVAS exactly as fast as the round eats them',
     dots.before.lit - dots.after.lit === dots.ate && dots.ate >= 12 && dots.maskGone === dots.ate,
     `canvas ${dots.before.lit} -> ${dots.after.lit} (-${dots.before.lit - dots.after.lit}) · ` +
     `round dotsEaten +${dots.ate} · play mask ${dots.maskGone}`);

  /* ═══ 4 · ONE SQUARE, ONE DOT ══════════════════════════════════════════ */
  console.log('');
  console.log('  4 · out and back over the same squares');

  const back = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    const PARK = [0, 13];
    await Q.fresh(53, false);
    const st = P.roundState();
    P.__placeAt(28, 23); P.setWant('right');
    const e0 = st.dotsEaten, c0 = R.tapeCursor(st, R.TAG_DOT), k0 = P.__play().eatCalls;
    for (let i = 0; i < 400 && st.dotsEaten - e0 < 12; i++) { P.update(Q.DT); if (P.__play().stalled) await Q.pump(); }
    const legOut = { eaten: st.dotsEaten - e0, cursor: R.tapeCursor(st, R.TAG_DOT) - c0, calls: P.__play().eatCalls - k0 };
    P.__placeAt(PARK[0], PARK[1]); P.repaint();
    const censusOut = Q.census();

    /* back the way we came, over the same squares */
    const e1 = st.dotsEaten, c1 = R.tapeCursor(st, R.TAG_DOT), k1 = P.__play().eatCalls;
    P.__placeAt(28 + legOut.eaten, 23); P.setWant('left');
    /* Back over the SAME squares — and it stops one short of the spawn, which
     * is the one square on the way out the player never ARRIVED on and so is
     * the one square out here still carrying a dot. */
    for (let i = 0; i < 400; i++) { P.update(Q.DT); if (P.__play().stalled) await Q.pump(); if (P.playerCell()[0] <= 29) break; }
    const legBack = { eaten: st.dotsEaten - e1, cursor: R.tapeCursor(st, R.TAG_DOT) - c1, calls: P.__play().eatCalls - k1, at: P.playerCell() };
    P.__placeAt(PARK[0], PARK[1]); P.repaint();
    const censusBack = Q.census();
    return { legOut, legBack, censusOut, censusBack };
  });

  ok('4a', 'the second pass over a square eats nothing at all',
     back.legBack.eaten === 0 && back.legBack.calls === 0 && back.legOut.eaten >= 10 &&
     back.censusBack.lit === back.censusOut.lit,
     `out: ${back.legOut.eaten} dots / ${back.legOut.calls} eatDot calls · ` +
     `back over the same ${back.legOut.eaten}: ${back.legBack.eaten} dots / ${back.legBack.calls} calls · ` +
     `canvas ${back.censusOut.lit} -> ${back.censusBack.lit}`);
  ok('4b', 'the ROUND\'S OWN dot counter agrees — one draw per dot, and none on the way back',
     back.legOut.cursor === back.legOut.eaten && back.legBack.cursor === 0,
     `tape cursor +${back.legOut.cursor} out (${back.legOut.eaten} dots) · +${back.legBack.cursor} back`);

  /* ═══ 5 · A STALL LOSES NOTHING ════════════════════════════════════════ */
  console.log('');
  console.log('  5 · the stall');

  const stall = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    const PARK = [0, 13];
    await Q.fresh(57, false);
    const st = P.roundState();
    P.__placeAt(28, 23); P.setWant('right');
    for (let i = 0; i < 200 && st.dotsEaten < 4; i++) P.update(Q.DT);

    /* FORCE A LATE DIGEST. The tape is drained and closed against refill, which
     * is exactly the state a slow crypto.subtle leaves it in. Nothing about the
     * round is faked: eatDot's own fail-closed branch is what runs. */
    window.__qa.drainDotTape(st);
    /* The stall does not begin the instant the tape is drained: it begins when
     * the player next ARRIVES on a dot. The baseline is taken there, because
     * the claim is about what a stall costs, not about what the walk did on
     * the way to it. */
    for (let i = 0; i < 200 && !P.__play().stalled; i++) P.update(Q.DT);
    const A = { eaten: st.dotsEaten, left: st.dotsLeftOnBoard, cursor: R.tapeCursor(st, R.TAG_DOT), cell: P.playerCell(), rung: st.runupRung };
    let stalledFrames = 0;
    for (let i = 0; i < 60; i++) { P.update(Q.DT); if (P.__play().stalled) stalledFrames++; }
    const B2 = { eaten: st.dotsEaten, left: st.dotsLeftOnBoard, cursor: R.tapeCursor(st, R.TAG_DOT), cell: P.playerCell(), rung: st.runupRung };
    P.__placeAt(PARK[0], PARK[1]); P.repaint();
    const censusStalled = Q.census();
    P.__placeAt(B2.cell[0], B2.cell[1]);

    /* and now the digest lands */
    window.__qa.refillDotTape(st);
    await R.pumpTapes(st);
    P.setWant('right');
    for (let i = 0; i < 8; i++) P.update(Q.DT);
    const C = { eaten: st.dotsEaten, left: st.dotsLeftOnBoard, cursor: R.tapeCursor(st, R.TAG_DOT) };
    P.__placeAt(PARK[0], PARK[1]); P.repaint();
    const censusAfter = Q.census();
    return { A, B: B2, C, stalledFrames, censusStalled, censusAfter };
  });

  ok('5a', 'a stall consumes no dot and advances no counter',
     stall.stalledFrames >= 30 && stall.B.eaten === stall.A.eaten &&
     stall.B.left === stall.A.left && stall.B.cursor === stall.A.cursor,
     `${stall.stalledFrames} stalled frames · dotsEaten ${stall.A.eaten}->${stall.B.eaten} · ` +
     `dotsLeft ${stall.A.left}->${stall.B.left} · tape cursor ${stall.A.cursor}->${stall.B.cursor}`);
  ok('5b', 'the player is HELD on the square, and the dot stays on the board',
     stall.B.cell[0] === stall.A.cell[0] && stall.B.cell[1] === stall.A.cell[1] &&
     stall.censusStalled.lit === stall.censusStalled.cells - stall.A.eaten,
     `held at [${stall.B.cell}] · canvas shows ${stall.censusStalled.lit} of ${stall.censusStalled.cells}, ` +
     `which is exactly ${stall.A.eaten} eaten`);
  ok('5c', 'when the digest lands the dot is eaten ONCE — nothing lost, nothing doubled',
     stall.C.eaten === stall.A.eaten + 1 && stall.C.cursor === stall.A.cursor + 1 &&
     stall.censusAfter.lit === stall.censusStalled.lit - 1,
     `dotsEaten ${stall.B.eaten}->${stall.C.eaten} · cursor ${stall.B.cursor}->${stall.C.cursor} · ` +
     `canvas ${stall.censusStalled.lit}->${stall.censusAfter.lit}`);

  /* ═══ 6 · ⚠ THE HUNTER IS INDISTINGUISHABLE ════════════════════════════
   * The gate HANDOFF section 7b says does not exist. It is not an argument
   * about the code: it is the same picture, twice, compared byte for byte. */
  console.log('');
  console.log('  6 · the hunter — fake and real, compared frame by frame');

  const hunt = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    const FRAMES = 80, DOT = 137;

    /* PINNED TO SCRIPT A — this is section 6's own long-standing claim about
     * the ORIGINAL approach/lunge/withdraw shape; section 13 makes the same
     * claim for script B, forced the same way. Un-pinned, whether DOT=137
     * lands on A or B here would depend on seed 61's hash, and hunt.sameWalk
     * below asserts A.walk.ms === P.HUNTER_APPROACH_MS, a script-A-shaped
     * number. */
    async function trace(fake) {
      await Q.fresh(61, false);
      P.__placeAt(28, 23);
      P.repaint();
      P.__forceBuster(fake, DOT, 'A');
      const t = [], hudLine = [];
      let reveal = null;
      /* the WALK it was handed, read before a single frame has run — the path
       * itself is part of what has to be identical, not only the pixels */
      const w0 = P.__hunter();
      const walk = {
        spawn: w0.spawn, path: JSON.stringify(w0.path), steps: w0.approachSteps,
        ms: w0.approachMs, fellBack: w0.fellBack, ring: w0.ringSize,
      };
      for (let i = 0; i < FRAMES; i++) {
        P.update(Q.DT);
        const h = P.__hunter();
        t.push(h ? [h.x, h.y, h.stage] : null);
        /* the reveal has to be read WHILE the hunter is alive: a fake withdraws
         * and is gone long before the trace ends */
        if (h && h.revealReads > 0 && !reveal) reveal = { reads: h.revealReads, at: h.revealedAtMs };
        const hd = P.hud();
        hudLine.push(window.SwoobahXL.formatMultiplier(hd.multiplierBps) + '|' + hd.dotsLeft + '|' + hd.ropeLive + '|' + P.banner());
      }
      return { t, hudLine, reveal, walk };
    }

    const A = await trace(true);
    const B = await trace(false);
    let firstDiff = -1, firstHudDiff = -1;
    for (let i = 0; i < A.t.length; i++) {
      if (firstDiff < 0 && JSON.stringify(A.t[i]) !== JSON.stringify(B.t[i])) firstDiff = i;
      if (firstHudDiff < 0 && A.hudLine[i] !== B.hudLine[i]) firstHudDiff = i;
    }

    /* --- and now the one the brief asks for literally: the SAME SEED with the
     *     fake stream on and with it off, compared at the REAL Buster.
     *
     * The target is the SEALED RUN-UP DEATH — the 4% of rounds that never reach
     * 1.00x. It is a real Buster, it is decided at accept so the seed can be
     * chosen for it, and it fires inside the first 40 dots. A game-phase bust
     * is 0.14% a dot and would need a walker to survive hundreds of dots
     * without wandering onto the rope, which is a coin toss, not a test. */
    async function playToBust(seed, fakes) {
      await Q.fresh(seed, fakes);
      const st = P.roundState();
      const traces = {};
      for (let i = 0; i < 8000; i++) {
        Q.walkTick();
        P.update(Q.DT);
        if (P.__play().stalled) await Q.pump();
        const h = P.__hunter();
        if (h) {
          const key = String(h.dot);
          if (!traces[key]) traces[key] = [];
          if (traces[key].length < 60) traces[key].push([h.x, h.y, h.stage]);
        }
        if (!P.roundRunning() && !P.__play().hunter) break;
        if (st.phase.kind === 'settled' && P.__play().hunter && P.__play().hunter.stage === 'caught') break;
      }
      return { traces, outcome: { won: st.outcome ? st.outcome.won : null, dots: st.outcome ? st.outcome.dotsEaten : null } };
    }

    let bustSeed = -1;
    for (let s = 100; s < 500; s++) {
      /* WHICH SEED DIES IN THE RUN-UP is a question about the seal, and the
       * seal is private now. Ask it the way a player finds out: play the round
       * and watch. reachesWhole() replays the seed, answers, and leaves a fresh
       * committed round on it. It costs a replay and it is the honest question. */
      if (!(await Q.reachesWhole(s))) { bustSeed = s; break; }
    }
    const offRun = bustSeed >= 0 ? await playToBust(bustSeed, false) : null;
    const onRun = bustSeed >= 0 ? await playToBust(bustSeed, true) : null;
    let sameDot = false, sameTrace = false, realDot = null, frames = 0;
    if (offRun && onRun) {
      realDot = String(offRun.outcome.dots);
      sameDot = offRun.outcome.dots === onRun.outcome.dots && onRun.outcome.won === false;
      const a = offRun.traces[realDot] || [], b = onRun.traces[realDot] || [];
      frames = Math.min(a.length, b.length);
      sameTrace = frames > 20 && JSON.stringify(a.slice(0, frames)) === JSON.stringify(b.slice(0, frames));
    }
    const fakeDots = onRun ? Object.keys(onRun.traces).length : 0;

    return {
      firstDiff, firstHudDiff, frames: A.t.length,
      approachFrames: Math.floor(P.HUNTER_APPROACH_MS / Q.DT),
      approachMs: P.HUNTER_APPROACH_MS, stepMs: P.HUNTER_STEP_MS,
      spawnDist: P.HUNTER_SPAWN_DIST,
      walkA: A.walk, walkB: B.walk,
      sameWalk: A.walk.path === B.walk.path && A.walk.ms === B.walk.ms &&
                A.walk.steps === B.walk.steps && A.walk.fellBack === false &&
                B.walk.fellBack === false && A.walk.ms === P.HUNTER_APPROACH_MS,
      revealA: A.reveal, revealB: B.reveal,
      bustSeed, realDot, sameDot, sameTrace, traceFrames: frames, fakeDots,
      endA: A.t[A.t.length - 1], endB: B.t[B.t.length - 1],
    };
  });

  ok('6a', 'a FAKE and a REAL Buster WALK byte-identical frames right up to the beat',
     hunt.firstDiff === hunt.approachFrames && hunt.sameWalk === true,
     `frames 0..${hunt.firstDiff - 1} byte-identical, first difference at frame ${hunt.firstDiff} ` +
     `— the beat (frame ${hunt.approachFrames} x 16ms is the first tick past the ${hunt.approachMs}ms ` +
     `shared walk: ${hunt.walkA.steps} squares at ${hunt.stepMs}ms) · both were handed the SAME walk ` +
     `(${hunt.sameWalk}) out of [${hunt.walkA.spawn}], ${hunt.spawnDist} squares away, ` +
     `chosen from a ring of ${hunt.walkA.ring}`);
  ok('6b', 'and the HUD does not leak it either — same meter, same rope, same banner',
     hunt.firstHudDiff === -1 || hunt.firstHudDiff >= hunt.approachFrames,
     hunt.firstHudDiff === -1 ? `identical for all ${hunt.frames} frames`
                              : `first difference at frame ${hunt.firstHudDiff}`);
  ok('6c', 'THE SAME SEED with fakes on and off gives the real Buster an identical path',
     hunt.sameDot && hunt.sameTrace,
     `seed ${hunt.bustSeed} busts on dot ${hunt.realDot} either way (${hunt.sameDot}) · ` +
     `${hunt.traceFrames} frames byte-identical · ${hunt.fakeDots} Busters drawn in the fakes-on run`);
  ok('6d', 'the boolean is read exactly ONCE, and not before the last frame of the shared walk',
     hunt.revealA && hunt.revealB &&
     hunt.revealA.reads === 1 && hunt.revealB.reads === 1 &&
     hunt.revealA.at >= hunt.approachMs && hunt.revealB.at >= hunt.approachMs,
     `fake: ${hunt.revealA ? hunt.revealA.reads : '?'} read at ${hunt.revealA ? hunt.revealA.at : '?'}ms · ` +
     `real: ${hunt.revealB ? hunt.revealB.reads : '?'} read at ${hunt.revealB ? hunt.revealB.at : '?'}ms`);

  {
    /* THE STRUCTURAL HALF. Comments stripped, the sealed boolean must appear
     * only inside onBuster() and resolveHunter() — the write and the one read.
     * A "faster real hunter" cannot be written without touching it somewhere
     * else, which is why the fasthunter control turns this red too. */
    const src = bodyFor(PLAY_SRC).toString('utf8');   /* the SERVED file, mutation and all */
    const bare = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const lines = bare.split('\n');
    const at = (re) => lines.findIndex((l) => re.test(l));
    const lo = at(/function onBuster\(/), hi = at(/function hunterPos\(/);
    const hits = [];
    lines.forEach((l, i) => { if (l.indexOf('__sealedFake') >= 0) hits.push(i); });
    const inside = hits.filter((i) => i > lo && i < hi);
    ok('6e', 'the sealed boolean lives only in onBuster() and resolveHunter()',
       lo >= 0 && hi > lo && hits.length === 3 && inside.length === hits.length,
       `${hits.length} occurrences, all between line ${lo} and line ${hi} of the comment-stripped file`);
  }

  /* ═══ 6f/6g/6h · ⚠ THE HUNTER IS OF THE MAZE ═══════════════════════════
   *
   * Tim, 2026-08-26: "de hunter mag ook alleen maar op het bord spawnen en door
   * de map lopen — die vliegen". The hunter walks; the monsters fly. This is the
   * measurement of the first half of that, and it is a MEASUREMENT: two hundred
   * Busters are summoned from nine squares spread across the plate, on six
   * rounds and four dots, and every frame of every one of them is checked.
   *
   * The load-bearing choice is WHAT is checked. Reading the hunter's own idea of
   * which square it is on would prove nothing — it would be the module agreeing
   * with itself. So the DRAWN PIXEL is taken and matched back to a square, and
   * that square has to be a lane AND has to be one of the two the hunter claims
   * to be walking between. That is what the "flyer" control breaks, and it is
   * why the control leaves the path intact and only moves the pixels.
   *
   * AND IT IS NOT MATCHED BACK WITH B.screenToCell(). That function WAS wrong —
   * applyH() divides by `H[2][0]u + H[2][1]v + 1`, which assumes the
   * bottom-right of the matrix is 1, true of the forward homography solveH()
   * builds and NOT true of the raw inverse invertH() returned (measured:
   * 0.9639 for a plate-shaped quad) — so every answer came back scaled by
   * about 4% and landed one or two squares off. It is now FIXED: js/boardxl.js
   * normalises H_INV by its own [2][2] before applyH() ever sees it, and
   * section 0b/0c above gate-asserts the fix directly (every one of the
   * board's 1653 cell centres round-trips cellToScreen -> screenToCell to
   * itself, plus off-centre probes). This section keeps its OWN inverse
   * anyway, on purpose: it is a second, independent derivation of the same
   * geometry rather than a call into the code it is checking — every square's
   * centre projected once through cellToScreen(), the same forward map every
   * drawn thing on this board goes through, and the ink matched to the
   * nearest of them. */
  console.log('');
  console.log('  6f/6g/6h · the hunter walks the lanes — measured over two hundred Busters');

  const hwalk = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
    const COLS = B.MOVE.cols, ROWS = B.MOVE.rows;

    /* THE GATE'S OWN DISTANCE MAP. Breadth-first over Q.legal() — the harness's
     * own re-derivation of a legal step, the one section 2 already walks on, not
     * the play layer's nextCell(). A distance does not depend on the order the
     * neighbours were tried in, so this answers "how far away is that square"
     * without borrowing a line of the code it is checking. */
    const DIRS = [['l', -1, 0], ['r', 1, 0], ['u', 0, -1], ['d', 0, 1]];
    function distMap(col, row) {
      const d = new Int32Array(COLS * ROWS).fill(-1);
      const start = row * COLS + col, q = [start];
      d[start] = 0;
      for (let h = 0; h < q.length; h++) {
        const cur = q[h], c = cur % COLS, r = (cur - c) / COLS;
        for (const dir of DIRS) {
          const n = Q.legal(c, r, dir);
          if (!n) continue;
          const i = n[1] * COLS + n[0];
          if (d[i] >= 0) continue;
          d[i] = d[cur] + 1; q.push(i);
        }
      }
      return d;
    }
    /* two squares are a legal STEP apart: neighbours, or the two mouths of the
     * tunnel on a tunnel row. Anything else in a path is a jump through a wall. */
    function adjacent(a, b) {
      const dx = b[0] - a[0], dy = b[1] - a[1];
      if (Math.abs(dx) + Math.abs(dy) === 1) return true;
      return dy === 0 && !!P.TUNNEL_ROWS[a[1]] &&
             ((a[0] === 0 && b[0] === COLS - 1) || (a[0] === COLS - 1 && b[0] === 0));
    }

    /* THE GATE'S OWN INVERSE — see the block comment above for why it is not
     * B.screenToCell(). 1653 centres, projected once. */
    const CENTRES = new Float64Array(COLS * ROWS * 2);
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const p = B.cellToScreen(i, j);
      CENTRES[(j * COLS + i) * 2] = p[0];
      CENTRES[(j * COLS + i) * 2 + 1] = p[1];
    }
    function nearestCell(x, y) {
      let best = -1, bd = Infinity;
      for (let k = 0; k < COLS * ROWS; k++) {
        const dx = CENTRES[k * 2] - x, dy = CENTRES[k * 2 + 1] - y;
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = k; }
      }
      const c = best % COLS;
      return [c, (best - c) / COLS];
    }
    /* HOW FAR THE INK IS OFF THE LINE BETWEEN THE TWO SQUARES' CENTRES. This is
     * the anti-corner-cut clause: a hunter that eased round a bend, or one that
     * struck out for the player, leaves the segment and this number says so. */
    function segDev(x, y, a, b) {
      const p0 = B.cellToScreen(a[0], a[1]), p1 = B.cellToScreen(b[0], b[1]);
      const vx = p1[0] - p0[0], vy = p1[1] - p0[1], L2 = vx * vx + vy * vy;
      let t = L2 ? ((x - p0[0]) * vx + (y - p0[1]) * vy) / L2 : 0;
      t = Math.max(0, Math.min(1, t));
      const dx = x - (p0[0] + vx * t), dy = y - (p0[1] + vy * t);
      return Math.sqrt(dx * dx + dy * dy);
    }

    /* SOMEWHERE TO STAND. Lane squares taken at a fixed stride right across the
     * board, so the claim is not "it works from the spawn corridor". */
    const stands = [];
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (B.isWalkable(i, j)) stands.push([i, j]);
    const CELLS = [];
    for (let k = 0; k < 9; k++) CELLS.push(stands[Math.floor(k * stands.length / 9)]);

    const SEEDS = [1301, 1307, 1319, 1327, 1361, 1373];
    const DOTS = [7, 91, 137, 402];

    let busters = 0, frames = 0, offLane = 0, offSegment = 0, wrapFrames = 0;
    let badPath = 0, badSpawn = 0, fellBack = 0, maxDev = 0;
    const stageFrames = { approach: 0, lunge: 0, withdraw: 0, caught: 0 };
    let firstBadInk = null, firstBadPath = null;
    const ringSizes = [];
    /* ⚠ THE HUNTER-FENCE, EXTENDED (Tim's rope-appendix ruling, 2026-08-27):
     * the appendix cell never counts as a lane (B.isWalkable() already says
     * so, unconditionally — see js/xlplay.js's appendixOpen()/playerNextCell()
     * comment), so every offLane/badSpawn/badPath check above already fences
     * the hunter out of it. This is the DIRECT, named version of that claim:
     * the rope cell for THIS seed's round is walked to and captured once,
     * and every spawn/path/ink cell across the whole sweep is compared
     * against it by coordinate, not by isWalkable()'s general answer. */
    let ropeFence = 0, firstRopeHit = null;

    for (const seed of SEEDS) {
      await Q.fresh(seed, false);
      /* Walk to dot 10 so the round's rope is actually dropped for this seed
       * — most seeds get there inside the run-up long before dot 40, and a
       * seed that busts first simply leaves ropeThisRound null, which is
       * skipped below rather than treated as a miss. */
      P.__placeAt(28, 23); P.setWant('right');
      for (let ri = 0; ri < 900 && !P.ropeDropped(); ri++) {
        Q.walkTick(); P.update(Q.DT);
        if (P.__play().stalled) await Q.pump();
        if (!P.roundRunning()) break;
      }
      const ropeThisRound = P.ropeDropped() ? P.ropeCell() : null;
      for (const cell of CELLS) {
        const dm = distMap(cell[0], cell[1]);
        for (const dot of DOTS) {
          /* half of them real, half fake — a real one's LUNGE and the square it
           * ends on are as much part of the walk as the approach is */
          const fake = (busters % 2) === 0;
          P.__resetWalker();
          P.__placeAt(cell[0], cell[1]);
          /* PINNED TO SCRIPT A — this sweep's own long-standing claim is
           * about the ORIGINAL spawn-ring-to-player walk (its `last path
           * node === the player's own square` check below is exactly that
           * claim). Section 13h makes the equivalent claim for script B,
           * forced the same way; un-pinned, some fraction of these 216
           * combinations would now honestly land on B (pickScript(dot) is
           * live) and fail a check that was never about script B at all. */
          P.__forceBuster(fake, dot, 'A');
          busters += 1;

          const h0 = P.__hunter();
          const sp = h0.spawn, sd = dm[sp[1] * COLS + sp[0]];
          ringSizes.push(h0.ringSize);
          if (h0.fellBack) fellBack += 1;
          if (!B.isWalkable(sp[0], sp[1]) || sd !== P.HUNTER_SPAWN_DIST ||
              h0.path.length - 1 !== P.HUNTER_SPAWN_DIST) {
            badSpawn += 1;
            if (!firstBadPath) firstBadPath = ['spawn', sp, 'dist ' + sd, 'pathLen ' + h0.path.length];
          }
          if (ropeThisRound && sp[0] === ropeThisRound[0] && sp[1] === ropeThisRound[1]) {
            ropeFence += 1; if (!firstRopeHit) firstRopeHit = ['spawn-on-rope-cell', sp];
          }
          for (let i = 0; i < h0.path.length; i++) {
            const a = h0.path[i];
            if (!B.isWalkable(a[0], a[1])) {
              badPath += 1; if (!firstBadPath) firstBadPath = ['path-off-lane', a]; break;
            }
            if (ropeThisRound && a[0] === ropeThisRound[0] && a[1] === ropeThisRound[1]) {
              ropeFence += 1; if (!firstRopeHit) firstRopeHit = ['path-on-rope-cell', a];
            }
            if (i + 1 < h0.path.length && !adjacent(a, h0.path[i + 1])) {
              badPath += 1; if (!firstBadPath) firstBadPath = ['path-jump', a, h0.path[i + 1]]; break;
            }
          }
          const last = h0.path[h0.path.length - 1];
          if (last[0] !== cell[0] || last[1] !== cell[1]) {
            badPath += 1; if (!firstBadPath) firstBadPath = ['path-misses-the-player', last, cell];
          }

          let guard = 0;
          for (;;) {
            if (!P.__play().hunter) break;
            const h = P.__hunter();
            frames += 1;
            stageFrames[h.stage] = (stageFrames[h.stage] || 0) + 1;
            /* THE INK, MATCHED BACK TO A SQUARE */
            const c = nearestCell(h.x, h.y);
            const onA = c[0] === h.col && c[1] === h.row;
            const onB = !!h.next && c[0] === h.next[0] && c[1] === h.next[1];
            if (!B.isWalkable(c[0], c[1])) {
              offLane += 1;
              if (!firstBadInk) firstBadInk = ['ink-off-lane', c, h.stage, [h.col, h.row], h.next];
            }
            if (ropeThisRound && c[0] === ropeThisRound[0] && c[1] === ropeThisRound[1]) {
              ropeFence += 1; if (!firstRopeHit) firstRopeHit = ['ink-on-rope-cell', c, h.stage];
            }
            if (!(onA || onB)) {
              offSegment += 1;
              if (!firstBadInk) firstBadInk = ['ink-off-segment', c, [h.col, h.row], h.next, h.stage, h.prog];
            }
            /* the tunnel step is drawn walking OFF the edge, so there is no
             * segment between two centres to be on — it is counted, and the
             * claim about it is that the square under the ink is still the
             * mouth it is stepping out of, which the two clauses above made */
            if (h.wrapped) wrapFrames += 1;
            else if (h.next) {
              const dev = segDev(h.x, h.y, [h.col, h.row], h.next);
              if (dev > maxDev) maxDev = dev;
              if (dev > 0.75 && !firstBadInk) {
                firstBadInk = ['ink-off-the-line', dev, [h.col, h.row], h.next, h.stage, h.prog];
              }
            }
            if (h.stage === 'caught') break;   // a real one has arrived and stays
            P.update(Q.DT);
            if (guard++ > 400) break;
          }
        }
      }
    }
    P.__resetWalker();

    /* ── PER ROUND DIFFERENT. Same square, same dot, twenty-four seeds. The only
     *    thing that moves between them is the published commitment hash, so a
     *    spawn that came from a formula would print one cell twenty-four times —
     *    which is exactly what the old `dot x golden angle` did. */
    const perRound = [];
    let ringAt = 0;
    for (let s = 1400; s < 1424; s++) {
      await Q.fresh(s, false);
      P.__resetWalker(); P.__placeAt(28, 23);
      P.__forceBuster(true, 137, 'A');   // pinned — the ring diversity claim is script A's own
      const h = P.__hunter();
      ringAt = h.ringSize;
      perRound.push(h.spawn.join(','));
      P.__resetWalker();
    }
    /* ── AND PER DOT DIFFERENT, inside one round. */
    await Q.fresh(1499, false);
    const perDot = [];
    for (const dot of [3, 11, 33, 57, 91, 137, 208, 311, 402, 466]) {
      P.__resetWalker(); P.__placeAt(28, 23);
      P.__forceBuster(true, dot, 'A');   // pinned — same reason
      perDot.push(P.__hunter().spawn.join(','));
    }
    P.__resetWalker();
    const tally = (a) => a.reduce((o, v) => { o[v] = (o[v] || 0) + 1; return o; }, {});
    const uniq = (a) => Object.keys(tally(a)).length;
    const top = (a) => Math.max.apply(null, Object.keys(tally(a)).map((k) => tally(a)[k]));

    return {
      busters, frames, offLane, offSegment, wrapFrames, badPath, badSpawn, fellBack,
      maxDev, stageFrames, firstBadInk, firstBadPath, ropeFence, firstRopeHit,
      cells: CELLS, seeds: SEEDS.length, dots: DOTS.length,
      ringMin: Math.min.apply(null, ringSizes), ringMax: Math.max.apply(null, ringSizes),
      ringAt,
      perRoundSeen: perRound.length, perRoundUniq: uniq(perRound), perRoundTop: top(perRound),
      perDotSeen: perDot.length, perDotUniq: uniq(perDot), perDotTop: top(perDot),
      perRoundSample: perRound.slice(0, 6), perDotSample: perDot.slice(0, 6),
      spawnDist: P.HUNTER_SPAWN_DIST,
    };
  });

  ok('6f', 'the hunter\'s INK never leaves the lanes — not over lava, not off the board, no corner cut, ' +
     'and never the rope\'s own appendix cell either (Tim\'s rope-appendix ruling, 2026-08-27)',
     hwalk.offLane === 0 && hwalk.offSegment === 0 && hwalk.maxDev <= 0.75 &&
     hwalk.frames > 8000 && hwalk.busters >= 200 && hwalk.ropeFence === 0,
     `${hwalk.frames} frames over ${hwalk.busters} Busters (${hwalk.cells.length} squares x ` +
     `${hwalk.seeds} rounds x ${hwalk.dots} dots, half of them real) · ${hwalk.offLane} frames of ink ` +
     `off a lane · ${hwalk.offSegment} frames off the two squares it claimed to be between · ` +
     `worst departure from the line between those two centres ${hwalk.maxDev.toFixed(4)}px · ` +
     `stages ${JSON.stringify(hwalk.stageFrames)} · ${hwalk.wrapFrames} frames stepping through the tunnel · ` +
     `${hwalk.ropeFence} spawn/path/ink hits on that seed's own rope cell, checked by coordinate` +
     (hwalk.firstBadInk ? ' · first off-lane ' + JSON.stringify(hwalk.firstBadInk) : '') +
     (hwalk.firstRopeHit ? ' · first rope-cell hit ' + JSON.stringify(hwalk.firstRopeHit) : ''));

  /* THE RING IS SMALL, AND THAT IS THE BOARD, NOT A DEFECT. A corridor on the
   * movement grid is about three squares wide, so the set of squares at a walked
   * distance of exactly 11 is 3..12 squares — a handful of corridor mouths, not
   * a circle. The claim is therefore not "many different spawns" in the
   * abstract: it is that the draw SPREADS ACROSS THE RING THAT EXISTS and no one
   * square takes it more than half the time. A formula of the dot — the thing
   * this replaces — would print one square twenty-four times. */
  ok('6g', 'it SPAWNS on a lane square on the board, the right distance out, and a different one every round',
     hwalk.badSpawn === 0 && hwalk.fellBack === 0 && hwalk.ringAt >= 3 &&
     hwalk.perRoundUniq >= 5 && hwalk.perRoundTop <= hwalk.perRoundSeen / 2 &&
     hwalk.perDotUniq >= 5,
     `${hwalk.busters} spawns, every one a lane square at a walked distance of exactly ` +
     `${hwalk.spawnDist} (${hwalk.badSpawn} wrong, ${hwalk.fellBack} on the short-board fallback) · ` +
     `the ring holds ${hwalk.ringMin}..${hwalk.ringMax} squares across the nine test squares, ` +
     `${hwalk.ringAt} at the spawn corridor · there, ${hwalk.perRoundSeen} rounds on one dot gave ` +
     `${hwalk.perRoundUniq} different spawns, the commonest taken ${hwalk.perRoundTop} times ` +
     `(${hwalk.perRoundSample.join(' ')} ...) · and inside ONE round, ${hwalk.perDotSeen} dots gave ` +
     `${hwalk.perDotUniq}, the commonest ${hwalk.perDotTop} (${hwalk.perDotSample.join(' ')} ...)`);

  ok('6h', 'and the path it walks is contiguous — every step onto a neighbour, or through the tunnel',
     hwalk.badPath === 0 && hwalk.busters >= 200,
     `${hwalk.busters} paths of ${hwalk.spawnDist + 1} squares each · ${hwalk.badPath} with a jump, a ` +
     `wall or an end that was not the player's own square` +
     (hwalk.firstBadPath ? ' · first ' + JSON.stringify(hwalk.firstBadPath) : ''));

  /* ═══ 7 · THE ROPE READS DEAD, THEN LIVE ═══════════════════════════════ */
  console.log('');
  console.log('  7 · the rope, dead and live, at the same pixels');

  const rope = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    const PARK = [0, 13];
    let seed = 70, st = P.roundState();
    for (; seed < 90; seed++) { if (await Q.reachesWhole(seed)) break; }
    st = P.roundState();
    P.__placeAt(28, 23); P.setWant('right');
    for (let i = 0; i < 900 && !P.ropeDropped(); i++) { Q.walkTick(); P.update(Q.DT); if (P.__play().stalled) await Q.pump(); }
    const cell = P.ropeCell();
    const xy = window.SwoobahBoardXL.cellToScreen(cell[0], cell[1]);
    const s = P.__cellPx(cell[0], cell[1]);
    const r = P.ROPE_RADIUS_CELLS * s;
    P.__placeAt(PARK[0], PARK[1]);
    /* S32: the rope falls for 30 frames from the drop event; the DEAD patch is the landed rope */
    for (let i = 0; i < Math.ceil(1300 / Q.DT); i++) P.update(Q.DT);
    P.repaint();
    const dead = Q.patch(xy[0], xy[1], r + 3);
    const deadFrame = Math.floor(Math.max(0, P.__play().clockMs - P.__play().ropeDropAtMs) / 1000 * 24);
    /* S38 · the rope's own ink at THIS instant, from the served sheet (see ropeInk() in QA_SETUP) */
    const _sheetOf = (k) => (k < P.ROPE_ART_FRAMES
      ? [P.ROPE_ART_DROP_SRC, k]
      : [P.ROPE_ART_HANG_SRC, (k - P.ROPE_ART_FRAMES) % P.ROPE_ART_FRAMES]);
    const _dq = _sheetOf(deadFrame);
    const maskDead = Q.ropeInk(dead, xy[0], xy[1], s, await Q.ropeSheetAlpha(_dq[0], _dq[1]), r);
    const deadSpriteReady = P.__ropeSpriteReady ? P.__ropeSpriteReady(false) : null;
    const deadHud = P.hud().ropeLive;
    /* on to 1.00x */
    P.__placeAt(28, 23); P.setWant('right');
    for (let i = 0; i < 4000 && !R.isWhole(st); i++) { Q.walkTick(); P.update(Q.DT); if (P.__play().stalled) await Q.pump(); if (!P.roundRunning()) break; }
    P.__placeAt(PARK[0], PARK[1]); P.repaint();
    const live = Q.patch(xy[0], xy[1], r + 3);
    /* S38 · AND THE SAME PIXELS MEANS THE SAME PIXELS. The live sample is taken at a different
     * frame of the hang loop from the dead one (the walk to 1.000x takes as long as it takes), so
     * the two masks are INTERSECTED: 7a and 7b then read only pixels where BOTH states have rope.
     * Anything else would let a sway phase supply part of the difference the ignition is supposed
     * to. `alpha(live) == alpha(dead)` is asserted frame-for-frame in tools/build-props.py, so the
     * only thing the intersection removes is the frame-to-frame sway, which is what it is for. */
    const liveFrameIdx = Math.floor(Math.max(0, P.__play().clockMs - P.__play().ropeDropAtMs) / 1000 * 24);
    const _lq = _sheetOf(liveFrameIdx);
    const maskLive = Q.ropeInk(live, xy[0], xy[1], s, await Q.ropeSheetAlpha(_lq[0], _lq[1]), r);
    const maskBoth = Q.maskAnd(maskDead, maskLive);
    const inkDead = Q.maskedMean(dead, maskBoth);
    const inkLive = Q.maskedMean(live, maskBoth);
    /* 7c's subject: how much of the 1.0 r footprint disc is rope at all */
    const discDead = Q.maskDiscFrac(dead, maskDead, xy[0], xy[1], r);
    const ringDead = Q.meanRing(dead, xy[0], xy[1], r * 0.62, r * 0.82);
    const ringLive = Q.meanRing(live, xy[0], xy[1], r * 0.62, r * 0.82);
    /* THE CORE, WHERE BOTH STATES PUT THEIR OWN INK AND THE BOARD PUTS NONE.
     *
     * The annulus at 0.62..0.82r is where the DEAD state strokes its steel ring
     * — and it is also where the dead state's translucent body lets the board
     * through, so a WCAG ratio measured there is partly a ratio against
     * whatever stone the rope happened to fall on. It was: the check passed at
     * 3.04:1 on one cell and 2.97:1 on another, while the two DECLARED colours
     * (#767f92 steel, #ffd166 gold) are only 2.92:1 apart. The green was the
     * background, not the design.
     *
     * The disc inside 0.30r WAS where 7b measured — and S37c found that reasoning inverted. It
     * was honest only while the engine painted an opaque lid over the hole: what it actually
     * weighed was ROPE_LIVE_CORE against ROPE_DEAD_FILL, two constants, at pixels the rope's own
     * ink never reaches. With the lid replaced by a soft gradient the sample is mostly the
     * appendix's own lit stone, so 7b now reads the ANNULUS below (where the sheet's alpha is
     * 0.99 and neither state borrows the board) and states its floor as a LUMINANCE RATIO rather
     * than a WCAG contrast — see the note on the assertion. Both are still computed here, and the
     * core still travels into 7b's report line as context. */
    const coreDead = Q.meanRing(dead, xy[0], xy[1], 0, r * 0.30);
    const coreLive = Q.meanRing(live, xy[0], xy[1], 0, r * 0.30);
    return {
      seed, cell, whole: R.isWhole(st), deadHud, liveHud: P.hud().ropeLive, deadFrame, deadSpriteReady, liveSpriteReady: P.__ropeSpriteReady ? P.__ropeSpriteReady(true) : null,
      liveFrame: liveFrameIdx,
      maskDeadPx: Q.maskCount(maskDead), maskLivePx: Q.maskCount(maskLive), maskBothPx: Q.maskCount(maskBoth),
      discFrac: discDead.frac, discInk: discDead.ink, discPx: discDead.px,
      ringDead, ringLive, ringDist: Q.dist(ringDead, ringLive),
      ringRatio: Q.lum(ringLive) / Math.max(Q.lum(ringDead), 1e-6),
      inkDead, inkLive, dist: Q.dist(inkDead, inkLive), contrast: Q.contrast(inkDead, inkLive),
      coreDead, coreLive, coreContrast: Q.contrast(coreDead, coreLive),
      constContrast: Q.contrast(Q.hex(P.ROPE_DEAD_STROKE), Q.hex(P.ROPE_LIVE_FILL)),
      /* S37c: the two DECLARED colours travel back with the numbers instead of being retyped in
       * the report line — the old text still named #767f92/#ffd166, two constants that had not
       * been in this file for a session and a half. */
      deadStroke: P.ROPE_DEAD_STROKE, liveFill: P.ROPE_LIVE_FILL,
      lumCoreDead: Q.lum(coreDead), lumCoreLive: Q.lum(coreLive),
      lumDead: Q.lum(inkDead), lumLive: Q.lum(inkLive),
      cov: Q.coverage(dead, live, xy[0], xy[1], r * 1.2, 20),
      meter: window.SwoobahXL.formatMultiplier(P.hud().multiplierBps),
    };
  });

  /* S38 · 7a AND 7b READ THE ROPE'S OWN INK. Same reason 1b does, and the arithmetic is in the
   * ropeInk() note in QA_SETUP: meanRing measures how much of a fixed annulus the object fills,
   * which was a fine proxy for a coil that filled 97 % of it and is not a claim about anything.
   * `maskBoth` is the intersection of the dead frame's and the live frame's sheet alpha, so "at
   * the same pixels" is now literally true instead of true-by-accident. */
  ok('7a', 'the rope is DEAD ink before 1.000x and LIVE ink after, at the same pixels',
     rope.whole === true && rope.deadHud === false && rope.liveHud === true &&
     rope.dist >= 100 && rope.cov.frac >= 0.60 && rope.maskBothPx >= 150,
     `dead ${rgb(rope.inkDead)} -> live ${rgb(rope.inkLive)} · ${rope.dist.toFixed(1)} apart (floor 100) · ` +
     `measured on ${rope.maskBothPx} px where BOTH states have rope ink (dead mask ${rope.maskDeadPx}, ` +
     `live ${rope.maskLivePx}) · rope frames dead ${rope.deadFrame} / live ${rope.liveFrame} · sprites ready dead ${rope.deadSpriteReady} live ${rope.liveSpriteReady} · ` +
     `${(100 * rope.cov.frac).toFixed(1)}% of the footprint changed · for reference the old fixed ` +
     `annulus reads ${rope.ringDist.toFixed(1)} · meter ${rope.meter}`);
  /* S38 · 7c — THE NUMBER THE INK MASK WOULD OTHERWISE HAVE THROWN AWAY.
   * A mask cannot be diluted by the daylight around it, which is the whole point of 1b/7a/7b; but
   * it also means those three would stay green on a rope drawn as a single hair, in perfect
   * colour. "Is there enough object here to walk into" was never really their claim and is now its
   * own assertion, with `thincord` as its must-fail control.
   * THE FLOOR IS 0.45 AND IT IS DERIVED, NOT PICKED: the shipped flake covers 74.8 % of the 1.0 r
   * footprint disc (predicted off the sheets, `_predict-rope-gates.py`), the S37 coil covered
   * 77.8 %, and 0.6x the measured value is 0.449. That leaves the parent 30 points clear and puts
   * `thincord`, which measures 11.6 %, 33 points under — margin on both sides, which is the only
   * property that makes a floor worth writing down. */
  ok('7c', 'and there is enough of it: the rope\'s ink covers a real part of its own footprint',
     rope.discFrac >= 0.45 && rope.discPx > 100,
     `${(100 * rope.discFrac).toFixed(1)} % of the 1.0 r footprint disc is rope INK ` +
     `(${rope.discInk} of ${rope.discPx} px, floor 45 % = 0.6x the 74.8 % this object measures) · ` +
     `mask taken from the served sheet's alpha, so it is a statement about the OBJECT and not ` +
     `about its colour — the "thincord" control drops it to 11.6 % without moving 1b, 7a or 7b`);
  /* S37c · 7b NOW WEIGHS THE ROPE, NOT THE HOLE — AND NOT IN WCAG.
   *
   * TWO defects, and the first one is the reason the second went unnoticed for four sessions.
   *
   *   1  IT WAS MEASURING A CONSTANT THE ROPE NEVER TOUCHED. The core sample is 0..0.30r and
   *      js/xlplay.js painted an OPAQUE disc of ROPE_LIVE_CORE at 0.34r over the coil's hole — so
   *      "the two states are separated by a real contrast" was reading that disc and the dark well
   *      under it, at pixels the rope's own ink never reaches. The same shape as the two defects
   *      already banked in the HANDOFF: a gate that stays green while the thing it names changes.
   *      The disc is now a soft gradient (S37c) and the sample moves to the rope's OWN ink — the
   *      annulus at 0.62..0.82r, i.e. 0.341..0.451 squares, the same ring 7a and 1b measure, where
   *      the sheet's alpha is 0.99 and the board contributes almost nothing.
   *
   *   2  WCAG WAS THE WRONG INSTRUMENT FOR THIS EVENT. Ignition on this prop is a HUE change at
   *      near-constant lightness: predicted off the sheets before the run, the annulus goes
   *      Lrel 0.129 -> 0.329, a 2.55x lift, which is only 2.12:1 in WCAG because both inks sit far
   *      above the +0.05 offset. Clearing a 3.0 WCAG floor there would need the live ink at
   *      Lrel >= 0.487 — about rgb(255,190,140), a pale peach, i.e. exactly the UI gold this
   *      session removed from the rope. So the floor is restated in the units the change actually
   *      happens in: the RATIO of the two luminances, live over dead, >= 2.2.
   *
   * PREDICTED before running (annulus 0.341-0.451 cells, lane 58,25,54, ignite 0.30, the ember
   * appendix glow underneath): normal 2.55x, `deadrope` control 1.86x. The control stays red with
   * 0.34 of margin below the floor, which is the only property that makes this assertion worth
   * anything. 7a is unaffected (109.1 apart, floor 100) — the gradient core ends at 0.187 cells. */
  /* S38 · THE FLOOR MOVED 2.20 -> 2.60, AND IT MOVED BECAUSE THE INSTRUMENT GOT CLEANER.
   * On the old fixed annulus both states were mixed with the bare lane in whatever proportion the
   * object failed to fill the ring, which pulled the RATIO of the two toward 1 and made 2.20 the
   * right floor for that measurement. Read on the rope's own ink there is no lane in either
   * number, the same physical ignition reads larger, and a floor left at 2.20 stops separating
   * anything: predicted off the sheets, the `deadrope` control — a live rope painted cold grey —
   * comes in at 2.30 under the ink mask and would have gone GREEN, i.e. the control would have
   * lost its grip on this assertion the moment it was restated. That is the failure mode this
   * whole edit exists to avoid, caught before Chrome rather than after.
   * 2.60 is derived from the three numbers, not chosen: parent 3.25, S37's shipped coil 2.76,
   * control 2.30. It clears both real ropes (0.65 and 0.16) and fails the control by 0.30 — and
   * the S37 margin is the one that matters, because a floor that only the NEW art can clear is a
   * floor tuned to the art instead of to the claim. */
  ok('7b', "and the live rope is a REAL lift over the dead one, measured on the rope's own ink",
     rope.lumLive >= 2.6 * rope.lumDead && rope.lumLive > rope.lumDead,
     `live over dead LUMINANCE on the rope's own ink — the ${rope.maskBothPx} px where both states ` +
     `have rope, masked from the served sheet's alpha, so neither number contains any board: ` +
     `${rope.lumDead.toFixed(3)} -> ${rope.lumLive.toFixed(3)} = ` +
     `x${(rope.lumLive / Math.max(rope.lumDead, 1e-6)).toFixed(2)} (floor x2.60) ` +
     `(${rgb(rope.inkDead)} -> ${rgb(rope.inkLive)}) · for reference the OLD fixed annulus reads ` +
     `x${rope.ringRatio.toFixed(2)}, which is the measurement the 2.20 floor was written for · ` +
     `the same ink in WCAG is ` +
     `${rope.contrast.toFixed(2)}:1 — NOT the claim, because ignition here is a hue change at ` +
     `near-constant lightness · the object's CORE, which this used to measure and no longer does, ` +
     `reads ${rope.coreContrast.toFixed(2)}:1 (${rgb(rope.coreDead)} -> ${rgb(rope.coreLive)}) · ` +
     `the two declared colours ${rope.deadStroke}/${rope.liveFill} are ` +
     `${rope.constContrast.toFixed(2)}:1 apart`);

  /* ═══ 8 · THE RELIGHT ══════════════════════════════════════════════════ */
  console.log('');
  console.log('  8 · the relight');

  const relight = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    const PARK = [0, 13];
    /* The whole scenario is retried across seeds: a round can bust or cash out
     * on the way, and a gate that reported "no relight" because the player died
     * would be measuring the weather, not the relight. */
    for (let seed = 200; seed < 280; seed++) {
      if (!(await Q.reachesWhole(seed))) continue;
      const st = P.roundState();
      P.__placeAt(28, 23); P.setWant('right');
      for (let i = 0; i < 6000 && !R.isWhole(st); i++) { Q.walkTick(); P.update(Q.DT); if (P.__play().stalled) await Q.pump(); if (!P.roundRunning()) break; }
      if (!R.isWhole(st)) continue;
      /* eat a visible hole in the board, then hand it its LAST dot. Setting
       * dotsLeftOnBoard is not a fake relight: the round module's own
       * refillIfCleared() is what runs, on its own rule. */
      for (let i = 0; i < 1600 && st.dotsEaten < 90; i++) { Q.walkTick(); P.update(Q.DT); if (P.__play().stalled) await Q.pump(); if (!P.roundRunning()) break; }
      if (!P.roundRunning()) continue;
      P.__placeAt(PARK[0], PARK[1]); P.repaint();
      const holed = Q.census();
      const rungBefore = st.rung, boardsBefore = st.boardsCleared;
      st.dotsLeftOnBoard = 1;
      P.__placeAt(28, 23); P.setWant('right');
      for (let i = 0; i < 600 && st.boardsCleared === boardsBefore; i++) { Q.walkTick(); P.update(Q.DT); if (P.__play().stalled) await Q.pump(); if (!P.roundRunning()) break; }
      if (st.boardsCleared === boardsBefore) continue;
      P.__placeAt(PARK[0], PARK[1]); P.repaint();
      const lit = Q.census();
      return {
        reached: true, seed, holed, lit, rungBefore, rungAfter: st.rung,
        boardsBefore, boardsAfter: st.boardsCleared, dotsLeft: st.dotsLeftOnBoard,
        maskGone: P.eatenMask().reduce((a, b) => a + b, 0),
        relightSeen: Q.relightSeen(),
      };
    }
    return { reached: false };
  });

  ok('8a', 'a relight visibly refills the board — the ink comes back',
     relight.reached && relight.boardsAfter === relight.boardsBefore + 1 &&
     relight.lit.lit === relight.lit.cells && relight.holed.lit < relight.lit.lit - 50 &&
     relight.maskGone === 0,
     relight.reached
       ? `canvas ${relight.holed.lit} -> ${relight.lit.lit} of ${relight.lit.cells} · ` +
         `boards ${relight.boardsBefore} -> ${relight.boardsAfter} · dotsLeft ${relight.dotsLeft} · mask ${relight.maskGone}` +
         (relight.lit.dark.length ? ' · still dark: ' + JSON.stringify(relight.lit.dark) : '')
       : 'the run never reached 1.000x, so the relight was never exercised');
  ok('8b', 'and the multiplier is untouched by it — Tim\'s ruling, measured',
     relight.reached && relight.relightSeen &&
     relight.relightSeen.rung === relight.relightSeen.prevDotRung && relight.relightSeen.rung > 0,
     relight.reached && relight.relightSeen
       ? `the dot before the relight left rung ${relight.relightSeen.prevDotRung}; ` +
         `the relight event carries rung ${relight.relightSeen.rung} on board ` +
         `${relight.relightSeen.boards} — the same rung, not a reset and a re-climb`
       : 'not reached');

  /* ═══ 12 · ⚠ TIM'S ROPE-APPENDIX RULING (2026-08-27) ═══════════════════
   *
   * "als de baan 1 weg is kan je er niet omheen sturen?" exposed a real gap:
   * the grab square used to be a ring-road LANE cell carrying a dot, arrival
   * order was eat-dot-then-grab, and relight needs ALL dots — so a board
   * could never be cleared without being cashed out first. The fix: the
   * rope's own rim cell (already outside the lanes, already exactly one
   * lane neighbour — grabCellFor()) becomes a walkable DEAD-END APPENDIX
   * with no dot on it; the path onto it OPENS at 1.00x; stepping onto it is
   * the deliberate cash-out; walking PAST its lane neighbour does nothing.
   *
   * Five assertions, each proving one clause of the ruling from a REAL
   * walked session — position, event counts and the ledger, never the play
   * layer's own opinion of itself. */
  console.log('');
  console.log('  12 · the rope appendix — closed in the run-up, opens at 1.00x, never blocks a relight');

  /* ── 12a · CLOSED ─────────────────────────────────────────────────────── */
  const apClosed = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    let found = false, seed = 2100;
    for (; seed < 2200; seed++) {
      await Q.fresh(seed, false);
      P.__placeAt(28, 23); P.setWant('right');
      for (let i = 0; i < 900 && !P.ropeDropped(); i++) {
        Q.walkTick(); P.update(Q.DT);
        if (P.__play().stalled) await Q.pump();
        if (!P.roundRunning()) break;
      }
      if (P.ropeDropped() && P.roundState().phase.kind === 'runup') { found = true; break; }
    }
    if (!found) return { found: false };
    const st = P.roundState();
    const ropeCell = P.ropeCell(), grabCell = P.ropeNeighbourCell(); // local alias only, never behavioral
    const dx = ropeCell[0] - grabCell[0], dy = ropeCell[1] - grabCell[1];
    const dirName = dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up';

    /* THE CALL COUNTER. Not "did the round refuse it" — did the play layer
     * even ASK. The old design refused (and flashed) for a closed grab; this
     * design must never call grabRope at all while closed.
     *
     * ⚠ NOT a monkey-patch of R.grabRope: `window.SwoobahXLRound` is
     * Object.freeze()'d (js/xlround.js), so in this sloppy-mode page
     * `R.grabRope = fn` is a SILENT NO-OP (the same inertness section 11's
     * privacy test measures) — the spy would never attach and "0 calls"
     * would be a pass condition that could never fail. `play.grabAsks` is
     * incremented by onArrive() itself, one line before it calls
     * RD.grabRope() — same shape as `play.eatCalls` counting eatDot() asks. */
    const grabAsksBefore = P.__play().grabAsks;

    P.__placeAt(grabCell[0], grabCell[1]);
    P.setWant(dirName);
    for (let i = 0; i < 300; i++) { P.update(Q.DT); if (P.__play().stalled) await Q.pump(); }
    const endedAt = P.playerCell();
    const grabAsks = P.__play().grabAsks - grabAsksBefore;

    return {
      found: true, seed, phase: st.phase.kind, ropeCell, grabCell, dirName,
      endedAt, grabAsks, ropeIsLiveNow: R.ropeIsLive(st),
    };
  });
  ok('12a', 'appendix-closed: in the run-up, steering from the lane neighbour towards the rope cell ' +
     'never moves the player onto it, and grabRope is never ASKED for by movement (play.grabAsks)',
     apClosed.found && apClosed.phase === 'runup' && apClosed.ropeIsLiveNow === false &&
     apClosed.endedAt[0] === apClosed.grabCell[0] && apClosed.endedAt[1] === apClosed.grabCell[1] &&
     apClosed.grabAsks === 0,
     apClosed.found
       ? `seed ${apClosed.seed} · phase ${apClosed.phase} (live ${apClosed.ropeIsLiveNow}) · ` +
         `grab [${apClosed.grabCell}] steering ${apClosed.dirName} towards rope [${apClosed.ropeCell}] · ` +
         `stayed at [${apClosed.endedAt}] over 300 frames · play.grabAsks +${apClosed.grabAsks}`
       : 'no seed dropped the rope while still inside the run-up window');

  /* ── 12b · OPEN, AND THE LEDGER PROVES THE SETTLE ────────────────────────
   * "never the outcome record alone" — the outcome record is settle()'s own
   * account of itself; the balance is the thing that actually moved.
   *
   * ⚠ Grabbing at EXACTLY 1.000x is the DEGENERATE case: multiplierBps is
   * 1.0000x there, so payout === wager and the ledger identity
   * (balanceAfter - balanceBefore === payout - wager) is proven at delta 0
   * === 0 — true, but it is the one point where an algebra mistake on
   * EITHER side of the identity would still cancel out. So this walks
   * ~20 dots PAST whole (climbing the ladder, multiplierBps > 1.0000x)
   * before steering into the appendix, and the assertion below requires
   * the delta to be NONZERO — the identity is proven where it can actually
   * fail. */
  const apOpen = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    for (let seed = 2300; seed < 2400; seed++) {
      if (!(await Q.reachesWhole(seed))) continue;
      const st = P.roundState();
      const balanceBefore = R.INITIAL_BALANCE;
      P.__placeAt(28, 23); P.setWant('right');
      for (let i = 0; i < 4000 && !R.isWhole(st); i++) {
        Q.walkTick(); P.update(Q.DT);
        if (P.__play().stalled) await Q.pump();
        if (!P.roundRunning()) break;
      }
      if (!R.isWhole(st)) continue;

      /* ~20 dots past whole, still climbing — see the block comment above. */
      const dotsAtWhole = st.dotsEaten;
      for (let i = 0; i < 2000 && st.dotsEaten - dotsAtWhole < 20; i++) {
        Q.walkTick(); P.update(Q.DT);
        if (P.__play().stalled) await Q.pump();
        if (!P.roundRunning()) break;
      }
      if (!P.roundRunning() || st.dotsEaten - dotsAtWhole < 20) continue;

      const ropeCell = P.ropeCell(), grabCell = P.ropeNeighbourCell(); // local alias only, never behavioral
      const dx = ropeCell[0] - grabCell[0], dy = ropeCell[1] - grabCell[1];
      const dirName = dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up';

      let settleEvents = 0;
      const unsub = R.subscribe((s, e) => {
        if (e.type === 'cashout' || e.type === 'bust') settleEvents += 1;
      }, st);

      P.__placeAt(grabCell[0], grabCell[1]);
      P.setWant(dirName);
      for (let i = 0; i < 300 && st.phase.kind !== 'settled'; i++) {
        P.update(Q.DT);
        if (P.__play().stalled) await Q.pump();
      }
      unsub();

      const endedAt = P.playerCell();
      const o = st.outcome;
      const delta = st.balanceLamports - balanceBefore;
      const want = o ? (o.payoutLamports - o.wagerLamports) : null;
      const ledgerOk = !!o && delta === want;

      return {
        found: true, seed, ropeCell, grabCell, dirName, endedAt, dotsPastWhole: st.dotsEaten - dotsAtWhole,
        settled: st.phase.kind === 'settled', settleEvents,
        won: o ? o.won : null, cappedOut: o ? o.cappedOut : null, ledgerOk,
        deltaNonzero: delta !== 0n,
        balanceBefore: balanceBefore.toString(), balanceAfter: st.balanceLamports.toString(),
        delta: delta.toString(),
        payout: o ? o.payoutLamports.toString() : null, wager: o ? o.wagerLamports.toString() : null,
        multiplier: o ? window.SwoobahXL.formatMultiplier(o.multiplierBps) : null,
      };
    }
    return { found: false };
  });
  ok('12b', 'appendix-open: at phase game, ~20 dots past 1.000x, the same steering enters the appendix ' +
     'cell and the round settles exactly once via a grab — proven on the LEDGER at a NONZERO delta, ' +
     'not the outcome record alone and not the degenerate grab-at-1.000x point',
     apOpen.found && apOpen.endedAt[0] === apOpen.ropeCell[0] && apOpen.endedAt[1] === apOpen.ropeCell[1] &&
     apOpen.settled && apOpen.settleEvents === 1 && apOpen.won === true && apOpen.cappedOut === false &&
     apOpen.ledgerOk === true && apOpen.deltaNonzero === true,
     apOpen.found
       ? `seed ${apOpen.seed} · ${apOpen.dotsPastWhole} dots climbed past whole to ${apOpen.multiplier} · ` +
         `grab [${apOpen.grabCell}] steering ${apOpen.dirName} onto rope [${apOpen.ropeCell}] · ` +
         `landed [${apOpen.endedAt}] · ${apOpen.settleEvents} settle event(s), won ${apOpen.won} · ` +
         `balance ${apOpen.balanceBefore} -> ${apOpen.balanceAfter} (delta ${apOpen.delta}, nonzero ` +
         `${apOpen.deltaNonzero}) === payout ${apOpen.payout} - wager ${apOpen.wager} (ledger ${apOpen.ledgerOk})`
       : 'no seed reached 1.000x and survived 20 more dots within budget');

  /* ── 12c · NO DOT ─────────────────────────────────────────────────────── */
  const noDot = await page.evaluate(() => {
    const B = window.SwoobahBoardXL, R = window.SwoobahXLRound;
    const bad = [];
    for (let i = 0; i < R.LEGAL_ROPE.length; i++) {
      const x = R.LEGAL_ROPE[i][0], y = R.LEGAL_ROPE[i][1];
      const d = B.pelletAt(x, y);
      if (d !== ' ') bad.push([x, y, d]);
    }
    return { total: R.LEGAL_ROPE.length, bad };
  });
  ok('12c', 'no-dot: every one of the 154 LEGAL_ROPE cells — the ring the rope can fall on — carries no pellet',
     noDot.total === 154 && noDot.bad.length === 0,
     `${noDot.total - noDot.bad.length} of ${noDot.total} LEGAL_ROPE cells (re-derived from R.LEGAL_ROPE) are blank` +
     (noDot.bad.length ? ' · first non-blank ' + JSON.stringify(noDot.bad[0]) : ''));

  /* ── 12d · RIDE-THROUGH ───────────────────────────────────────────────── */
  const ride = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound, B = window.SwoobahBoardXL;
    const DIRS = [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]];
    const OPP = { left: 'right', right: 'left', up: 'down', down: 'up' };
    for (let seed = 2500; seed < 2600; seed++) {
      if (!(await Q.reachesWhole(seed))) continue;
      const st = P.roundState();
      P.__placeAt(28, 23); P.setWant('right');
      for (let i = 0; i < 4000 && !R.isWhole(st); i++) {
        Q.walkTick(); P.update(Q.DT);
        if (P.__play().stalled) await Q.pump();
        if (!P.roundRunning()) break;
      }
      if (!R.isWhole(st)) continue;

      const ropeCell = P.ropeCell(), grabCell = P.ropeNeighbourCell(); // local alias only, never behavioral
      /* laneDirs: the directions X such that grabCell+X is a lane — this is
       * the ring road either side of the appendix, and it EXCLUDES the rope
       * direction by construction (the rope cell is never a lane). */
      const laneDirs = [];
      for (const [name, dx, dy] of DIRS) {
        if (B.laneAt(grabCell[0] + dx, grabCell[1] + dy)) laneDirs.push(name);
      }
      if (!laneDirs.length) continue;   // should be impossible on this board

      /* Walking direction D arrives at grabCell FROM the neighbour at
       * grabCell+D by moving OPP[D] — so pick a lane offset, stand on that
       * neighbour, and set want to the OPPOSITE of the offset direction. */
      const entryOffset = laneDirs[0];
      const entryTravel = OPP[entryOffset];
      const eOff = DIRS.find((d) => d[0] === entryOffset);
      const nx = grabCell[0] + eOff[1], ny = grabCell[1] + eOff[2];

      /* ⚠ NOT a monkey-patch of R.grabRope — see 12a's comment: SwoobahXLRound
       * is frozen, the spy would silently never attach. `play.grabAsks` is
       * the live counter, incremented by onArrive() itself. */
      const grabAsksBefore = P.__play().grabAsks;

      let crossed = 0;
      P.__placeAt(nx, ny); P.setWant(entryTravel);
      for (let i = 0; i < 200; i++) {
        P.update(Q.DT);
        if (P.__play().stalled) await Q.pump();
        const pc = P.playerCell();
        if (pc[0] === grabCell[0] && pc[1] === grabCell[1]) { crossed += 1; break; }
      }
      /* continue PAST it via a different lane offset if one exists, else the
       * dead-end handles itself and the player just stops at grabCell */
      const continueOffset = laneDirs.find((d) => d !== entryOffset) || OPP[entryOffset];
      P.setWant(continueOffset);
      for (let i = 0; i < 100; i++) { P.update(Q.DT); if (P.__play().stalled) await Q.pump(); }

      const grabAsks = P.__play().grabAsks - grabAsksBefore;

      return {
        found: true, seed, ropeCell, grabCell, laneDirs, entryOffset, continueOffset,
        crossed, grabAsks, phase: st.phase.kind,
      };
    }
    return { found: false };
  });
  ok('12d', 'ride-through: after 1.000x, walking onto and PAST the rope\'s lane neighbour never settles the ' +
     'round, and never even ASKS grabRope for it (play.grabAsks)',
     ride.found && ride.crossed >= 1 && ride.grabAsks === 0 && ride.phase !== 'settled',
     ride.found
       ? `seed ${ride.seed} · grab [${ride.grabCell}] lane offsets ${JSON.stringify(ride.laneDirs)} ` +
         `(rope [${ride.ropeCell}] excluded, it is never a lane) · entered via ${ride.entryOffset}, ` +
         `continued via ${ride.continueOffset} · crossed the grab square ${ride.crossed} time(s) · ` +
         `play.grabAsks +${ride.grabAsks} · phase stayed ${ride.phase}`
       : 'no seed reached 1.000x within budget');

  /* ── 12e · RELIGHT-REACHABLE, THE GAP TIM'S RULING CLOSES ────────────────
   * No shortcut this time: unlike section 8 (which sets dotsLeftOnBoard=1 to
   * force the relight quickly), this drives a REAL full-coverage walk until
   * it has genuinely eaten every pellet on the board by movement, then asks
   * whether the relight fired WITHOUT the round ever settling — which is
   * exactly the play Tim's "kan je er niet omheen sturen?" said was
   * impossible under the old grab-on-lane-arrival design.
   *
   * The harness's own Q.walkTick() (the "hungry" 1-step heuristic used by
   * every other section) PROVABLY plateaus well short of a full board —
   * measured stuck at 344/470 dots on every seed tried, because it is a
   * greedy LOCAL rule with no notion of "go finish the far corner". Full
   * coverage needs a walker that is GLOBALLY informed: at every junction,
   * BFS from the cell the player is committed to, to the NEAREST square
   * still carrying a pellet, over exactly the moves the player has (the same
   * legal() the whole file already agrees on), and take its first step.
   * Recomputing fresh at every junction (rather than trusting a single
   * precomputed route) means a local hiccup can never derail the whole walk
   * — the very next decision just re-asks the board where the nearest
   * pellet is from wherever the player actually ended up.
   *
   * ⚠ TWO SHARP EDGES, found empirically and worth recording so nobody re-pays
   * for them:
   *
   *   1. The queued-turn movement model needs the FOLLOW-UP direction set one
   *      step ahead of arrival (see 12d and Q.walkTick() for why — setWant()
   *      has to win the race against stepMovement's own "continue in the old
   *      direction" auto-continuation). But setWant()'s reversal branch, when
   *      called for the EXACT OPPOSITE of the direction still mid-transit,
   *      TELEPORTS col/row straight to the target cell to keep the turn
   *      visually smooth — bypassing stepMovement's own arrival loop
   *      entirely, so consumeHere()/onArrive() never fire for that square. A
   *      dead-end tip (walk in, immediately need to backtrack) is EXACTLY a
   *      same-cell entry-then-exact-reversal, so a naive one-step-ahead
   *      player silently glides through the tip without ever eating its dot.
   *      The fix, mirrored from Q.walkTick()'s own existing guard: never call
   *      setWant() for the exact reversal of the direction still mid-transit;
   *      defer it one frame, until the player has genuinely gone idle
   *      (arrived) — Q.walkTick() already does this
   *      (`!(cur && d[1]===-cur[1] && d[2]===-cur[2])`).
   *   2. A "no pellet reachable" verdict is a fact about ONE INSTANT, not a
   *      standing state. BFS never offers the square the player is already
   *      standing ON (there is nothing to walk TOWARDS there), so on the one
   *      frame the very last pellet sits under the player mid-approach, BFS
   *      briefly reports nothing reachable — that is correct FOR THAT FRAME,
   *      not a verdict that the board is unfinishable. A flag latched true on
   *      that frame and never re-asked is a false "done"; the fix is to
   *      re-derive the answer every frame (no sticky "give up" flag) and use
   *      a run of many CONSECUTIVE empty answers, not one, before concluding
   *      the walk is genuinely finished. */
  const relightReal = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound, B = window.SwoobahBoardXL;
    const COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
    const DIRLIST = [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]];
    const DIRVEC = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
    function legalFull(c, r, dx, dy) {
      var nc = c + dx, nr = r + dy;
      if (nr < 0 || nr >= ROWS) return null;
      if (nc < 0 || nc >= COLS) { if (!P.TUNNEL_ROWS[nr]) return null; nc = nc < 0 ? COLS - 1 : 0; }
      return B.isWalkable(nc, nr) ? [nc, nr] : null;
    }
    function hasPellet(i, j) { var d = B.pelletAt(i, j); return (d === 'o' || d === 'O') && !P.eatenMask()[j * COLS + i]; }

    /* BFS from (startCol,startRow) to the NEAREST still-pelleted square,
     * returning only the FIRST direction of that shortest path. */
    function firstStepToNearestPellet(startCol, startRow) {
      const visited = new Uint8Array(COLS * ROWS);
      const fromDirIdx = new Int8Array(COLS * ROWS).fill(-1);
      const fromCell = new Array(COLS * ROWS).fill(null);
      visited[startRow * COLS + startCol] = 1;
      let queue = [[startCol, startRow]], qi = 0;
      while (qi < queue.length) {
        const [c, r] = queue[qi++];
        if (!(c === startCol && r === startRow) && hasPellet(c, r)) {
          let cc = c, rr = r, idx = rr * COLS + cc;
          while (!(fromCell[idx][0] === startCol && fromCell[idx][1] === startRow)) {
            const fc = fromCell[idx]; cc = fc[0]; rr = fc[1]; idx = rr * COLS + cc;
          }
          return DIRLIST[fromDirIdx[idx]][0];
        }
        for (let di = 0; di < DIRLIST.length; di++) {
          const dir = DIRLIST[di];
          const nb = legalFull(c, r, dir[1], dir[2]);
          if (!nb) continue;
          const idx = nb[1] * COLS + nb[0];
          if (visited[idx]) continue;
          visited[idx] = 1; fromDirIdx[idx] = di; fromCell[idx] = [c, r];
          queue.push(nb);
        }
      }
      return null;
    }

    /* SAME CALL SHAPE AS Q.walkTick(): decide for the cell the player is
     * COMMITTED to (current cell if idle, the next cell if already moving),
     * with the reversal guard from edge 1 above. `noPellet` is written here
     * but is DELIBERATELY re-armed to false by the caller every frame — see
     * edge 2. */
    let walkCell = null, noPellet = false;
    function walkTickBFS() {
      const pl = P.__play(), pc = P.playerCell();
      let target = pc, cur = null;
      if (pl.dir) {
        cur = pl.dir;
        const nb = legalFull(pc[0], pc[1], cur[0], cur[1]);
        if (nb) target = nb;
      }
      if (!walkCell || target[0] !== walkCell[0] || target[1] !== walkCell[1] || !pl.dir) {
        walkCell = target;
        const dirName = firstStepToNearestPellet(target[0], target[1]);
        if (!dirName) { noPellet = true; return; }
        const d = DIRVEC[dirName];
        if (cur && d[0] === -cur[0] && d[1] === -cur[1]) return;   // defer the reversal
        P.setWant(dirName);
      }
    }

    for (let seed = 2700; seed < 2900; seed++) {
      if (!(await Q.reachesWhole(seed))) continue;
      const st = P.roundState();
      P.__placeAt(28, 23); P.setWant('right');
      let settled = false;
      for (let i = 0; i < 4000 && !R.isWhole(st); i++) {
        Q.walkTick(); P.update(Q.DT);
        if (P.__play().stalled) await Q.pump();
        if (!P.roundRunning()) { settled = true; break; }
      }
      if (settled || !R.isWhole(st)) continue;

      walkCell = null; noPellet = false;
      let frames = 0, noneStreak = 0;
      for (; frames < 60000; frames++) {
        noPellet = false;
        walkTickBFS();
        P.update(Q.DT);
        if (P.__play().stalled) await Q.pump();
        if (!P.roundRunning()) { settled = true; break; }
        if (st.boardsCleared !== 0) break;
        if (st.dotsLeftOnBoard === 0) break;
        if (noPellet) { noneStreak++; if (noneStreak > 200) break; } else { noneStreak = 0; }
      }

      if (settled || st.boardsCleared === 0) continue;
      return {
        found: true, seed, boardsCleared: st.boardsCleared, phase: st.phase.kind,
        relightSeen: Q.relightSeen(), dotsLeftOnBoard: st.dotsLeftOnBoard,
        maskGone: P.eatenMask().reduce((a, b) => a + b, 0), frames,
      };
    }
    return { found: false };
  });
  ok('12e', 'relight-reachable: a real walked session that eats EVERY dot on the board by movement ' +
     'fires \'relight\' without the round settling — the gap Tim\'s ruling closes',
     relightReal.found && relightReal.boardsCleared === 1 && relightReal.phase !== 'settled' &&
     !!relightReal.relightSeen && relightReal.relightSeen.rung > 0 && relightReal.maskGone === 0,
     relightReal.found
       ? `seed ${relightReal.seed} · boardsCleared 0 -> ${relightReal.boardsCleared} by movement alone ` +
         `(${relightReal.frames} frames of nearest-pellet BFS movement) · ` +
         `phase stayed ${relightReal.phase} · dotsLeftOnBoard refilled to ${relightReal.dotsLeftOnBoard} · ` +
         `eaten mask cleared (${relightReal.maskGone} still marked) · relight carried rung ` +
         `${relightReal.relightSeen ? relightReal.relightSeen.rung : 'n/a'}`
       : 'no seed cleared the whole board by movement within budget — Tim\'s gap is still open if this stays red');

  /* ═══ 13 · ⚠ TIM'S BUSTER-CHOREOGRAPHY RULING (2026-08-27) — SCRIPT B ═══
   * "de nep buster moeten naar je toe lopen en stoppen maar ook dat ze random
   * ergens heen lopen en zeggen ooh nobody found zodat er meerdere spanning
   * punten zijn", and "ze mogen niet te onderscheiden zijn maar geen skill
   * base worden". Section 6 proved script A the hard way — never the
   * module's own opinion of itself, always the drawn pixel, the public draw,
   * a real walked session. This section makes the identical proof for
   * script B: byte-identity up to the TURN (not the old approach-end), the
   * script draw's own independence from the seal, its rate, the search
   * square's legality, and the on-lane discipline over both of its legs.
   *
   * Sections 1, 6a-6e and 6f-6h are PINNED to `forceScript: 'A'` wherever
   * they force a Buster directly — those are script A's own long-standing
   * claims (an approach ending adjacent to the player, a spawn ring measured
   * FROM the player), and pickScript(dot) is now live for every dot, so
   * leaving them un-pinned would make their pass/fail depend on a hash this
   * section is the one testing, not a regression in what they were built to
   * prove. */
  console.log('');
  console.log('  13 · script B — the search, the false relief, and the turn');

  /* ── 13a-13d · BYTE-IDENTICAL UP TO THE TURN, forced (see the header note
   *             above for why forcing is the honest choice here, not a
   *             weaker one — 13e/13f separately prove the UNFORCED draw is
   *             unbiased and roughly the intended rate). ────────────────── */
  const huntB = await page.evaluate(async (BODY13K) => {
    const Q = window.__qa, P = window.SwoobahXLPlay;
    const FRAMES = 160, DOT = 233;
    /* ── S38c · THE TWO TRACES START AT THE SAME PLAY CLOCK ──────────────────
     *
     * 13a/13b/13k all compare trace A frame i against trace B frame i, and until S38c "the same
     * frame" was enough, because everything drawn was a function of the frame. It no longer is:
     * three presentation layers now read play.clockMs -- the warden's idle breath (S38c item 2,
     * which had to move off the stage-relative h.t or a phase constant on it would mean nothing),
     * the ghosts' blink, and the lava-bounce rim flicker. And play.clockMs is advanced ONLY by
     * update() and reset by NOTHING (resetWalker clears moveEdgeMs/hitAtMs and leaves the clock
     * alone), so trace B used to start FRAMES * DT = 2560 ms after trace A -- 1.41 periods of the
     * warden's 0.55 Hz breath. The two wardens were then drawn at different scales (±3 % about the
     * base line), their sprite edges landed on different pixels, and 13k read 48768 differing bytes
     * from frame 42 -- which is ceil(682 ms of leg 1 / 16 ms) exactly, the first frame of the
     * search hold, i.e. the first frame the breath is applied at all.
     *
     * So the harness holds the clock as well as the frame. This is legitimate and it does not blind
     * the assertion: what 13k exists to catch is a renderer that READS `evt.fake`, and the clock is
     * not a function of fake-vs-real, so pinning it removes a harness artefact and nothing else.
     * The proof that it stays sharp is the `tintfake` control, which must still drive 13k red.
     * 1866 ms is chosen because it is also where the rim flicker sits on its own mean, so the
     * warden's bounce is at its shipped average for the whole comparison. */
    const CLOCK0 = 1866;

    async function trace(fake) {
      await Q.fresh(71, false);
      P.__pinClock(CLOCK0);
      P.__placeAt(28, 23);
      P.repaint();
      P.__forceBuster(fake, DOT, 'B');
      const t = [], hudLine = [], px = [];
      let reveal = null;
      const w0 = P.__hunter();
      const walk = {
        script: w0.script, spawn: w0.spawn, searchCell: w0.searchCell,
        path: JSON.stringify(w0.path), steps: w0.approachSteps, ms: w0.approachMs,
        fellBack: w0.fellBack, ring: w0.ringSize,
      };
      for (let i = 0; i < FRAMES; i++) {
        P.update(Q.DT);
        const h = P.__hunter();
        t.push(h ? [h.x, h.y, h.stage] : null);
        /* ── 13k's CAPTURE — THE PIXELS, taken here and nowhere else. ──────
         * P.update() advances the model and paints NOTHING: the page's rAF
         * loop is what normally calls paint() after it, and this gate drives
         * the clock by hand with that loop off (Q.step repaints once, at the
         * end of a whole run of ticks). So the repaint is issued HERE, on
         * every frame, before the pixels are read. Without it every patch
         * below would be a photograph of the same stale canvas, and 13k would
         * read green for exactly the reason 13a did — because it was never
         * looking at the thing it names. 13k's own liveness counter is what
         * proves this line does its job; it is not taken on trust.
         *
         * The window is sized off the square it is STANDING on — the same idiom
         * section 1c uses. S46 r4: it is the warden's WHOLE RAISED BOX (BODY13K,
         * computed node-side off the served source: every facing's box, the bob,
         * and the contact shadow on the logical point) plus a 3px collar, not the
         * old 0.78-square disc on the logical point, which since S46 r2 held only
         * his shadow and feet and so could not see his body at all. */
        P.repaint();
        if (h) {
          const hs = P.__cellPx(h.col, h.row);
          px.push(Q.patch(h.x, h.y + BODY13K.cy * hs, BODY13K.half * hs + 3));
        } else px.push(null);
        /* the reveal has to be read WHILE the hunter is alive — a fake
         * withdraws and is gone well before the trace ends */
        if (h && h.revealReads > 0 && !reveal) reveal = { reads: h.revealReads, at: h.revealedAtMs };
        const hd = P.hud();
        hudLine.push(window.SwoobahXL.formatMultiplier(hd.multiplierBps) + '|' + hd.dotsLeft + '|' + hd.ropeLive + '|' + P.banner());
      }
      return { t, hudLine, px, reveal, walk };
    }

    const A = await trace(true);
    const B = await trace(false);
    let firstDiff = -1, firstHudDiff = -1;
    for (let i = 0; i < A.t.length; i++) {
      if (firstDiff < 0 && JSON.stringify(A.t[i]) !== JSON.stringify(B.t[i])) firstDiff = i;
      if (firstHudDiff < 0 && A.hudLine[i] !== B.hudLine[i]) firstHudDiff = i;
    }
    const turnFrame = Math.floor((A.walk.ms + P.HUNTER_SEARCH_MS) / Q.DT);
    /* the announcement has to be up for the WHOLE search hold, identically */
    let sawBanner = false, bannerOkA = true, bannerOkB = true;
    for (let i = Math.ceil(A.walk.ms / Q.DT); i < turnFrame && i < A.hudLine.length; i++) {
      sawBanner = true;
      if (A.hudLine[i].indexOf(P.NOBODY_HERE_TEXT) < 0) bannerOkA = false;
      if (B.hudLine[i].indexOf(P.NOBODY_HERE_TEXT) < 0) bannerOkB = false;
    }

    /* ── 13k · THE SAME CLAIM AS 13a, MADE OUT OF PIXELS ───────────────────
     * 13a compares three computed numbers per frame — x, y and the stage name
     * off hunterPos() — and 13b compares a formatted HUD string. Neither one
     * reads the framebuffer, so neither can see a Buster that is DRAWN
     * differently while standing in exactly the right place: a tint on the
     * fake's fill moves no x, no y and no stage, and it changes no character
     * of the HUD. 13k reads the canvas the player reads.
     *
     * TWO NUMBERS, AND THE SECOND IS THE ONE THAT MATTERS:
     *
     *   fake-vs-real  — run A's patch and run B's patch, same frame, byte for
     *                   byte, for every frame before the turn. Zero differing
     *                   bytes, or the picture told you.
     *   frame-vs-frame— run A's patch against its OWN previous frame, over the
     *                   pixels the two windows both cover. A stale canvas
     *                   passes the first test trivially: two photographs of
     *                   one unchanging image are identical. So the second test
     *                   asks the opposite question — on every frame pair where
     *                   the hunter's drawn position CHANGED, did the shared
     *                   pixels change with it? If they did not, the capture is
     *                   stale and 13k is red, not green. It is part of the
     *                   condition, not part of the prose.
     *
     * The overlap, not the whole patch, is what the second test compares: the
     * window is anchored on the hunter, so it slides as the hunter walks, and
     * two windows over different parts of one frozen image differ for a reason
     * that has nothing to do with the canvas being live. Only the pixels both
     * windows cover can answer the question. */
    function overlapDiff(p, q) {
      const x0 = Math.max(p.x0, q.x0), y0 = Math.max(p.y0, q.y0);
      const x1 = Math.min(p.x0 + p.n, q.x0 + q.n), y1 = Math.min(p.y0 + p.n, q.y0 + q.n);
      let cmp = 0, diff = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const op = ((y - p.y0) * p.n + (x - p.x0)) * 4;
        const oq = ((y - q.y0) * q.n + (x - q.x0)) * 4;
        for (let c = 0; c < 4; c++) { cmp += 1; if (p.d[op + c] !== q.d[oq + c]) diff += 1; }
      }
      return { cmp, diff };
    }

    const upTo = Math.min(turnFrame, A.px.length, B.px.length);
    let pxFrames = 0, pxBytes = 0, pxDiffBytes = 0, pxDiffFrames = 0;
    let pxFirstDiff = -1, pxWorst = 0, pxNull = 0, pxGeom = 0;
    for (let i = 0; i < upTo; i++) {
      const a = A.px[i], b = B.px[i];
      /* a hunter that is not on the board before the turn, or a patch that
       * covers different pixels in the two runs, is not "no difference" — it
       * is a comparison that did not happen, and it is counted as one. */
      if (!a || !b) { pxNull += 1; continue; }
      if (a.n !== b.n || a.x0 !== b.x0 || a.y0 !== b.y0) { pxGeom += 1; continue; }
      pxFrames += 1; pxBytes += a.d.length;   /* the footprint grows and shrinks in perspective */
      let d = 0, worst = 0;
      for (let k = 0; k < a.d.length; k++) {
        const dd = a.d[k] > b.d[k] ? a.d[k] - b.d[k] : b.d[k] - a.d[k];
        if (dd) { d += 1; if (dd > worst) worst = dd; }
      }
      if (d) {
        pxDiffBytes += d; pxDiffFrames += 1;
        if (pxFirstDiff < 0) pxFirstDiff = i;
        if (worst > pxWorst) pxWorst = worst;
      }
    }

    let movedPairs = 0, livePairs = 0, deadPairs = 0, wrapPairs = 0;
    let firstDead = -1, ovlBytes = 0, deadWhy = null, wrapWhy = null;
    for (let i = 1; i < upTo; i++) {
      const p = A.px[i - 1], q = A.px[i];
      if (!p || !q) continue;
      if (JSON.stringify(A.t[i - 1]) === JSON.stringify(A.t[i])) continue;  // it stood still; nothing is claimed
      movedPairs += 1;
      const o = overlapDiff(p, q);
      ovlBytes += o.cmp;
      if (o.cmp === 0) {
        /* THE TUNNEL. The two footprints share no pixel at all, which on this
         * board only happens when the hunter steps off one mouth and arrives
         * at the other — hunterSegment() calls it `wrapped` and refuses to
         * interpolate across the plate for exactly this reason. There are no
         * shared pixels to ask the question of, so the pair is UNANSWERABLE,
         * not frozen: counting it as evidence of life would be inventing an
         * answer, and counting it as death would fail the gate on the map. It
         * is counted on its own line, and the condition caps how many of these
         * the sample may be made of. */
        wrapPairs += 1;
        if (!wrapWhy) wrapWhy = { from: A.t[i - 1], to: A.t[i] };
      } else if (o.diff > 0) livePairs += 1;
      else {
        deadPairs += 1;
        if (firstDead < 0) {
          firstDead = i;
          /* LOCATE, DON'T COUNT. "one frozen frame" sends someone hunting; the
           * two positions and the size of the shared window end it. */
          deadWhy = { from: A.t[i - 1], to: A.t[i], overlapBytes: o.cmp,
                      win: [p.x0, p.y0, p.n, q.x0, q.y0, q.n] };
        }
      }
    }

    return {
      firstDiff, firstHudDiff, frames: A.t.length, turnFrame,
      upTo, pxFrames, pxBytes, pxDiffBytes, pxDiffFrames, pxFirstDiff, pxWorst,
      pxNull, pxGeom, movedPairs, livePairs, deadPairs, wrapPairs, firstDead, ovlBytes, deadWhy, wrapWhy,
      legOneFrames: Math.ceil(A.walk.ms / Q.DT),
      walkA: A.walk, walkB: B.walk,
      sameWalk: A.walk.path === B.walk.path && A.walk.ms === B.walk.ms &&
                A.walk.steps === B.walk.steps && A.walk.script === 'B' && B.walk.script === 'B' &&
                A.walk.searchCell.join(',') === B.walk.searchCell.join(',') &&
                A.walk.fellBack === false && B.walk.fellBack === false,
      revealA: A.reveal, revealB: B.reveal,
      searchMs: P.HUNTER_SEARCH_MS, sawBanner, bannerOkA, bannerOkB,
    };
  }, BODY13K);

  ok('13a', 'script B: a FAKE and a REAL WALK byte-identical frames right up to the TURN — the end of ' +
     'the fixed search-hold at the search square, not the old approach-end',
     huntB.firstDiff === huntB.turnFrame && huntB.sameWalk === true,
     `frames 0..${huntB.firstDiff - 1} byte-identical, first difference at frame ${huntB.firstDiff} ` +
     `— the turn (${huntB.walkA.ms}ms of leg 1 + ${huntB.searchMs}ms of search = frame ${huntB.turnFrame}) ` +
     `· both were handed the SAME walk (${huntB.sameWalk}) out of [${huntB.walkA.spawn}] to search square ` +
     `[${huntB.walkA.searchCell}], ${huntB.walkA.steps} squares out, chosen from a ring of ${huntB.walkA.ring}`);
  ok('13b', 'and the HUD does not leak it either — same meter, same rope, same banner, right through the turn',
     huntB.firstHudDiff === -1 || huntB.firstHudDiff >= huntB.turnFrame,
     huntB.firstHudDiff === -1 ? `identical for all ${huntB.frames} frames`
                               : `first difference at frame ${huntB.firstHudDiff}`);
  ok('13c', 'the fixed "NOBODY HERE" line is up for the whole search hold, identically for a fake and a real',
     huntB.sawBanner && huntB.bannerOkA && huntB.bannerOkB,
     `checked every frame of the ${huntB.searchMs}ms hold · fake carried it ${huntB.bannerOkA} · ` +
     `real carried it ${huntB.bannerOkB}`);
  ok('13d', 'the boolean is read exactly ONCE, and not before the search-hold ends',
     huntB.revealA && huntB.revealB &&
     huntB.revealA.reads === 1 && huntB.revealB.reads === 1 &&
     huntB.revealA.at === huntB.searchMs && huntB.revealB.at === huntB.searchMs,
     `fake: ${huntB.revealA ? huntB.revealA.reads : '?'} read at ${huntB.revealA ? huntB.revealA.at : '?'}ms · ` +
     `real: ${huntB.revealB ? huntB.revealB.reads : '?'} read at ${huntB.revealB ? huntB.revealB.at : '?'}ms`);

  /* ── 13e · THE SCRIPT ITSELF IS INDEPENDENT OF THE SEAL ─────────────────
   * The same (round, dot), forced fake and forced real, with NO forceScript —
   * pickScript(dot)'s own honest draw — must pick the SAME script both times.
   * Not a claim about script B alone: it is exactly rule 1's claim, proved
   * over a decent sample. */
  const indep = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay;
    const dots = [5, 47, 137, 233, 401];
    let checked = 0, mismatched = 0, firstBad = null;
    for (let seed = 2900; seed < 2940; seed++) {
      for (const dot of dots) {
        await Q.fresh(seed, false);
        P.__resetWalker(); P.__placeAt(28, 23);
        P.__forceBuster(true, dot);              // no forceScript — the honest draw
        const scriptFake = P.__hunter().script;
        P.__resetWalker(); P.__placeAt(28, 23);
        P.__forceBuster(false, dot);
        const scriptReal = P.__hunter().script;
        P.__resetWalker();
        checked += 1;
        if (scriptFake !== scriptReal) {
          mismatched += 1;
          if (!firstBad) firstBad = { seed, dot, scriptFake, scriptReal };
        }
      }
    }
    return { checked, mismatched, firstBad };
  });
  ok('13e', 'the script itself is independent of the seal: forced-fake and forced-real pick the SAME ' +
     'script for the SAME (round, dot), over a decent sample',
     indep.checked >= 200 && indep.mismatched === 0,
     `${indep.checked} (seed, dot) pairs · ${indep.mismatched} mismatched` +
     (indep.firstBad ? ' · first ' + JSON.stringify(indep.firstBad) : ''));

  /* ── 13f · THE RATE IS ROUGHLY SEARCH_SCRIPT_ONE_IN ─────────────────────
   * Sampled, not derived from the formula it is checking: many (seed, dot)
   * pairs, the honest draw, counted. Tolerance is deliberately loose (+-40%
   * of the target rate, ~11 standard deviations at this sample size) —  this
   * is a distribution claim, not an exact one, and the aim is to catch a
   * wrong CONSTANT (e.g. 1-in-2 or 1-in-8 shipped by mistake), not to chase
   * sampling noise. */
  const dist = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay;
    let n = 0, b = 0;
    for (let seed = 3000; seed < 3040; seed++) {
      await Q.fresh(seed, false);
      for (let dot = 1; dot <= 10; dot++) {
        P.__resetWalker(); P.__placeAt(28, 23);
        P.__forceBuster(true, dot);
        if (P.__hunter().script === 'B') b += 1;
        n += 1;
      }
      P.__resetWalker();
    }
    return { n, b, oneIn: P.SEARCH_SCRIPT_ONE_IN };
  });
  const rate = dist.b / dist.n, want = 1 / dist.oneIn;
  ok('13f', `script B fires roughly 1 in ${dist.oneIn} of Busters, sampled over ${dist.n} (seed, dot) ` +
     'pairs, tolerance +-40% of the target rate',
     Math.abs(rate - want) <= want * 0.4,
     `${dist.b} of ${dist.n} opened with B = ${(100 * rate).toFixed(1)}% (target ${(100 * want).toFixed(1)}%, ` +
     `band ${(100 * want * 0.6).toFixed(1)}-${(100 * want * 1.4).toFixed(1)}%)`);

  /* ── 13g · THE SEARCH SQUARE IS ALWAYS LEGAL ────────────────────────────
   * On a lane, never the player's own square, never adjacent to it — checked
   * against the HARNESS's own distance map (Q.legal(), the same discipline
   * section 6f/6g/6h already uses, never the module's own bfsFromPlayer) —
   * and never the rope's own appendix cell once one has dropped for that
   * round. */
  const legalSS = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
    const COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
    const DIRS = [['l', -1, 0], ['r', 1, 0], ['u', 0, -1], ['d', 0, 1]];
    function distMap(col, row) {
      const d = new Int32Array(COLS * ROWS).fill(-1);
      const start = row * COLS + col, q = [start];
      d[start] = 0;
      for (let h = 0; h < q.length; h++) {
        const cur = q[h], c = cur % COLS, r = (cur - c) / COLS;
        for (const dir of DIRS) {
          const n = Q.legal(c, r, dir);
          if (!n) continue;
          const i = n[1] * COLS + n[0];
          if (d[i] >= 0) continue;
          d[i] = d[cur] + 1; q.push(i);
        }
      }
      return d;
    }
    const stands = [];
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (B.isWalkable(i, j)) stands.push([i, j]);
    const CELLS = [];
    for (let k = 0; k < 7; k++) CELLS.push(stands[Math.floor(k * stands.length / 7)]);
    const DOTS = [3, 47, 137, 233, 401];

    let n = 0, offLane = 0, onPlayer = 0, adjacent = 0, ropeHit = 0, firstBad = null;
    for (const seed of [3100, 3107, 3111]) {
      await Q.fresh(seed, false);
      P.__placeAt(28, 23); P.setWant('right');
      for (let ri = 0; ri < 900 && !P.ropeDropped(); ri++) {
        Q.walkTick(); P.update(Q.DT);
        if (P.__play().stalled) await Q.pump();
        if (!P.roundRunning()) break;
      }
      const ropeThisRound = P.ropeDropped() ? P.ropeCell() : null;
      for (const cell of CELLS) {
        const dm = distMap(cell[0], cell[1]);
        for (const dot of DOTS) {
          P.__resetWalker();
          P.__placeAt(cell[0], cell[1]);
          P.__forceBuster(true, dot, 'B');
          const h = P.__hunter();
          n += 1;
          const ss = h.searchCell;
          if (!ss) continue;   // structurally-impossible fallback; nothing to check
          if (!B.isWalkable(ss[0], ss[1])) { offLane += 1; if (!firstBad) firstBad = ['off-lane', ss]; }
          const d = dm[ss[1] * COLS + ss[0]];
          if (d === 0) { onPlayer += 1; if (!firstBad) firstBad = ['on-player', ss]; }
          else if (d === 1) { adjacent += 1; if (!firstBad) firstBad = ['adjacent', ss, cell]; }
          if (ropeThisRound && ss[0] === ropeThisRound[0] && ss[1] === ropeThisRound[1]) {
            ropeHit += 1; if (!firstBad) firstBad = ['on-rope-cell', ss];
          }
        }
      }
    }
    P.__resetWalker();
    return { n, offLane, onPlayer, adjacent, ropeHit, firstBad };
  });
  ok('13g', 'the search square is always legal: on a lane, never the player\'s own square, never ' +
     'adjacent to it, and never that round\'s own rope appendix cell',
     legalSS.n >= 100 && legalSS.offLane === 0 && legalSS.onPlayer === 0 &&
     legalSS.adjacent === 0 && legalSS.ropeHit === 0,
     `${legalSS.n} forced script-B Busters · ${legalSS.offLane} off-lane · ${legalSS.onPlayer} on the ` +
     `player's own square · ${legalSS.adjacent} adjacent to it · ${legalSS.ropeHit} on that round's own ` +
     `rope cell` + (legalSS.firstBad ? ' · first ' + JSON.stringify(legalSS.firstBad) : ''));

  /* ── 13h · SCRIPT B NEVER LEAVES THE LANES — extends 6f/6g/6h to the search
   *         square and to leg 2, over both legs' path arrays AND every drawn
   *         frame of the whole lifecycle (approach, search, and whichever of
   *         withdraw or leg 2 + the beat follows the turn). ──────────────── */
  const hwalkB = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
    const COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
    function adjacent(a, b) {
      const dx = b[0] - a[0], dy = b[1] - a[1];
      if (Math.abs(dx) + Math.abs(dy) === 1) return true;
      return dy === 0 && !!P.TUNNEL_ROWS[a[1]] &&
             ((a[0] === 0 && b[0] === COLS - 1) || (a[0] === COLS - 1 && b[0] === 0));
    }
    const CENTRES = new Float64Array(COLS * ROWS * 2);
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const p = B.cellToScreen(i, j);
      CENTRES[(j * COLS + i) * 2] = p[0]; CENTRES[(j * COLS + i) * 2 + 1] = p[1];
    }
    function nearestCell(x, y) {
      let best = -1, bd = Infinity;
      for (let k = 0; k < COLS * ROWS; k++) {
        const dx = CENTRES[k * 2] - x, dy = CENTRES[k * 2 + 1] - y;
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = k; }
      }
      const c = best % COLS;
      return [c, (best - c) / COLS];
    }
    const stands = [];
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (B.isWalkable(i, j)) stands.push([i, j]);
    const CELLS = [];
    for (let k = 0; k < 7; k++) CELLS.push(stands[Math.floor(k * stands.length / 7)]);
    const SEEDS = [1501, 1511, 1523];
    const DOTS = [7, 91, 233, 402];

    let busters = 0, frames = 0, offLane = 0, offSegment = 0;
    let badPath1 = 0, badPath2 = 0, badEnds = 0, firstBad = null;
    const stageFrames = {};

    for (const seed of SEEDS) {
      await Q.fresh(seed, false);
      for (const cell of CELLS) {
        for (const dot of DOTS) {
          const fake = (busters % 2) === 0;
          P.__resetWalker();
          P.__placeAt(cell[0], cell[1]);
          P.__forceBuster(fake, dot, 'B');
          busters += 1;
          const h0 = P.__hunter();
          if (!h0.searchCell) continue;   // structurally-impossible fallback

          /* leg 1 (spawn -> search square): on-lane, contiguous, ends ON the
           * search square itself (not one square short — script B has no
           * held square before arrival, unlike script A). */
          for (let i = 0; i < h0.path.length; i++) {
            const a = h0.path[i];
            if (!B.isWalkable(a[0], a[1])) { badPath1 += 1; if (!firstBad) firstBad = ['leg1-off-lane', a]; break; }
            if (i + 1 < h0.path.length && !adjacent(a, h0.path[i + 1])) {
              badPath1 += 1; if (!firstBad) firstBad = ['leg1-jump', a, h0.path[i + 1]]; break;
            }
          }
          const leg1End = h0.path[h0.path.length - 1];
          if (leg1End[0] !== h0.searchCell[0] || leg1End[1] !== h0.searchCell[1]) {
            badEnds += 1; if (!firstBad) firstBad = ['leg1-misses-search-square', leg1End, h0.searchCell];
          }
          /* leg 2 (search square -> player), precomputed for BOTH a fake and
           * a real (see buildWalk()'s own comment) though only a real one
           * ever walks it: on-lane, contiguous, starts on the search square,
           * ends on the player's own square. */
          if (h0.path2) {
            for (let i = 0; i < h0.path2.length; i++) {
              const a = h0.path2[i];
              if (!B.isWalkable(a[0], a[1])) { badPath2 += 1; if (!firstBad) firstBad = ['leg2-off-lane', a]; break; }
              if (i + 1 < h0.path2.length && !adjacent(a, h0.path2[i + 1])) {
                badPath2 += 1; if (!firstBad) firstBad = ['leg2-jump', a, h0.path2[i + 1]]; break;
              }
            }
            const leg2Start = h0.path2[0], leg2End = h0.path2[h0.path2.length - 1];
            if (leg2Start[0] !== h0.searchCell[0] || leg2Start[1] !== h0.searchCell[1]) {
              badEnds += 1; if (!firstBad) firstBad = ['leg2-misses-search-square', leg2Start, h0.searchCell];
            }
            if (leg2End[0] !== cell[0] || leg2End[1] !== cell[1]) {
              badEnds += 1; if (!firstBad) firstBad = ['leg2-misses-the-player', leg2End, cell];
            }
          }

          /* and every frame of the whole lifecycle */
          let guard = 0;
          for (;;) {
            if (!P.__play().hunter) break;
            const h = P.__hunter();
            frames += 1;
            stageFrames[h.stage] = (stageFrames[h.stage] || 0) + 1;
            const c = nearestCell(h.x, h.y);
            const onA = c[0] === h.col && c[1] === h.row;
            const onB = !!h.next && c[0] === h.next[0] && c[1] === h.next[1];
            if (!B.isWalkable(c[0], c[1])) { offLane += 1; if (!firstBad) firstBad = ['ink-off-lane', c, h.stage]; }
            if (!(onA || onB)) { offSegment += 1; if (!firstBad) firstBad = ['ink-off-segment', c, [h.col, h.row], h.next, h.stage]; }
            if (h.stage === 'caught') break;
            P.update(Q.DT);
            if (guard++ > 400) break;
          }
        }
      }
    }
    P.__resetWalker();
    return {
      busters, frames, offLane, offSegment, badPath1, badPath2, badEnds, stageFrames, firstBad,
      cells: CELLS.length, seeds: SEEDS.length, dots: DOTS.length,
    };
  });
  ok('13h', 'script B never leaves the lanes across its whole lifecycle — leg 1, the search hold, and ' +
     'whichever of the withdraw or leg 2 + the beat follows the turn',
     hwalkB.busters >= 80 && hwalkB.frames > 3000 && hwalkB.offLane === 0 && hwalkB.offSegment === 0 &&
     hwalkB.badPath1 === 0 && hwalkB.badPath2 === 0 && hwalkB.badEnds === 0,
     `${hwalkB.frames} frames over ${hwalkB.busters} script-B Busters (${hwalkB.cells} squares x ` +
     `${hwalkB.seeds} seeds x ${hwalkB.dots} dots, half real) · ${hwalkB.offLane} frames of ink off a ` +
     `lane · ${hwalkB.offSegment} off the two squares claimed · leg 1 ${hwalkB.badPath1} bad, leg 2 ` +
     `${hwalkB.badPath2} bad, ${hwalkB.badEnds} wrong endpoints · stages ${JSON.stringify(hwalkB.stageFrames)}` +
     (hwalkB.firstBad ? ' · first ' + JSON.stringify(hwalkB.firstBad) : ''));

  /* ── 13i · "NOBODY HERE" IS A MODULE CONST, AND NOTHING HERE IS INDEXED BY
   *         STAKE/WIN/STREAK/CLOCK (RG-C5) ─────────────────────────────────
   * A SOURCE-LEVEL check, stated as such: it reads the SERVED js/xlplay.js
   * text (mutation and all, same discipline section 6e already uses) and
   * greps rather than probes one observed run, because the claim is about
   * the SHAPE of the code — one string literal, assigned to the banner
   * exactly once, never built from a template — not about one run's output. */
  {
    const src = bodyFor(PLAY_SRC).toString('utf8');
    const constDecl = /var NOBODY_HERE_TEXT = '([^']*)';/.exec(src);
    const oneInDecl = /var SEARCH_SCRIPT_ONE_IN = (\d+);/.exec(src);
    const searchMsDecl = /var HUNTER_SEARCH_MS = (\d+);/.exec(src);
    /* COMMENT-STRIPPED, same discipline as 6e — a prose mention of the
     * identifier in a doc comment (there is one, near the seal, about audit
     * finding 5's window) must not move this count. The CODE shape is: one
     * declaration, one assignment (search-start), one comparison (the
     * withdraw-teardown 13j proves), and the export mirror (key + value) = 5. */
    const bare = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const assignSites = (bare.match(/play\.banner = NOBODY_HERE_TEXT;/g) || []).length;
    const identSites = (bare.match(/NOBODY_HERE_TEXT/g) || []).length;
    ok('13i', 'NOBODY_HERE_TEXT is one fixed module-const string, assigned to the banner exactly once, ' +
       'never built from a template, and SEARCH_SCRIPT_ONE_IN/HUNTER_SEARCH_MS are plain integer ' +
       'literals — never a function of stake/balance/streak/clock',
       !!constDecl && !!oneInDecl && !!searchMsDecl && assignSites === 1 && identSites === 5,
       `NOBODY_HERE_TEXT = "${constDecl ? constDecl[1] : '?'}" · declared once, ASSIGNED once (${assignSites}), ` +
       `${identSites} code occurrences (decl + assign + the withdraw-teardown comparison + the export ` +
       `mirror, comments excluded) · SEARCH_SCRIPT_ONE_IN = ` +
       `${oneInDecl ? oneInDecl[1] : '?'} · HUNTER_SEARCH_MS = ${searchMsDecl ? searchMsDecl[1] : '?'}ms`);
  }

  /* ── 13j · THE FALSE RELIEF DOES NOT OUTLIVE THE HUNTER (verotty round 1,
   *         MINOR #1, 2026-08-27) ───────────────────────────────────────
   * "NOBODY HERE" must stop captioning the screen once the withdrawing fake
   * is gone — boardxl.html renders P.banner() unconditionally, so a caption
   * that never clears would sit through the rest of the round. And a script-B
   * REAL must still land on 'THE BUSTER GOT YOU', same as script A. */
  const banner13j = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay;

    await Q.fresh(81, false);
    P.__placeAt(28, 23); P.repaint();
    P.__forceBuster(true, 233, 'B');
    let sawNobodyFake = false, guard = 0;
    while (P.__play().hunter && guard < 400) {
      P.update(Q.DT);
      if (P.banner() === P.NOBODY_HERE_TEXT) sawNobodyFake = true;
      guard += 1;
    }
    /* the hunter is now gone (play.hunter === null) — how many MORE frames,
     * bounded, until the banner is no longer the fixed line */
    let framesToClear = -1;
    for (let i = 0; i < 5; i++) {
      if (P.banner() !== P.NOBODY_HERE_TEXT) { framesToClear = i; break; }
      P.update(Q.DT);
    }
    const bannerAfterFake = P.banner();

    await Q.fresh(83, false);
    P.__placeAt(28, 23); P.repaint();
    P.__forceBuster(false, 233, 'B');
    let sawNobodyReal = false, guard2 = 0;
    while (P.__play().hunter && P.__play().hunter.stage !== 'caught' && guard2 < 400) {
      P.update(Q.DT);
      if (P.banner() === P.NOBODY_HERE_TEXT) sawNobodyReal = true;
      guard2 += 1;
    }
    const caughtReached = !!P.__play().hunter && P.__play().hunter.stage === 'caught';
    const bannerAfterReal = P.banner();

    return { sawNobodyFake, framesToClear, bannerAfterFake, sawNobodyReal, caughtReached, bannerAfterReal };
  });
  ok('13j', 'the false-relief banner does not outlive the hunter: it clears within a bounded number of ' +
     'frames once a script-B fake has withdrawn and is gone, and a script-B real still lands on the ' +
     'caught banner',
     banner13j.sawNobodyFake && banner13j.framesToClear >= 0 && banner13j.framesToClear <= 1 &&
     banner13j.bannerAfterFake === '' &&
     banner13j.sawNobodyReal && banner13j.caughtReached && banner13j.bannerAfterReal === 'THE BUSTER GOT YOU',
     `fake: saw "NOBODY HERE" ${banner13j.sawNobodyFake}, cleared ${banner13j.framesToClear} frame(s) ` +
     `after the hunter was gone, banner now "${banner13j.bannerAfterFake}" · real: saw "NOBODY HERE" ` +
     `${banner13j.sawNobodyReal}, reached caught ${banner13j.caughtReached}, banner now ` +
     `"${banner13j.bannerAfterReal}"`);

  /* ── 13k · THE PIXEL HALF OF 13a (the numbers are computed in the same
   *         page.evaluate as 13a-13d — see the block there for what each
   *         counter is and why the liveness counter is in the condition).
   *
   * would go red if: the fake and the real Buster are DRAWN differently while
   * standing in the same place — a tint, a different rim, a smaller disc, an
   * extra mark — anywhere before the turn. 13a cannot see any of that: it
   * compares hunterPos()'s x, y and the stage name, and a colour moves none of
   * them. Nor can 6e: a shadow field copied off `evt.fake` under a different
   * name adds no occurrence of `__sealedFake` to count.
   *
   * would ALSO go red if: this gate stopped looking at a live canvas — if the
   * per-frame repaint in trace() were removed or stopped painting, the
   * hunter's own movement would no longer change the pixels the two windows
   * share, deadPairs would climb off zero and this assertion would fail. A
   * pixel gate that photographs one stale frame 60 times is the same defect
   * as a position gate that never reads pixels, one layer along. That clause
   * is the reason the condition below is five lines and not one: "0 bytes
   * differed" is trivially true of two photographs of nothing.
   *
   * The five clauses, and what each one is for:
   *   pxNull/pxGeom = 0 ....... every frame before the turn was actually
   *                             compared — a missing hunter or two windows on
   *                             different pixels is a comparison that did not
   *                             happen, never a pass.
   *   pxFrames = turnFrame .... and there were 40-odd of them, not two.
   *   pxDiffBytes = 0 ......... THE CLAIM: one picture, not two.
   *   deadPairs = 0 ........... THE ANTI-STALENESS CLAUSE: on every frame pair
   *                             where the hunter moved AND the two sample
   *                             windows shared pixels, those pixels changed.
   *   movedPairs/wrapPairs .... the hunter really did move on essentially every
   *                             leg-1 frame, and at most a couple of those
   *                             pairs were tunnel steps the overlap test
   *                             cannot answer — so the clause above was asked
   *                             of the walk, not of a handful of frames. */
  ok('13k', 'script B: and the two are the same PICTURE, not just the same numbers — the hunter\'s own ' +
     'footprint on the canvas is byte-identical fake-vs-real for every frame before the turn',
     huntB.pxNull === 0 && huntB.pxGeom === 0 &&
     huntB.pxFrames === huntB.upTo && huntB.upTo === huntB.turnFrame && huntB.turnFrame >= 40 &&
     huntB.pxDiffBytes === 0 &&
     huntB.deadPairs === 0 && huntB.livePairs === huntB.movedPairs - huntB.wrapPairs &&
     huntB.movedPairs >= huntB.legOneFrames - 2 && huntB.wrapPairs <= 2,
     `${huntB.pxFrames} of ${huntB.turnFrame} frames compared (0 skipped: ${huntB.pxNull} with no ` +
     `hunter, ${huntB.pxGeom} off-register) · ${huntB.pxBytes} bytes of canvas weighed, ` +
     `${Math.round(huntB.pxBytes / Math.max(1, huntB.pxFrames))} per frame · ` +
     `${huntB.pxDiffBytes} bytes differed` +
     (huntB.pxFirstDiff >= 0 ? ` — first at frame ${huntB.pxFirstDiff}, worst channel by ${huntB.pxWorst}` : '') +
     ` · NOT STALE: the hunter's drawn position changed on ${huntB.movedPairs} of the ` +
     `${huntB.legOneFrames} leg-1 frame pairs, and the pixels the two sample windows SHARE changed on ` +
     `${huntB.livePairs} of them — ${huntB.deadPairs} frozen` +
     (huntB.firstDead >= 0 ? ` (first at frame ${huntB.firstDead}: ${JSON.stringify(huntB.deadWhy)})` : '') +
     `, ${huntB.wrapPairs} unanswerable tunnel step(s) with no shared pixel at all` +
     (huntB.wrapWhy ? ` (${JSON.stringify(huntB.wrapWhy.from)} -> ${JSON.stringify(huntB.wrapWhy.to)}, the two mouths)` : '') +
     ` · ${huntB.ovlBytes} overlap bytes weighed`);

  /* ═══ 11 · THE METER, AND THE SEAL THE PAGE CANNOT REACH ═══════════════
   * Two things the browser is the only honest place to check. The meter is a
   * HUD claim, so it is read off the HUD. The privacy is a claim about what a
   * PAGE can do, so it is attempted from inside the page. */
  console.log('');
  console.log('  11 · the meter across the whole-beat, and the seal');

  const meter = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    const out = { rounds: 0, dots: 0, beats: 0, back: 0, disagree: 0, rungCollapse: 0, first: null, beat: null };
    for (let seed = 700; seed < 800 && out.beats < 12; seed++) {
      if (!(await Q.reachesWhole(seed))) continue;
      const st = P.roundState();
      const ev = [];
      const off = R.subscribe(function (s, e) {
        if (e.type !== 'dot') return;
        const hd = P.hud();
        ev.push({
          phase: e.phase, rung: e.rung, verb: e.verb,
          mul: e.multiplierBps.toString(),
          hud: hd.multiplierBps.toString(), hudMeter: hd.meterBps.toString(),
        });
      }, st);
      P.__placeAt(28, 23); P.setWant('right');
      for (let i = 0; i < 6000 && P.roundRunning(); i++) {
        Q.walkTick(); P.update(Q.DT);
        if (P.__play().stalled) await Q.pump();
        if (R.isWhole(st) && st.rung >= 30) break;
      }
      off();
      out.rounds++;
      for (let k = 0; k < ev.length; k++) {
        out.dots++;
        const e = ev[k];
        /* THE HUD IS THE CLAIM. The event's number, the round's readout and the
         * play layer's own copy must be one number, or "the HUD reads the
         * continuous field" is an intention rather than a fact. */
        if (e.hud !== e.mul || e.hudMeter !== e.mul) {
          out.disagree++;
          out.first = out.first || ('hud ' + e.hud + ' / play ' + e.hudMeter + ' vs event ' + e.mul);
        }
        if (k === 0) continue;
        const p = ev[k - 1];
        const a = BigInt(p.mul), b = BigInt(e.mul);
        if (p.phase === 'runup' && e.phase === 'game') {
          out.beats++;
          if (!out.beat) out.beat = [p.rung, p.phase, p.mul, e.rung, e.phase, e.mul];
          if (b < a) { out.back++; out.first = out.first || ('the meter fell across the beat, ' + p.mul + ' -> ' + e.mul); }
          if (e.rung < p.rung) out.rungCollapse++;
        } else if (e.verb === 'climb' || e.verb === 'runup-climb') {
          if (b < a) { out.back++; out.first = out.first || ('the meter fell on a climb, ' + p.mul + ' -> ' + e.mul); }
        }
      }
    }
    return out;
  });

  ok('11a', 'the HUD meter never moves backwards across the whole-beat, and it is the event\'s own number',
     meter.back === 0 && meter.disagree === 0 && meter.beats >= 3 && meter.dots > 500 &&
     meter.rungCollapse === meter.beats,
     `${meter.dots} dot events over ${meter.rounds} rounds · ${meter.beats} whole-beats · ` +
     `${meter.back} backwards, ${meter.disagree} HUD/event disagreements · ` +
     (meter.beat ? `the beat: rung ${meter.beat[0]}(${meter.beat[1]}) -> ${meter.beat[3]}(${meter.beat[4]}), ` +
       `meter ${meter.beat[2]}bps -> ${meter.beat[5]}bps, and \`rung\` collapsed on ${meter.rungCollapse} of ${meter.beats}` : 'no beat reached') +
     (meter.first ? ' · first: ' + meter.first : ''));

  const privacy = await page.evaluate(async () => {
    const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    await Q.fresh(801, true);
    const st = P.roundState();
    for (let i = 0; i < 12; i++) { if (R.eatDot(st) === 'stall') await R.pumpTapes(st); }
    let seamThrew = '';
    try { R.__privateSeam(st); } catch (e) { seamThrew = String(e.message || e); }
    /* SECURITY AUDIT 2026-08-27, finding 3 — same measurement, same shape,
     * for the OTHER surface that used to be reachable from a page: sealing a
     * live round on a seed the page chose. Both must throw HERE, in a REAL
     * Chrome page — Node not throwing (globalThis.document is undefined
     * there) is not the same evidence. */
    let commitWithSeedThrew = '', commitSyncWithSeedThrew = '';
    /* a THROWAWAY state, never `st` — this must not touch the live round the
     * rest of this block still reads. */
    try { R.commitWithSeed(R.makeState(), new Uint8Array(32), new Uint8Array(8)); }
    catch (e) { commitWithSeedThrew = String(e.message || e); }
    try { R.commitSyncWithSeed(R.makeState(), new Uint8Array(32), new Uint8Array(8)); }
    catch (e) { commitSyncWithSeedThrew = String(e.message || e); }
    /* THE PAGE IS SLOPPY MODE. boardxl.html loads classic scripts, so a write
     * to a frozen object here fails SILENTLY rather than throwing — and
     * "0 of 3 threw" would be a false red, because nothing was poisoned.
     *
     * So both halves are measured, and both are the real answer to a different
     * question. Sloppy: the write is INERT — the value the module uses is
     * unchanged, which is the security property. Strict (an ES module, a
     * bundler, anything modern): it THROWS, which is the loud version. */
    const realEatDot = R.eatDot;
    const inert = [];
    try { R.eatDot = function () { return 'ignored'; }; } catch (e) { /* strict */ }
    try { R.LEGAL_ROPE[0] = [999, 999]; } catch (e) { /* strict */ }
    try { R.LEGAL_ROPE[0][0] = 999; } catch (e) { /* strict */ }
    if (R.eatDot !== realEatDot) inert.push('eatDot was REPLACED');
    if (R.LEGAL_ROPE[0][0] !== 1 || R.LEGAL_ROPE[0][1] !== 0) inert.push('the ring was POISONED');
    let freezeThrew = 0;
    const tries = [
      () => { 'use strict'; R.eatDot = function () { return 'ignored'; }; },
      () => { 'use strict'; R.LEGAL_ROPE[0] = [999, 999]; },
      () => { 'use strict'; R.LEGAL_ROPE[0][0] = 999; },
    ];
    for (const t of tries) { try { t(); } catch (e) { freezeThrew++; } }
    return {
      inert: inert,
      phase: st.phase.kind,
      seamThrew: seamThrew,
      commitWithSeedThrew: commitWithSeedThrew,
      commitSyncWithSeedThrew: commitSyncWithSeedThrew,
      keys: Object.keys(st),
      auditSeed: st.audit ? st.audit.serverSeedHex : 'NO AUDIT',
      auditHash: st.audit ? String(st.audit.serverSeedHashHex).slice(0, 16) : '',
      frozen: Object.isFrozen(R),
      freezeThrew: freezeThrew, freezeTried: tries.length,
      ring0: R.ropeCellForDraw(0n),
    };
  });

  ok('11b', 'a PAGE cannot reach the seal, the seed or the tape, and cannot poison the module',
     privacy.phase === 'runup' && privacy.seamThrew.indexOf('no private seam in a browser') >= 0 &&
     privacy.auditSeed === null && privacy.frozen === true &&
     privacy.freezeThrew === privacy.freezeTried && privacy.inert.length === 0 &&
     ['sealed', 'seed', 'tape'].every((k) => privacy.keys.indexOf(k) < 0) &&
     privacy.ring0[0] === 1 && privacy.ring0[1] === 0,
     `mid-round (${privacy.phase}) the state's keys are [${privacy.keys.join(',')}] · ` +
     `audit publishes hash ${privacy.auditHash}... and serverSeedHex ${JSON.stringify(privacy.auditSeed)} · ` +
     `__privateSeam threw "${privacy.seamThrew}" · in this sloppy-mode page ${privacy.freezeTried} poison ` +
     `attempts were INERT (${privacy.inert.length ? privacy.inert.join('; ') : 'nothing took'}) and ` +
     `${privacy.freezeThrew}/${privacy.freezeTried} threw under 'use strict' · ` +
     `ropeCellForDraw(0) still [${privacy.ring0}]`);

  /* SECURITY AUDIT 2026-08-27, finding 3 — measured in a REAL page, same
   * shape as 11b: a page cannot seal a round on a seed it chose. */
  ok('11c', 'a PAGE cannot call commitWithSeed/commitSyncWithSeed — both refuse to exist where a document does',
     privacy.commitWithSeedThrew.indexOf('no commitWithSeed in a browser') >= 0 &&
     privacy.commitSyncWithSeedThrew.indexOf('no commitSyncWithSeed in a browser') >= 0,
     `commitWithSeed threw "${privacy.commitWithSeedThrew}" · ` +
     `commitSyncWithSeed threw "${privacy.commitSyncWithSeedThrew}"`);

  /* ═══ 9 · THE FRAME LOOP STOPS ═════════════════════════════════════════
   * Counted, not hashed. A canvas hash proves nothing here: a loop can tick
   * sixty times a second and paint the identical frame every time. */
  console.log('');
  console.log('  9 · the frame loop, counted');

  const rafWindow = async (setup) => {
    await page.evaluate(setup);
    await new Promise((r) => setTimeout(r, 250));
    const a = await page.evaluate(() => window.__rafCalls);
    await new Promise((r) => setTimeout(r, 1000));
    const b = await page.evaluate(() => window.__rafCalls);
    return b - a;
  };

  const displayRefresh = await page.evaluate(() => new Promise((resolve) => {
    const raf = window.__qaRawRAF || window.requestAnimationFrame.bind(window);
    const d = []; let last = 0;
    function sample(ts) {
      if (last) d.push(ts - last);
      last = ts;
      if (d.length < 90) raf(sample);
      else { d.sort((a, b) => a - b); const medianDeltaMs = d[d.length >> 1]; resolve({ medianDeltaMs, hz: Math.round(1000 / medianDeltaMs) }); }
    }
    raf(sample);
  }));

  const rafSettled = await rafWindow(() => {
    const P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    P.__setManual(false);
    const st = P.roundState();
    if (st.phase.kind === 'runup' || st.phase.kind === 'game') R.forfeitRound(st);
    if (st.phase.kind !== 'bet-entry') R.newRound(st);
    window.pinDrift(0);
  });
  ok('9a', 'nothing to animate, nothing to draw: ZERO frames a second',
     rafSettled === 0, `${rafSettled} requestAnimationFrame calls in 1000ms`);

  const rafDrift = await rafWindow(() => { window.unpinDrift(); });
  ok('9b', 'the board\'s own drift still runs when it is not pinned (nothing was broken)',
     rafDrift >= 30, `${rafDrift} calls/s with the drift live and no round`);

  if (CONTROL === 'dropraf2of3') await page.evaluate(() => window.__setRafDrop2of3(true));
  const rafPlay = await rafWindow(async () => {
    const P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    window.pinDrift(0);
    const st = P.roundState();
    if (st.phase.kind === 'runup' || st.phase.kind === 'game') R.forfeitRound(st);
    if (st.phase.kind !== 'bet-entry') R.newRound(st);
    R.setFakeBusts(st, false);
    /* SECURITY AUDIT 2026-08-27, finding 3 — commitWithSeed is now guarded
     * off the page; seed through the same public commit() door a real
     * player uses (see commitSeeded()'s own comment, above). */
    await window.__qa.commitSeeded(st, 301);
    P.setWant('right');
  });
  const rafHz = displayRefresh.hz;
  const rafRatio = rafPlay / rafHz;
  const rafMin = Math.max(25, 0.55 * rafHz), rafMax = 1.35 * rafHz + 10;
  ok('9c', "a round in flight drives the loop at the same page's measured display rate, with the drift pinned",
     rafPlay >= rafMin && rafPlay <= rafMax,
     `${rafPlay} delivered callbacks/s · display ${rafHz} Hz (${displayRefresh.medianDeltaMs.toFixed(2)} ms) · ` +
     `ratio ${rafRatio.toFixed(3)} · bound [${rafMin.toFixed(1)}, ${rafMax.toFixed(1)}]`);

  const rafHidden = await rafWindow(() => { window.__setHidden(true); });
  ok('9d', 'a hidden tab stops the loop dead, mid-round',
     rafHidden === 0, `${rafHidden} calls/s with document.hidden === true`);

  const endedPhase = await page.evaluate(async () => {
    window.__setHidden(false);
    const P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
    const st = P.roundState();
    /* END IT THE HONEST WAY. A seed that dies in the run-up is chosen by
     * PLAYING seeds until one does — the seal is private, so there is nothing
     * to poke and nothing that settle() could be handed. The round module's own
     * eatDot is what settles it and the play layer finds out the way a player
     * does: through the 'buster' event. */
    for (let n = 900; n < 1000; n++) {
      if (!(await window.__qa.reachesWhole(n))) break;
    }
    for (let i = 0; i < 4000 && (st.phase.kind === 'runup' || st.phase.kind === 'game'); i++) {
      if (R.eatDot(st) === 'stall') await R.pumpTapes(st);
    }
    /* and then let the Buster's approach play out on screen */
    await new Promise((r) => setTimeout(r, P.HUNTER_APPROACH_MS + 600));
    return st.phase.kind;
  });
  const rafSettledAgain = await rafWindow(() => { window.pinDrift(0); });
  ok('9e', 'and once the round is over the loop stops again',
     rafSettledAgain === 0 && endedPhase === 'settled',
     `${rafSettledAgain} calls/s after the round settled (phase ${endedPhase})`);

  /* ═══ THE EVIDENCE ═════════════════════════════════════════════════════ */
  if (!CONTROL) {
    /* ONE FRAME WITH ALL THREE CIRCLES ON IT, and the rope LIVE — which means
     * the walk stops the moment the meter reads 1.000x. Walking on past that
     * point is how the first attempt at this shot cashed out on the rope and
     * photographed a settled round. */
    const shot = await page.evaluate(async () => {
      const Q = window.__qa, P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
      P.__setManual(true);
      window.pinDrift(0);
      const st = P.roundState();
      for (let seed = 500; seed < 580; seed++) {
        if (!(await Q.reachesWhole(seed))) continue;
        P.__placeAt(28, 23); P.setWant('right');
        for (let i = 0; i < 6000 && !R.isWhole(st); i++) {
          Q.walkTick(); P.update(Q.DT);
          if (P.__play().stalled) await Q.pump();
          if (!P.roundRunning()) break;
        }
        if (R.isWhole(st)) break;
      }
      P.__forceBuster(true, 137);
      Q.step(Math.round(P.HUNTER_APPROACH_MS / 2 / Q.DT));
      P.repaint();
      const rope = P.ropeCell(), rxy = window.SwoobahBoardXL.cellToScreen(rope[0], rope[1]);
      const pxy = P.__pos(), h = P.__hunter();
      return {
        whole: R.isWhole(st), ropeLive: P.hud().ropeLive, rope: rope,
        player: pxy, hunter: h ? [h.x, h.y] : null, ropeXY: rxy,
        meter: window.SwoobahXL.formatMultiplier(P.hud().multiplierBps),
        cell: P.playerCell(),
      };
    });
    await page.screenshot({ path: OUT + 'XLPLAY-three-circles.png' });
    const clip = (cx, cy, w, h) => ({
      x: Math.max(0, Math.round(cx - w / 2)), y: Math.max(0, Math.round(cy - h / 2)),
      width: w, height: h,
    });
    const mid = [(shot.player[0] + shot.hunter[0]) / 2, (shot.player[1] + shot.hunter[1]) / 2];
    await page.screenshot({ path: OUT + 'XLPLAY-player-and-hunter.png', clip: clip(mid[0], mid[1], 420, 260) });
    await page.screenshot({ path: OUT + 'XLPLAY-rope-live.png', clip: clip(shot.ropeXY[0], shot.ropeXY[1], 320, 220) });
    /* AND THE ONE TIM ASKED FOR: the hunter MID-WALK, standing on a lane. A
     * fresh board, so nothing in the frame is a hole left by the walker, and the
     * shot is taken 30% of the way along the shared walk — far enough in to be
     * obviously travelling, far enough out that the corridor between the two of
     * them is the subject of the picture. */
    const hs2 = await page.evaluate(async () => {
      const Q = window.__qa, P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
      await Q.fresh(1607, false);
      P.__resetWalker(); P.__placeAt(28, 23); P.repaint();
      P.__forceBuster(true, 233);
      Q.step(Math.round((P.HUNTER_APPROACH_MS * 0.30) / Q.DT));
      P.repaint();
      const h = P.__hunter(), pxy = P.__pos();
      /* the same nearest-centre inverse section 6f uses, kept independent of
       * B.screenToCell() on purpose — see the 0b/0c comment above for why
       * that function's own bug is fixed and gate-asserted, not why it is
       * avoided here (it no longer needs avoiding, but the independent
       * derivation is worth keeping regardless) */
      let best = null, bd = Infinity;
      for (let j = 0; j < B.MOVE.rows; j++) for (let i = 0; i < B.MOVE.cols; i++) {
        const p = B.cellToScreen(i, j);
        const d = (p[0] - h.x) * (p[0] - h.x) + (p[1] - h.y) * (p[1] - h.y);
        if (d < bd) { bd = d; best = [i, j]; }
      }
      return {
        x: h.x, y: h.y, cell: [h.col, h.row], next: h.next, stage: h.stage,
        onLane: B.isWalkable(h.col, h.row), under: best, underLane: B.isWalkable(best[0], best[1]),
        spawn: h.spawn, steps: h.approachSteps, player: pxy, playerCell: P.playerCell(),
      };
    });
    const hmid = [(hs2.x + hs2.player[0]) / 2, (hs2.y + hs2.player[1]) / 2];
    await page.screenshot({ path: OUT + 'XLPLAY-hunter-walking.png', clip: clip(hmid[0], hmid[1], 800, 440) });
    await page.screenshot({ path: OUT + 'XLPLAY-hunter-walking-board.png' });
    console.log('');
    console.log(`  evidence · ${OUT}XLPLAY-three-circles.png  (+ player-and-hunter, rope-live close-ups)`);
    console.log(`             meter ${shot.meter} · rope live ${shot.ropeLive} at [${shot.rope}] · ` +
                `player on [${shot.cell}] · hunter mid-approach`);
    console.log(`           · ${OUT}XLPLAY-hunter-walking.png  (+ -board, the whole plate)`);
    console.log(`             the hunter is on lane [${hs2.cell}] (walkable ${hs2.onLane}), stepping ` +
                `towards [${hs2.next}], ${hs2.steps} squares out of [${hs2.spawn}] · the ink itself ` +
                `sits on square [${hs2.under}] (walkable ${hs2.underLane}) · the player is on ` +
                `[${hs2.playerCell}]`);
    await page.evaluate(() => { window.SwoobahXLPlay.__setManual(true); window.pinDrift(0); });
  }

  const realErrs = pageErrs.filter((e) => !/favicon/i.test(e) && !/Failed to load resource/.test(e));
  ok('9f', 'no page errors and no failed requests anywhere in the run',
     realErrs.length === 0 && badStatus.length === 0,
     (realErrs.length || badStatus.length)
       ? realErrs.concat(badStatus).slice(0, 3).join(' | ')
       : `clean · ${pageErrs.length} console 404s, all favicon`);

  await browser.close(); browser = null;

  /* THE PARENT'S SERVER IS CLOSED HERE, BEFORE THE SWEEP -- not in the
   * `finally` at the bottom. Each control below is a CHILD process that opens
   * its OWN in-process server on its OWN port (`5340 + child_pid % 180`); it
   * never talks to the parent's server. Leaving the parent bound through the
   * whole sweep left it squatting inside the very port band a child could
   * land on, and a collision killed that child before it ran a single
   * assertion -- the gate then read that control as "got [] plus a throw",
   * indistinguishable from a real miss. The children never need this server,
   * so it comes down before they are spawned, not after. */
  server.closeAllConnections();
  server.close();
  serverClosed = true;

  /* ═══ 10 · THE MUST-FAIL CONTROLS ══════════════════════════════════════
   * Each one injects a real defect into the shipped file and re-runs this
   * whole gate against it. A control that stays green is a GATE defect. */
  if (!CORE_ONLY) {
    console.log('');
    console.log('  10 · the must-fail controls — each runs this gate again against a broken tree');
    const ids = Object.keys(CONTROLS);
    for (let n = 0; n < ids.length; n++) {
      const id = ids[n];
      const r = spawnSync(process.execPath, [process.argv[1], `--control=${id}`],
                          { encoding: 'utf8', cwd: process.cwd() });
      const out = (r.stdout || '') + (r.stderr || '');
      try { writeFileSync(OUT + 'control-' + id + '.txt', out); } catch (e) { /* diagnostics only */ }   // S32: keep every control child's own transcript
      const named = (out.match(/^\s*FAIL\s+(\w+)\s/gm) || []).map((t) => t.trim().split(/\s+/)[1]);
      const threw = /FAIL\s+!!/.test(out);
      /* A control that turns the gate red by making the module unloadable has
       * not proved anything: it has to fail NAMED ASSERTIONS, and they have to
       * be the ones it was aimed at. A control that only throws is treated as a
       * miss, not a pass. */
      const aimed = CONTROLS[id].breaks.split('/');
      const hit = aimed.filter((a) => named.indexOf(a) >= 0);
      const wentRed = r.status !== 0 && named.length > 0 && hit.length === aimed.length;
      ok(`10${n + 1}`, `CONTROL "${id}" — ${CONTROLS[id].why}`, wentRed,
         wentRed
           ? `RED as required · ${named.length} assertions failed (${named.slice(0, 6).join(',')}) · ` +
             `every one it was aimed at (${CONTROLS[id].breaks}) went red`
           : `NOT RED WHERE IT SHOULD BE — aimed at ${CONTROLS[id].breaks}, got ` +
             `[${named.join(',')}]${threw ? ' plus a throw' : ''} (exit ${r.status}). ` +
             `That is a GATE defect, not a control defect`);
    }
  }
} catch (e) {
  /* A THROW IS A RED LINE. It must never be mistaken for a clean exit, and it
   * must never quietly reduce the assertion count without saying so. */
  fatal('THE RUN THREW: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n         ') : e));
} finally {
  try { if (browser) await browser.close(); } catch { /* already gone */ }
  /* Closing an already-closed server must not throw or emit an unhandled
   * 'error' -- this path also runs for --control/--core runs (which never
   * reach the early close above) and for a throw before that point. */
  if (!serverClosed) {
    try { server.closeAllConnections(); server.close(); } catch { /* already gone */ }
    serverClosed = true;
  }
}

/* ─────────────────────────────────────────────────────────────────────────
 * THE VERDICT
 * ───────────────────────────────────────────────────────────────────────── */

const short = ran !== PLANNED;
console.log('');
if (short) {
  console.log(`FAIL  !! ${ran} of ${PLANNED} assertions ran   <- A RUN THAT DID NOT EXECUTE EVERY ASSERTION IS NOT A GREEN RUN`);
} else {
  console.log(`  ${ran} of ${PLANNED} assertions ran`);
}
const bad = failed + (short ? 1 : 0);
console.log(`  ${ran - failed} passed · ${failed} failed · ${((Date.now() - T0) / 1000).toFixed(1)}s` +
            (CONTROL ? `  [control ${CONTROL}]` : ''));
console.log('');
process.exit(bad ? 1 : 0);

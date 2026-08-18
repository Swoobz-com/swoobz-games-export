/* make-coin.mjs — TIM'S FLOATING BALL, BUILT AND MEASURED.
 *
 *   node output/coin/make-coin.mjs [port]      (expects a server on 5231)
 *
 * ── WHAT THIS IS ───────────────────────────────────────────────────────────
 * Tim: "we could also make a more 3d looking dot so it s flows in the air
 * instead of laying flat make sure it fits the board so the wall won t cover
 * the dot or ball".
 *
 * Five panels, ONE render pass, the same board / camera / crop / Pixel 7
 * scale, all on the sandbrick material:
 *
 *   1  FLAT, AS IT SHIPS          the current coin, x-rayed behind stone
 *   2  FLAT + RING/CORE           gold ring #f0b542 round a near-black core
 *   3  FLOATING BALL              lifted 8.16 logical px, shaded sphere, NO x-ray
 *   4  FLOATING BALL + SHADOW     3 plus a ground contact shadow on its own tile
 *   5  FLOATING BALL + SHADOW     the same at 0.60 tile, x-ray branch kept
 *
 * ── HOW ────────────────────────────────────────────────────────────────────
 * Exactly the method output/target/make-target.mjs uses, extended: js/game.js
 * is read from `git show HEAD:` (never the working tree), the same THREE
 * material hook sites are patched, and FIVE more are added for the coin:
 *
 *   drawCoinRow   the coin's screen y        -> lifted by root.__SWCOIN.lift
 *   drawCoinRow   the behindStone predicate  -> the SAME predicate, lifted
 *   coinPaths     entry                      -> the ball branch when ball mode
 *   render        the stone/coin passes      -> a shadow sub-pass INSIDE the
 *                                               stone pass (so stone occludes a
 *                                               shadow exactly as it occludes
 *                                               ground), and an optional inline
 *                                               coin pass for the occlusion test
 *   before drawCoinRow                       -> the two injected draw functions
 *
 * Nothing in js/ is touched. Writes only into output/coin/.
 *
 * ── THE OCCLUSION MEASUREMENT IS PIXELS, NOT ARITHMETIC ────────────────────
 * "No wall covers any coin" is not taken from the lift sum. Every panel is
 * rendered TWICE at measurement scale: once in the shipped never-occlude order
 * (coins after all stone) and once with the coins drawn INLINE in the stone
 * pass, i.e. true painter's order. A coin no stone covers is byte-identical in
 * the two; a coin stone covers loses ink pixels. The number reported is that
 * loss, per coin.
 *
 * READ-ONLY on js/, on input/ and on every tracked file.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { FIELD_SRC } from '../target/fields.mjs';
import { BUILD_SRC, SPLIT, FILES, CFG, HELPERS } from '../target/build.mjs';

const PORT = process.argv[2] || '5231';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/coin';
mkdirSync(OUT, { recursive: true });

const K_PHONE = (412 - 16) / 202 * 2.625;   // real Pixel 7 device px per logical px
const K_MEAS = 6;                           // the measurement scale _qa-xray.mjs uses

/* THE LIFT, as measured by output/target/lift.mjs 5231, for a FLAT coin:
 *   worst case 8.16 logical px = 1.02 tiles.  Used verbatim for panels 3 and 4
 *   so the claim can be tested rather than fitted; the script re-derives the
 *   BALL's own requirement independently and prints both. */
const LIFT_FULL = 8.16;
const LIFT_LOW = 0.60 * 8;                  // 0.60 tile, TILE = 8 logical px

const uri = (p) => `data:image/${p.toLowerCase().endsWith('.png') ? 'png' : 'jpeg'};base64,` +
  readFileSync(p).toString('base64');
const IMG = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k, uri(v)]));

/* ── the source, from HEAD, and the eight substitutions ────────────────────*/
const SRC0 = execSync('git show HEAD:swoobah-man/js/game.js',
  { cwd: '..', maxBuffer: 64 * 1024 * 1024 }).toString();

/* the injected draw code — it lives in game.js's own scope, so it can see
 * povCX / povCY / povS / rowSquash / COLS / M / PAL / COIN_R / ctx */
const INJECT = `
  /* ═══ INJECTED BY output/coin/make-coin.mjs — NOT PART OF THE GAME ═══════
   * The floating-ball mockup. Two functions, both driven entirely by
   * root.__SWCOIN, both inert when it is empty. */

  /** The GROUND CONTACT SHADOW of a floating coin, on the coin's OWN tile.
   *
   *  Drawn INSIDE the stone pass, immediately after its own row's stone, so a
   *  wall nearer the camera covers it exactly as it covers the ground it is
   *  painted on. That is not a detail: a shadow drawn in the coin pass would
   *  come out ON TOP of the block in front of it, which is the one reading a
   *  ground anchor cannot afford.
   *
   *  It sits DIRECTLY under the ball, not where a north-west light would
   *  actually throw it. At 1.02 tiles of lift a physically-projected shadow
   *  lands the better part of a tile to the south-east — on a DIFFERENT tile —
   *  and anchors nothing. The directly-underneath contact shadow is the game
   *  convention for exactly this reason, and it is stated rather than hidden. */
  function __coinShadowRow(s, row) {
    var C = root.__SWCOIN, c, k, cx, g;
    var sc = povS(row + 0.5), sq = rowSquash(row);
    var rx = COIN_R * sc * C.shadowScale;
    var cy = povCY(row);
    for (c = 0; c < COLS; c++) {
      k = M.key(c, row);
      if (!s.grid.orbs[k] && !s.grid.power[k]) continue;
      cx = povCX(c, row) + C.shadowDX * rx;
      ctx.save();
      ctx.translate(cx, cy + C.shadowDY * rx * sq); ctx.scale(1, sq);
      g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, 'rgba(0,0,0,' + C.shadowA + ')');
      g.addColorStop(0.45, 'rgba(0,0,0,' + (C.shadowA * 0.72) + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  /** THE BALL. A sphere in the air projects to a CIRCLE, not to the ellipse a
   *  coin lying on the foreshortened ground projects to — so the ball is drawn
   *  at rx on BOTH axes and is ~1.7x the flat coin's area at the far end.
   *
   *  Shading: one radial gradient whose focus sits north-west of centre (the
   *  direction drawWallRow lights its rims from, so the ball is lit by the
   *  board's own sun) running highlight -> gold body -> dark gold -> terminator,
   *  plus a specular dot. The x-ray branch keeps the shipped treatment — dimmed
   *  fill, cHi ring, no shadow, no specular — in ball form. */
  function __coinBalls(x, list, rx, dead, xray) {
    var C = root.__SWCOIN, i, cx, cy, g;
    var body = dead ? PAL.orbDead : PAL.orb;
    var hi = dead ? PAL.orbDeadHi : PAL.orbHi;
    var lo = dead ? PAL.orbDeadLo : PAL.orbLo;
    var term = dead ? C.termDead : C.term;
    for (i = 0; i < list.length; i += 2) {
      cx = list[i]; cy = list[i + 1];
      /* gOuter IS LOAD-BEARING and the first version of this file got it wrong.
       * The gradient's far stop is the terminator; if the outer radius is much
       * bigger than the ball, the terminator lands OUTSIDE the silhouette and
       * the ball's actual darkest tone is a mid-gold. It was 1.45 — measured
       * 2.02:1 against stone — because of exactly that. It is swept, not
       * guessed; see the SHADING SWEEP in the report. */
      g = x.createRadialGradient(cx + C.lx * rx, cy + C.ly * rx, rx * 0.05,
                                 cx + C.lx * rx * 0.28, cy + C.ly * rx * 0.28, rx * C.gOuter);
      g.addColorStop(0.00, hi);
      g.addColorStop(0.30, body);
      g.addColorStop(0.66, lo);
      g.addColorStop(1.00, term);
      x.globalAlpha = xray ? 0.62 : 1;
      x.fillStyle = g;
      x.beginPath(); x.arc(cx, cy, rx, 0, Math.PI * 2); x.fill();
      if (xray) {
        x.beginPath(); x.arc(cx, cy, rx, 0, Math.PI * 2);
        x.strokeStyle = hi; x.lineWidth = Math.max(0.5, rx * 0.20); x.stroke();
      } else if (C.spec > 0) {
        x.globalAlpha = C.spec;
        x.fillStyle = C.specCol;
        x.beginPath();
        x.arc(cx + C.lx * rx * 1.02, cy + C.ly * rx * 1.02, rx * C.specR, 0, Math.PI * 2);
        x.fill();
      }
      x.globalAlpha = 1;
    }
  }

`;

const HOOKS = [
  /* ── the three material hooks, verbatim from make-target.mjs ───────────── */
  ['    var grad = wallGradient(ctx, body);',
   '    var grad = (root.__SWMAT && root.__SWMAT.top) || wallGradient(ctx, body);'],
  ['    var mass = flash ? PAL.wall : PAL.wallMass;',
   '    var mass = (root.__SWMAT && root.__SWMAT.sideFor) ? root.__SWMAT.sideFor(row) : (flash ? PAL.wall : PAL.wallMass);'],
  ['    x.fillStyle = PAL.floor;',
   '    x.fillStyle = (root.__SWMAT && root.__SWMAT.floor) || PAL.floor;'],
  /* ── the five coin hooks ───────────────────────────────────────────────── */
  /* `rest` is not a lift — it is where a ball TOUCHING its own tile has to be
   * drawn: a sphere resting on the ground has its centre one radius above the
   * contact point. It is per-row, because rx is. */
  ['      cx = povCX(c, row); cy = povCY(row);',
   '      cx = povCX(c, row); cy = povCY(row) - root.__SWCOIN.lift - (root.__SWCOIN.rest ? COIN_R * sc : 0);'],
  /* The SAME shipped predicate, with the lift folded into the coin's own
   * half-height — behindStone is linear in that argument, so subtracting the
   * lift from it IS the lifted test. A BALL's half-height is rx (a circle), not
   * the flat coin's squashed ry, and that difference is why the ball needs
   * more lift than the flat one: it is passed honestly rather than reused. */
  ['      var hid = behindStone(s.grid, c, row, COIN_R * sc * sq);',
   '      var hid = root.__SWCOIN.noXray ? false : behindStone(s.grid, c, row, ' +
   '(root.__SWCOIN.ball ? COIN_R * sc : COIN_R * sc * sq) - root.__SWCOIN.lift - ' +
   '(root.__SWCOIN.rest ? COIN_R * sc : 0));'],
  ['  function coinPaths(x, list, rx, ry, dead, xray) {\n    var i, cx, cy;',
   '  function coinPaths(x, list, rx, ry, dead, xray) {\n' +
   '    if (root.__SWCOIN.ball) { __coinBalls(x, list, rx, dead, xray); return; }\n' +
   '    var i, cx, cy;'],
  ['    for (row = 0; row < ROWS; row++) drawWallRow(s, ctx, s.grid, row, grad, flash);\n' +
   '    for (row = 0; row < ROWS; row++) drawCoinRow(s, row);',
   '    for (row = 0; row < ROWS; row++) {\n' +
   '      drawWallRow(s, ctx, s.grid, row, grad, flash);\n' +
   '      if (root.__SWCOIN.shadow) __coinShadowRow(s, row);\n' +
   /* save/restore so the INLINE order cannot change the STONE drawn after it.
    * coinPaths leaves lineCap "round" and a lineWidth behind; without this the
    * occlusion differential would be measuring my own paint-state leak instead
    * of stone in front of a coin. */
   '      if (root.__SWCOIN.inline) { ctx.save(); drawCoinRow(s, row); ctx.restore(); }\n' +
   '    }\n' +
   '    if (!root.__SWCOIN.inline) for (row = 0; row < ROWS; row++) drawCoinRow(s, row);'],
  ['  function drawCoinRow(s, row) {', INJECT + '  function drawCoinRow(s, row) {'],
];

function hook(src) {
  let out = src;
  for (const [a, b] of HOOKS) {
    const n = out.split(a).length - 1;
    if (n !== 1) throw new Error(`hook site must appear exactly once, found ${n}: ${a.split('\n')[0].trim()}`);
    out = out.replace(a, b);
  }
  return out;
}
function repal(src, map) {
  let out = src;
  for (const [k, v] of Object.entries(map || {})) {
    const re = new RegExp('(\\b' + k + ":\\s*')#[0-9a-fA-F]{6}(')");
    if (!re.test(out)) throw new Error('palette key not found: ' + k);
    out = out.replace(re, '$1' + v + '$2');
  }
  return out;
}
const SRC_HOOKED = hook(SRC0);
console.log(`  js/game.js from HEAD: ${SRC0.length} bytes -> ${SRC_HOOKED.length}; 8 hook sites, each found exactly once`);

const br = await puppeteer.launch({ executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--js-flags=--max-old-space-size=4096'] });
const page = await br.newPage();
page.on('pageerror', (e) => console.log('  [pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('  [console]', m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

/* ── stage 1: the material fields ──────────────────────────────────────────*/
const stage1 = await page.evaluate(async (FSRC, BSRC, HELP, IMGS, SPLITS, cfg) => {
  const H = new Function(FSRC + ';' + HELP)();
  const buildAll = new Function(FSRC + BSRC + ';return buildAll;')();
  const { F, report } = await buildAll(H, IMGS, SPLITS, cfg);
  window.__H = H; window.__F = F; window.__P = {};
  return report;
}, FIELD_SRC, BUILD_SRC, HELPERS, IMG, SPLIT, CFG);
console.log(`  fields ${stage1.world.join('x')} world px`);

const S = stage1.source;
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const hex = (a) => '#' + a.map((u) => Math.max(0, Math.min(255, Math.round(u))).toString(16).padStart(2, '0')).join('');
const mul = (h, f) => hex(rgb(h).map((u) => u * f));
const PAL_SAND = { wall: S.sandCrown.mean, wallMass: S.sandSide.mean,
                   wallLit: mul(S.sandCrown.hi.hex, 1.12), floor: S.floor.mean,
                   pit: mul(S.floor.joint.hex, 0.42) };
const RINGCORE = { orb: '#1e1403', orbLo: '#f0b542', orbHi: '#ffdc91' };

/* the ball's own constants — one place, so the report can quote them */
const BALL = {
  lx: -0.36, ly: -0.40,            // light from the NORTH-WEST, as the wall rims are
  gOuter: Number(process.env.G_OUTER || 1.10),
  term: '#3d2906', termDead: '#1b2128',
  spec: 0.88, specR: 0.26, specCol: '#fff6dd',
  shadowScale: 1.30, shadowA: 0.55, shadowDX: 0.18, shadowDY: 0.10,
};
const FLAT = { lift: 0, ball: 0, shadow: 0, noXray: 0, inline: 0, rest: 0 };

const PANELS = [
  { id: 'P1', file: 'P1-flat-as-ships', pal: null,
    coin: { ...FLAT },
    t1: '1 — FLAT, AS IT SHIPS', t2: 'the current coin: flat ellipse on the ground, x-rayed where stone covers it' },
  { id: 'P2', file: 'P2-flat-ringcore', pal: RINGCORE,
    coin: { ...FLAT },
    t1: '2 — FLAT + RING / CORE', t2: 'still flat, still x-rayed; gold ring #f0b542 round a near-black core #1e1403' },
  { id: 'P3', file: 'P3-ball-noshadow', pal: null,
    coin: { ...FLAT, ...BALL, lift: LIFT_FULL, ball: 1, noXray: 1 },
    t1: '3 — FLOATING BALL, no anchor', t2: `shaded sphere lifted ${LIFT_FULL} logical px (1.02 tiles) · NO x-ray branch at all` },
  { id: 'P4', file: 'P4-ball-shadow', pal: null,
    coin: { ...FLAT, ...BALL, lift: LIFT_FULL, ball: 1, noXray: 1, shadow: 1 },
    t1: '4 — FLOATING BALL + GROUND SHADOW', t2: 'panel 3 plus a contact shadow on the coin\u2019s OWN tile — the candidate' },
  { id: 'P5', file: 'P5-ball-shadow-060', pal: null,
    coin: { ...FLAT, ...BALL, lift: LIFT_LOW, ball: 1, shadow: 1 },
    t1: '5 — FLOATING BALL + SHADOW, 0.60 tile', t2: `lower hover (${LIFT_LOW} logical px) · the x-ray branch is KEPT for what stone still covers` },
  /* NOT AN OFFER — the shadow-visibility control. Panel 5 with the shadow off,
   * measured only, so panel 5's shadow ink can be isolated the same way panels
   * 3 and 4 isolate panel 4's. */
  { id: 'P5n', file: null, pal: null, ctrl: true,
    coin: { ...FLAT, ...BALL, lift: LIFT_LOW, ball: 1 },
    t1: '(control) panel 5 with the shadow off', t2: '' },
  /* NOT ONE OF THE FIVE — panel 4 at the lift a BALL actually needs, derived in
   * the same run rather than inherited from the flat coin's number. It is here
   * so "the lift is 0.52 px short" is shown to be the whole explanation of
   * panel 4's non-zero coverage, rather than asserted. */
  { id: 'P4c', file: 'P4c-ball-shadow-corrected', pal: null, ctrl: true, fixLift: true,
    coin: { ...FLAT, ...BALL, lift: LIFT_FULL, ball: 1, noXray: 1, shadow: 1 },
    t1: '4c — BALL + SHADOW at the ball’s OWN lift', t2: '' },
  /* THE SHADING SWEEP — measurement only. Same ball, same lift, ONE constant
   * moved: how far out the gradient's terminator stop sits. It decides how much
   * of the sphere's own dark side actually lands inside the silhouette, and it
   * is the difference between "a gold ball" and "a gold ball with a real dark
   * underside". Swept rather than chosen, because the first version of this
   * file chose 1.45 and put the terminator outside the ball entirely. */
  /* NOT ONE OF THE FIVE EITHER — Tim asked for two things in one sentence, "a
   * more 3d looking dot" AND "so it flows in the air". This is the FIRST half
   * without the second: the same shaded sphere, RESTING on its own tile, x-ray
   * branch intact, nothing displaced. It costs nothing the shipped coin does
   * not already cost, so it belongs in the comparison whether or not anyone
   * asked for it. */
  { id: 'P0', file: 'P0-ball-resting', pal: null, ctrl: true,
    coin: { ...FLAT, ...BALL, ball: 1, rest: 1 },
    t1: '0 — 3D BALL, NOT lifted (rests on its tile)', t2: '' },
  ...[1.45, 1.25, 1.10, 1.00, 0.92].map((g) => ({
    id: 'S' + String(g).replace('.', ''), file: null, pal: null, ctrl: true, sweep: g,
    coin: { ...FLAT, ...BALL, gOuter: g, lift: LIFT_FULL, ball: 1, noXray: 1 },
    t1: `(sweep) gradient outer radius ${g.toFixed(2)} of rx`, t2: '' })),
];

/* ── stage 2: render + measure, one panel at a time ────────────────────────*/
for (const v of PANELS) {
  /* the corrected panel's lift is DERIVED, in this run, from the ball's own
   * requirement as measured by panel 1 — never typed in. */
  if (v.fixLift) v.coin.lift = Math.ceil(PANELS[0].needBall * 100) / 100 + 0.02;
  const src = repal(SRC_HOOKED, v.pal);
  const r = await page.evaluate(RENDER, src, v.id, v.coin,
    { K_PHONE, K_MEAS, S: CFG.S, wantPic: !!v.file });
  Object.assign(v, r);
  console.log(`  ${v.id.padEnd(4)} lift ${String(v.coin.lift).padStart(5)} ` +
    `· coins ${r.coinTotal} · stone-covered(px) ${r.cov.n} · ink on stone ${r.stone.med.toFixed(2)}:1 ` +
    `· ink on floor ${r.floor.med.toFixed(2)}:1`);
}

/* ── stage 3: the cross-panel work — shadow visibility, crops, pictures ────*/
const cross = await page.evaluate(CROSS, PANELS.map((v) => ({ id: v.id, file: v.file, t1: v.t1, t2: v.t2, ctrl: !!v.ctrl,
  lift: v.coin.lift, note: v.note })), { K_PHONE, LIFT_FULL, LIFT_LOW });

/* ── the images ────────────────────────────────────────────────────────────*/
const wr = (n, u) => { writeFileSync(`${OUT}/${n}`, Buffer.from(u.split(',')[1], 'base64')); return `${OUT}/${n}`; };
const saved = [];
for (const v of PANELS) if (v.file) saved.push(wr(`COIN-${v.file}.png`, v.phone));
saved.push(wr('COIN-COMPARE.png', cross.compare));
saved.push(wr('COIN-DETAIL-2x.png', cross.detail));
saved.push(wr('COIN-AMBIGUITY.png', cross.ambig));
saved.push(wr('COIN-CAST.png', cross.cast));

/* ── the report ────────────────────────────────────────────────────────────*/
const L = [];
const say = (s) => { L.push(s); console.log(s); };
const P = Object.fromEntries(PANELS.map((v) => [v.id, v]));
say('');
say('  SWOOBAH MAN — THE FLOATING BALL.  Every number below was produced by');
say(`  \`node output/coin/make-coin.mjs ${PORT}\`, on the real renderer, the real 25x50 board,`);
say('  the real camera at POV_WALL_TILES 1.15, the sandbrick material, at Pixel 7 scale.');
say('  ' + '\u2500'.repeat(100));
say(`  canvas ${P.P1.phoneW} x ${P.P1.phoneH} device px · ${P.P1.dscale.toFixed(4)} device px per logical px`);
say(`  one NEAR tile ${P.P1.nearTile[0].toFixed(1)} x ${P.P1.nearTile[1].toFixed(1)} device px · one FAR tile ${P.P1.farTile[0].toFixed(1)} x ${P.P1.farTile[1].toFixed(1)} device px`);
say(`  wall extrusion ${P.P1.wallLogical.toFixed(2)} logical px (${(P.P1.wallLogical * P.P1.dscale).toFixed(1)} device px), constant with depth`);
say(`  ${P.P1.coinTotal} collectibles · ${P.P1.setStone} of them have stone in front of them by the SHIPPED flat predicate (${(100 * P.P1.setStone / P.P1.coinTotal).toFixed(1)}%)`);
say('');
say('  THE GEOMETRY, RE-DERIVED HERE (the brief\u2019s numbers, checked rather than trusted)');
say(`    lift a FLAT coin needs so no wall covers it   ${P.P1.needFlat.toFixed(2)} logical px = ${(P.P1.needFlat / 8).toFixed(2)} tiles   (brief: 8.16 / 1.02)`);
say(`    lift a BALL needs                             ${P.P1.needBall.toFixed(2)} logical px = ${(P.P1.needBall / 8).toFixed(2)} tiles`);
say('    A BALL NEEDS MORE THAN A FLAT COIN and the brief\u2019s 8.16 does not include it: a sphere in the air');
say('    projects to a CIRCLE, so its half-height is rx, while a coin lying on the foreshortened ground has');
say(`    half-height rx*rowSquash (0.40 far, 0.59 near). The difference is ${(P.P1.needBall - P.P1.needFlat).toFixed(2)} logical px.`);
say('');
say('  1 — COINS COVERED BY STONE.  MEASURED IN PIXELS, not derived from the lift.');
say('  Each panel is rendered twice at 6x: the shipped never-occlude order (coins after all stone) and');
say('  again with the coins drawn INLINE in the stone pass — true painter\u2019s order. A coin no stone covers');
say('  is byte-identical in the two. Ink lost is stone in front of it.');
say('');
say('    panel                                  coins  COVERED  >10% of ink lost   median loss   worst');
for (const v of PANELS) if (!v.ctrl)
  say(`    ${v.t1.padEnd(38)}${String(v.coinTotal).padStart(5)}${String(v.cov.n).padStart(9)}${String(v.cov.n10).padStart(18)}` +
      `${(v.cov.n ? (100 * v.cov.med).toFixed(1) + '%' : '\u2014').padStart(14)}${(v.cov.n ? (100 * v.cov.max).toFixed(1) + '%' : '\u2014').padStart(8)}`);
say('');
say(`    ${P.P0.t1.padEnd(38)}${String(P.P0.coinTotal).padStart(5)}${String(P.P0.cov.n).padStart(9)}${String(P.P0.cov.n10).padStart(18)}` +
    `${(P.P0.cov.n ? (100 * P.P0.cov.med).toFixed(1) + '%' : '—').padStart(14)}${(P.P0.cov.n ? (100 * P.P0.cov.max).toFixed(1) + '%' : '—').padStart(8)}`);
say(`    ${P.P4c.t1.padEnd(38)}${String(P.P4c.coinTotal).padStart(5)}${String(P.P4c.cov.n).padStart(9)}${String(P.P4c.cov.n10).padStart(18)}` +
    `${(P.P4c.cov.n ? (100 * P.P4c.cov.med).toFixed(1) + '%' : '—').padStart(14)}${(P.P4c.cov.n ? (100 * P.P4c.cov.max).toFixed(1) + '%' : '—').padStart(8)}`);
say(`    (4c is panel 4 lifted ${P.P4c.coin.lift} instead of ${LIFT_FULL} — the BALL’s own requirement, derived in this run.`);
say('     It is NOT one of the five; it is here so panel 4’s non-zero coverage is shown to be the 0.52 px, not the idea.)');
say('');
say('  THE INSTRUMENT’S OWN POSITIVE CONTROL, because a zero nobody has watched go non-zero is not evidence:');
say(`  panel 1 is the SHIPPED coin, and the shipped predicate says ${P.P1.setStone} coins have stone in front of them.`);
say(`  The pixel differential measures ${P.P1.cov.n}. ${Math.abs(P.P1.cov.n - P.P1.setStone) <= 12 ? 'They agree' : 'THEY DISAGREE — the instrument is suspect'}` +
    ` (the predicate is a bounding test on the coin’s bottom edge; the`);
say('  pixels are the truth, so a small disagreement at the margin is the predicate being conservative).');
say('');
say('  2 — THE MONEY.  WCAG contrast of the coin\u2019s OWN INK against what is behind it, ink isolated by the');
say('  coins-on / coins-off differential (never a sample box). Two sets of coins, fixed across all five');
say('  panels so they are the same coins: STONE = the 190 the shipped flat predicate puts behind stone,');
say('  FLOOR = the other 319. MEAN INK answers "does it separate as a whole"; EDGE (10th/90th percentile of');
say('  its own ink) answers "can I see it", and is the only fair number for a two-tone coin.');
say('');
say('    panel                                  ON STONE (n=' + String(P.P1.setStone).padEnd(4) + ')          ON FLOOR (n=' + String(P.P1.setFloor).padEnd(4) + ')');
say('                                        mean   edge  <3:1        mean   edge  <3:1');
for (const v of PANELS) if (!v.ctrl)
  say(`    ${v.t1.padEnd(36)}${v.stone.med.toFixed(2).padStart(6)}${v.stone.edge.toFixed(2).padStart(7)}${String(v.stone.under3).padStart(6)}` +
      `${v.floor.med.toFixed(2).padStart(12)}${v.floor.edge.toFixed(2).padStart(7)}${String(v.floor.under3).padStart(6)}`);
for (const k of ['P0', 'P4c'])
  say(`    ${P[k].t1.padEnd(36)}${P[k].stone.med.toFixed(2).padStart(6)}${P[k].stone.edge.toFixed(2).padStart(7)}${String(P[k].stone.under3).padStart(6)}` +
      `${P[k].floor.med.toFixed(2).padStart(12)}${P[k].floor.edge.toFixed(2).padStart(7)}${String(P[k].floor.under3).padStart(6)}`);
say('  P0 is NOT one of the five: it is Tim’s "more 3d looking dot" WITHOUT the "flows in the air" half —');
say('  the same shaded sphere resting on its own tile, x-ray branch intact, not one coin displaced.');
say('');
say('    the surface each set is actually drawn over (median relative luminance of the pixels behind the ink)');
for (const v of PANELS) if (!v.ctrl)
  say(`    ${v.t1.padEnd(36)}  stone-set ${v.stone.surfL.toFixed(3)}   floor-set ${v.floor.surfL.toFixed(3)}`);
say('');
say('  2b — THE DISPLACEMENT, which is the lift’s real cost and is not the same thing as occlusion.');
say('  A lifted coin MOVES on screen — about two rows north — while the maze stays put, so it can end up');
say('  drawn over the TOP FACE of a block, where it reads as sitting ON the stone. Counted by sampling the');
say('  coins-off render under each coin’s drawn centre: wall top is 0.44 relative luminance on this');
say('  material and corridor floor is 0.06, a 7x gap, so one threshold (0.20) separates them cleanly.');
say('');
say('    panel                                coins drawn OVER A WALL TOP   of 509');
for (const v of PANELS) if (!v.ctrl)
  say(`    ${v.t1.padEnd(38)}${String(v.stone.onStone + v.floor.onStone).padStart(12)}` +
      `${('  (' + (100 * (v.stone.onStone + v.floor.onStone) / v.coinTotal).toFixed(1) + '%)').padEnd(12)}`);
say(`    ${P.P4c.t1.padEnd(38)}${String(P.P4c.stone.onStone + P.P4c.floor.onStone).padStart(12)}` +
    `  (${(100 * (P.P4c.stone.onStone + P.P4c.floor.onStone) / P.P4c.coinTotal).toFixed(1)}%)`);
say('  In panels 1 and 2 those are the x-rayed coins — drawn DIM, with a ring, so they announce themselves');
say('  as "behind that block". In the ball panels they are drawn at FULL strength with no such tell.');
say('');
say('  3 — THE GROUND SHADOW: DOES IT REACH THE SCREEN?  Panels 3 and 4 differ by the shadow and by nothing');
say('  else, so the differential between them IS the shadow\u2019s ink. Panel 5 is differenced against a control');
say('  rendered at the same lift with the shadow off.');
say('');
say('  And a shadow nobody can see is not an anchor, so its CONTRAST is reported too: the shadowed ground');
say('  against the same ground unshadowed, WCAG, over the shadow’s own pixels only.');
say('');
say('    panel                                coins with ANY shadow ink      shadow contrast, mean / darkest decile');
say('                                        of 190 STONE   of 319 FLOOR       on stone          on floor');
for (const k of ['P4', 'P5'])
  say(`    ${P[k].t1.padEnd(36)}${(cross.shadow[k].stone + ' / ' + P[k].setStone).padStart(13)}` +
      `${(cross.shadow[k].floor + ' / ' + P[k].setFloor).padStart(15)}` +
      `${(cross.shadow[k].kStone.toFixed(2) + ' / ' + cross.shadow[k].bStone.toFixed(2)).padStart(15)}` +
      `${(cross.shadow[k].kFloor.toFixed(2) + ' / ' + cross.shadow[k].bFloor.toFixed(2)).padStart(18)}`);
say('  The repo’s structural floor is 3:1.');
say('');
say('  AND THIS IS NOT A BAD CHOICE OF ALPHA — IT IS A CEILING. A contact shadow can only ever DARKEN the');
say('  ground it is painted on, and this corridor floor is already nearly black. The most contrast any');
say(`  shadow can reach on it, at alpha 1.0 in pure black, is (${P.P1.floor.surfL.toFixed(3)} + 0.05) / 0.05 = ` +
    `${((P.P1.floor.surfL + 0.05) / 0.05).toFixed(2)}:1 —`);
say('  under the 3:1 floor before a single pixel is drawn. On the WALL TOP a shadow would reach ' +
    `${((P.P1.stone.surfL + 0.05) / 0.05).toFixed(1)}:1,`);
say('  which is plenty — and the wall top is exactly where a shadow must NOT be drawn, because that is');
say('  the block in FRONT of the coin, not the ground under it. The anchor has nowhere to live.');
say('');
say('  4 — THE CAST.  A sprite stands 1.75 tiles; the ball now floats at ' + (LIFT_FULL / 8).toFixed(2) + '. The player and all five');
say('  hunters were placed on COIN TILES — the same six tiles in every panel — and rendered. This one is a');
say('  LOOK, not a number: see COIN-CAST.png. The six tiles are ' +
    cross.castSpots.map((s) => '(' + s[0] + ',' + s[1] + ')').join(' '));
say('');
say('  THE SHADING SWEEP.  One constant moved, everything else identical: how far out the gradient’s');
say('  terminator stop sits, as a multiple of the ball’s own radius. Above ~1.2 the dark side falls');
say('  OUTSIDE the silhouette and the ball’s real darkest tone is a mid-gold; at 1.00 the terminator');
say(`  reaches the rim. The shipped choice here is ${BALL.gOuter.toFixed(2)}.`);
say('');
say('    gradient outer radius     coin vs stone (edge)   coin vs floor (edge)   mean on stone   mean on floor');
for (const v of PANELS) if (v.sweep)
  say(`      ${v.sweep.toFixed(2)} of rx${v.sweep === BALL.gOuter ? '   <- used' : '           '}` +
      `${(v.stone.edge.toFixed(2) + ':1').padStart(12)}${(v.floor.edge.toFixed(2) + ':1').padStart(23)}` +
      `${v.stone.med.toFixed(2).padStart(16)}${v.floor.med.toFixed(2).padStart(16)}`);
say('');
say('  CONSTANTS THE BALL IS DRAWN WITH (one place, so they can be argued with)');
say(`    light direction        (${BALL.lx}, ${BALL.ly}) of rx — north-west, the direction drawWallRow lights its rims from`);
say(`    gradient stops         0.00 PAL.orbHi #ffdc91 -> 0.30 PAL.orb #f0b542 -> 0.66 PAL.orbLo #8a6320 -> 1.00 terminator ${BALL.term}`);
say(`    gradient outer radius  ${BALL.gOuter.toFixed(2)} of rx  (swept — see above)`);
say(`    specular               ${BALL.specCol} at alpha ${BALL.spec}, radius ${BALL.specR} of rx`);
say(`    shadow                 ${BALL.shadowScale}x the coin radius, alpha ${BALL.shadowA}, offset (${BALL.shadowDX}, ${BALL.shadowDY}) of rx`);
say(`    ball radius on screen  ${(P.P1.coinRnear * 2 * P.P1.dscale).toFixed(1)} device px across at the near end, ${(P.P1.coinRfar * 2 * P.P1.dscale).toFixed(1)} at the far end`);
say(`    the flat coin, same    ${(P.P1.coinRnear * 2 * P.P1.dscale).toFixed(1)} x ${(P.P1.coinRnear * 2 * P.P1.sqNear * P.P1.dscale).toFixed(1)} near, ${(P.P1.coinRfar * 2 * P.P1.dscale).toFixed(1)} x ${(P.P1.coinRfar * 2 * P.P1.sqFar * P.P1.dscale).toFixed(1)} far`);
say('');
say('  IMAGES');
for (const s of saved) say('    ' + s.replace(/\\/g, '/'));
say('');
say('  COST NOTE, stated because it is real: a radial gradient cannot be batched. The shipped coin layer is');
say('  3 draw calls per row whatever it holds; the ball is one gradient + one fill + one specular PER COIN,');
say('  509 of them a frame. A shipping implementation would have to bake the ball to an offscreen sprite per');
say('  depth band and blit it. That is not a reason to reject the look, but it is not free either.');
writeFileSync(`${OUT}/COIN-REPORT.txt`, L.join('\n') + '\n');
writeFileSync(`${OUT}/COIN-REPORT.json`, JSON.stringify({
  ball: BALL, lifts: { full: LIFT_FULL, low: LIFT_LOW },
  panels: PANELS.filter((v) => !v.ctrl).map((v) => ({ id: v.id, t1: v.t1, lift: v.coin.lift,
    cov: v.cov, stone: v.stone, floor: v.floor })),
  shadow: cross.shadow, castSpots: cross.castSpots, ambig: cross.ambigAt, crop: cross.crop,
}, null, 1));
console.log(`\n    ${OUT}/COIN-REPORT.txt`);
await br.close();

/* ═══ the in-page render + measurement, one panel ═══════════════════════════*/
function RENDER(SRC, id, coin, cfg) {
  const H = window.__H, F = window.__F;
  const fake = Object.create(window);
  const G = new Function('window', 'document', SRC + '\n;return window.SwoobahGame;')(fake, undefined);
  const V = G.VIEW, M = window.SwoobahMaze;
  const S = cfg.S;

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
    return { c, x: c.getContext('2d', { willReadFrequently: true }) }; };
  const lin = (u) => { u /= 255; return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); };
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const contrast = (a, b) => { const p = lum(a), q = lum(b);
    return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };

  /* the sandbrick material, exactly as output/target/make-target.mjs builds it */
  function material(K, W, Hh) {
    const src = F.sandTop;
    const top = H.warpField(src, V, K, W, Hh, V.WALL, S);
    const g = top.x.createLinearGradient(0, (V.povY(0) - V.WALL) * K, 0, V.povY(V.ROWS) * K);
    g.addColorStop(0, 'rgb(209,209,209)'); g.addColorStop(1, 'rgb(255,255,255)');
    top.x.globalCompositeOperation = 'multiply';
    top.x.fillStyle = g; top.x.fillRect(0, 0, W, Hh);
    top.x.globalCompositeOperation = 'source-over';
    const flr = H.warpField(F.floor, V, K, W, Hh, 0, S);
    const inv = new DOMMatrix([1 / K, 0, 0, 1 / K, 0, 0]);
    const pTop = top.x.createPattern(top.c, 'no-repeat'); pTop.setTransform(inv);
    const pFlr = flr.x.createPattern(flr.c, 'no-repeat'); pFlr.setTransform(inv);
    const side = F.sandSide, bandH = side.c.height;
    const sctx = side.c.getContext('2d');
    const cache = {};
    const sideFor = (row) => {
      if (cache[row]) return cache[row];
      const u = row + 1;
      const p = sctx.createPattern(side.c, 'repeat');
      p.setTransform(new DOMMatrix([V.povS(u) / S, 0, 0, V.WALL / bandH,
        V.povX(0, u), V.povY(u) - V.WALL]));
      cache[row] = p; return p;
    };
    return { mat: { top: pTop, floor: pFlr, sideFor },
             free: () => { top.c.width = 0; flr.c.width = 0; } };
  }

  const shoot = (K, state, inline) => {
    const W = Math.round(V.W * K), Hh = Math.round(V.H * K);
    const t = mk(W, Hh);
    const m = material(K, W, Hh);
    fake.__SWMAT = m.mat;
    fake.__SWCOIN = Object.assign({}, coin, { inline: inline ? 1 : 0 });
    G.__setContextsForTest(t.x, t.c);
    t.x.setTransform(1, 0, 0, 1, 0, 0); t.x.clearRect(0, 0, W, Hh);
    G.render(state);
    return { cv: t.c, x: t.x, W, Hh, free: () => { t.c.width = 0; m.free(); } };
  };

  const picState = () => { const s = G.newGame(); s.phase = 'play'; return s; };
  const measState = () => { const s = G.newGame(); s.phase = 'play'; s.player.row = -99; s.hunters = []; return s; };

  /* ── the coin sets, from the SHIPPED FLAT predicate, panel-independent ──── */
  const s0 = measState(), grid0 = s0.grid;
  const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(grid0, c, r);
  const COIN_R = V.COIN_R;
  const stoneSet = [], floorSet = [];
  let needFlat = 0, needBall = 0;
  for (let r = 0; r < M.H; r++) {
    const rowH = V.povY(r + 1) - V.povY(r);
    const ryFlat = COIN_R * rowH / V.TILE;              // the flat ellipse's half-height
    const ryBall = COIN_R * V.povS(r + 0.5);            // a sphere is a CIRCLE
    for (let c = 0; c < M.W; c++) {
      const k = M.key(c, r);
      if (!grid0.orbs[k] && !grid0.power[k]) continue;
      let occ = Infinity;
      for (let q = r + 1; q < M.H; q++) { if (!isW(c, q)) continue; occ = V.povY(q) - V.WALL; break; }
      const cy = V.povY(r + 0.5);
      (occ < cy + ryFlat ? stoneSet : floorSet).push([c, r]);
      if (occ < Infinity) {
        needFlat = Math.max(needFlat, (cy + ryFlat) - occ);
        needBall = Math.max(needBall, (cy + ryBall) - occ);
      }
    }
  }

  /* ── the picture ───────────────────────────────────────────────────────── */
  let phone = null, phoneW = 0, phoneH = 0, castPng = null;
  /* dscale is READ AFTER the phone shoot, not before. __setContextsForTest ->
   * fit() is what sets it, so reading it first hands back the module's initial
   * 2.0 and every crop box computed from it lands on the wrong part of the
   * board. That was a real defect in the first run of this file. */
  let dscale = V.scale();
  if (cfg.wantPic) {
    const Pp = shoot(cfg.K_PHONE, picState(), false);
    phone = Pp.cv.toDataURL('image/png'); phoneW = Pp.W; phoneH = Pp.Hh;
    dscale = V.scale();
    Pp.free();
    /* THE CAST FRAME — player and the five hunters standing ON coin tiles.
     * Chosen deterministically: the coin tiles nearest six spread anchor rows,
     * so every panel puts the cast in exactly the same six places. */
    const cs = picState();
    const anchors = [[12, 44], [6, 40], [18, 40], [10, 34], [16, 30], [12, 26]];
    const place = (e, a) => {
      let best = null, bd = 1e9;
      for (const [c, r] of stoneSet.concat(floorSet)) {
        const d = (c - a[0]) * (c - a[0]) + (r - a[1]) * (r - a[1]) * 0.25;
        if (d < bd) { bd = d; best = [c, r]; }
      }
      e.col = best[0]; e.row = best[1];
      e.x = best[0] * V.TILE + V.TILE / 2; e.y = best[1] * V.TILE + V.TILE / 2;
      return best;
    };
    const spots = [place(cs.player, anchors[0])];
    cs.hunters.forEach((h, i) => spots.push(place(h, anchors[i + 1])));
    const Cc = shoot(cfg.K_PHONE, cs, false);
    castPng = Cc.cv.toDataURL('image/png');
    Cc.free();
    window.__P[id] = window.__P[id] || {};
    window.__P[id].castSpots = spots;
  }

  /* ── the measurement renders ───────────────────────────────────────────── */
  const KM = cfg.K_MEAS;
  const A = shoot(KM, measState(), false);
  const MW = A.W, MH = A.Hh;
  const dA = A.x.getImageData(0, 0, MW, MH).data; A.free();
  const sB = measState();
  for (let i = 0; i < sB.grid.orbs.length; i++) { sB.grid.orbs[i] = false; sB.grid.power[i] = false; }
  const B = shoot(KM, sB, false);
  const dB = B.x.getImageData(0, 0, MW, MH).data; B.free();
  const C = shoot(KM, measState(), true);
  const dC = C.x.getImageData(0, 0, MW, MH).data; C.free();

  window.__P[id] = Object.assign(window.__P[id] || {}, { dA, dB, MW, MH, phone, cast: castPng,
    lift: coin.lift, dscale, KM });

  /* ── 1: coins covered by stone, in PIXELS ──────────────────────────────── */
  /* where this panel actually DRAWS the coin of row r, so every measurement
   * samples the coin rather than the ground it used to sit on */
  const liftAt = (r) => coin.lift + (coin.rest ? COIN_R * V.povS(r + 0.5) : 0);
  const HALF = 2.4;                       // logical px; contains the ball at every depth
  const boxOf = (c, r) => {
    const cell = V.cell(c, r);
    const cx = Math.round(cell.cx * KM), cy = Math.round((cell.cy - liftAt(r)) * KM);
    const rr = Math.round(HALF * KM);
    return [cx - rr, cy - rr, cx + rr, cy + rr];
  };
  const inkPix = (d, bx) => {
    let n = 0;
    for (let y = bx[1]; y <= bx[3]; y++) { if (y < 0 || y >= MH) continue;
      for (let x = bx[0]; x <= bx[2]; x++) { if (x < 0 || x >= MW) continue;
        const i = (y * MW + x) * 4;
        if (d[i] !== dB[i] || d[i + 1] !== dB[i + 1] || d[i + 2] !== dB[i + 2]) n++; } }
    return n;
  };
  const losses = [];
  let covN = 0, cov10 = 0;
  for (const [c, r] of stoneSet.concat(floorSet)) {
    const bx = boxOf(c, r);
    const nA = inkPix(dA, bx);
    if (!nA) continue;
    const nC = inkPix(dC, bx);
    /* The two renders differ ONLY in paint order, so a coin no stone covers is
     * pixel-identical in both and loses exactly zero. One lost pixel is real. */
    if (nC < nA) { const loss = 1 - nC / nA; covN++; losses.push(loss); if (loss > 0.10) cov10++; }
  }
  losses.sort((a, b) => a - b);
  const cov = { n: covN, n10: cov10, med: losses.length ? losses[losses.length >> 1] : 0,
                max: losses.length ? losses[losses.length - 1] : 0 };

  /* ── 2: the money, ink-isolated ────────────────────────────────────────── */
  const meanBox = (d, lx, ly, half) => {
    const cx = Math.round(lx * KM), cy = Math.round(ly * KM), r = Math.max(1, Math.round(half * KM));
    let R = 0, G2 = 0, B2 = 0, n = 0;
    for (let y = cy - r; y <= cy + r; y++) { if (y < 0 || y >= MH) return null;
      for (let x = cx - r; x <= cx + r; x++) { if (x < 0 || x >= MW) return null;
        const i = (y * MW + x) * 4; if (d[i + 3] < 255) return null;
        R += d[i]; G2 += d[i + 1]; B2 += d[i + 2]; n++; } }
    return n ? [R / n, G2 / n, B2 / n] : null;
  };
  const meanInk = (lx, ly, half) => {
    const cx = Math.round(lx * KM), cy = Math.round(ly * KM), r = Math.round(half * KM);
    let R = 0, G2 = 0, B2 = 0, n = 0; const Ls = [];
    for (let y = cy - r; y <= cy + r; y++) { if (y < 0 || y >= MH) continue;
      for (let x = cx - r; x <= cx + r; x++) { if (x < 0 || x >= MW) continue;
        const i = (y * MW + x) * 4;
        if (dA[i] === dB[i] && dA[i + 1] === dB[i + 1] && dA[i + 2] === dB[i + 2]) continue;
        R += dA[i]; G2 += dA[i + 1]; B2 += dA[i + 2]; n++;
        Ls.push([dA[i], dA[i + 1], dA[i + 2]]); } }
    if (!n) return null;
    Ls.sort((a, b) => lum(a) - lum(b));
    return { c: [R / n, G2 / n, B2 / n], n,
             dark: Ls[Math.floor(Ls.length * 0.10)], light: Ls[Math.floor(Ls.length * 0.90)] };
  };
  /* WHAT IS THE COIN DRAWN OVER? A lifted coin does not just clear the wall in
   * front of it, it MOVES on screen — about two rows north — while the maze
   * stays where it is. So a coin can end up drawn over the TOP FACE of a block,
   * where it reads as sitting ON the stone rather than lying in a corridor.
   * The two surfaces are 0.44 (wall top) and 0.06 (corridor floor) relative
   * luminance on this material, which is a 7x gap, so a single threshold
   * separates them cleanly. */
  const ON_STONE_L = 0.20;
  const measure = (list) => {
    const ks = [], es = [], sl = [];
    let onStone = 0;
    for (const [c, r] of list) {
      const cell = V.cell(c, r), cy = cell.cy - liftAt(r);
      const ink = meanInk(cell.cx, cy, 1.8), surf = meanBox(dB, cell.cx, cy, 1.8);
      if (!ink || !surf) continue;
      ks.push(contrast(ink.c, surf));
      es.push(Math.max(contrast(ink.dark, surf), contrast(ink.light, surf)));
      sl.push(lum(surf));
      if (lum(surf) > ON_STONE_L) onStone++;
    }
    const med = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
    return { n: ks.length, med: med(ks.slice()), edge: med(es.slice()), surfL: med(sl.slice()),
             onStone, under3: ks.filter((u) => u < 3).length };
  };

  const nr = V.ROWS - 2, fr = 1;
  const mStone = measure(stoneSet), mFloor = measure(floorSet);
  return {
    phone, phoneW, phoneH, dscale, wallLogical: V.WALL,
    nearTile: [(V.povX(1, nr) - V.povX(0, nr)) * dscale, (V.povY(nr + 1) - V.povY(nr)) * dscale],
    farTile: [(V.povX(1, fr) - V.povX(0, fr)) * dscale, (V.povY(fr + 1) - V.povY(fr)) * dscale],
    coinTotal: stoneSet.length + floorSet.length,
    setStone: stoneSet.length, setFloor: floorSet.length,
    needFlat, needBall,
    coinRnear: COIN_R * V.povS(nr + 0.5), coinRfar: COIN_R * V.povS(fr + 0.5),
    sqNear: (V.povY(nr + 1) - V.povY(nr)) / (V.povX(1, nr) - V.povX(0, nr)),
    sqFar: (V.povY(fr + 1) - V.povY(fr)) / (V.povX(1, fr) - V.povX(0, fr)),
    cov, stone: mStone, floor: mFloor,
    note: `covered by stone ${cov.n} of 509  ·  coin vs stone ${mStone.edge.toFixed(2)}:1  ·  vs floor ${mFloor.edge.toFixed(2)}:1  (edge)`,
  };
}

/* ═══ the cross-panel work: shadow visibility, the crops, the pictures ══════*/
async function CROSS(meta, cfg) {
  const P = window.__P, G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
  const load = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; });
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
    return { c, x: c.getContext('2d', { willReadFrequently: true }) }; };
  const KM = P.P1.KM, MW = P.P1.MW, MH = P.P1.MH;

  const st = G.newGame();
  const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(st.grid, c, r);
  const COIN_R = V.COIN_R;
  const stoneSet = [], floorSet = [];
  for (let r = 0; r < M.H; r++) {
    const ry = COIN_R * (V.povY(r + 1) - V.povY(r)) / V.TILE;
    for (let c = 0; c < M.W; c++) {
      const k = M.key(c, r);
      if (!st.grid.orbs[k] && !st.grid.power[k]) continue;
      let occ = Infinity;
      for (let q = r + 1; q < M.H; q++) { if (!isW(c, q)) continue; occ = V.povY(q) - V.WALL; break; }
      (occ < V.povY(r + 0.5) + ry ? stoneSet : floorSet).push([c, r]);
    }
  }

  /* ── 3: does the ground shadow reach the screen? ───────────────────────── */
  const lin = (u) => { u /= 255; return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); };
  const lum = (d, i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
  /* A SHADOW THAT NOBODY CAN SEE IS NOT AN ANCHOR, so this returns its
   * CONTRAST as well as its pixel count: the shadowed ground against the same
   * ground unshadowed, WCAG, over the shadow's own pixels only. */
  const diffAt = (dX, dY, lx, ly, half) => {
    const cx = Math.round(lx * KM), cy = Math.round(ly * KM), r = Math.round(half * KM);
    let n = 0, sa = 0, sb = 0; const pr = [];
    for (let y = cy - r; y <= cy + r; y++) { if (y < 0 || y >= MH) continue;
      for (let x = cx - r; x <= cx + r; x++) { if (x < 0 || x >= MW) continue;
        const i = (y * MW + x) * 4;
        if (dX[i] !== dY[i] || dX[i + 1] !== dY[i + 1] || dX[i + 2] !== dY[i + 2]) {
          const la = lum(dX, i), lb = lum(dY, i);
          n++; sa += la; sb += lb; pr.push([la, lb]);
        } } }
    if (!n) return { n: 0, k: 1, kBest: 1 };
    /* MEAN over the whole soft shadow, and the DARKEST DECILE — the shadow is a
     * radial falloff, so most of its pixels are its faintest and a mean alone
     * would understate what a player actually looks at. Both are reported. */
    pr.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]));
    const top = pr.slice(0, Math.max(1, Math.round(pr.length * 0.10)));
    let ta = 0, tb = 0;
    for (const [la, lb] of top) { ta += la; tb += lb; }
    const ct = (p, q) => (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
    return { n, k: ct(sa / n, sb / n), kBest: ct(ta / top.length, tb / top.length) };
  };
  const shadowOf = (withId, withoutId) => {
    const a = P[withId].dA, b = P[withoutId].dA;
    const out = { stone: 0, floor: 0, stonePx: 0, floorPx: 0,
                  kStone: [], kFloor: [], bStone: [], bFloor: [] };
    for (const [c, r] of stoneSet) {
      const cell = V.cell(c, r), d = diffAt(a, b, cell.cx, cell.cy, 2.6);
      if (d.n > 0) { out.stone++; out.kStone.push(d.k); out.bStone.push(d.kBest); } out.stonePx += d.n;
    }
    for (const [c, r] of floorSet) {
      const cell = V.cell(c, r), d = diffAt(a, b, cell.cx, cell.cy, 2.6);
      if (d.n > 0) { out.floor++; out.kFloor.push(d.k); out.bFloor.push(d.kBest); } out.floorPx += d.n;
    }
    const med = (x) => { x.sort((p, q) => p - q); return x.length ? x[x.length >> 1] : 1; };
    out.kStone = med(out.kStone); out.kFloor = med(out.kFloor);
    out.bStone = med(out.bStone); out.bFloor = med(out.bFloor);
    return out;
  };
  const shadow = { P4: shadowOf('P4', 'P3'), P5: shadowOf('P5', 'P5n') };

  /* ── the crop: a window holding BOTH a coin over stone and one in open air ─*/
  const inSet = (set) => { const s = new Set(); for (const [c, r] of set) s.add(r * 100 + c); return s; };
  const SS = inSet(stoneSet), FS = inSet(floorSet);
  let best = null;
  for (let r0 = 22; r0 <= M.H - 20; r0++) for (let c0 = 0; c0 <= M.W - 10; c0++) {
    let ns = 0, nf = 0;
    for (let r = r0; r < r0 + 18; r++) for (let c = c0; c < c0 + 10; c++) {
      if (SS.has(r * 100 + c)) ns++; if (FS.has(r * 100 + c)) nf++;
    }
    const sc = Math.min(ns, 6) * 100 + Math.min(nf, 8) * 60 + ns + nf;
    if (!best || sc > best.sc) best = { sc, c0, r0, ns, nf };
  }
  const CB = { c0: best.c0, c1: best.c0 + 10, r0: best.r0, r1: best.r0 + 18, ns: best.ns, nf: best.nf };

  /* ── the ambiguity spot: a coin whose LIFTED position lands over the TOP
   *    FACE of the wall in front of it, in the near half. That is the case the
   *    shadow exists to resolve — "is that coin in the corridor behind the
   *    block, or sitting on the block?" ─────────────────────────────────────*/
  let amb = null;
  for (const [c, r] of stoneSet) {
    if (r < 28 || r > M.H - 5) continue;
    if (!isW(c, r + 1)) continue;                     // the block must be RIGHT in front
    /* the sharpest case: the ball clears that block's top edge (it is supposed
     * to) AND the tiles north of the coin are open corridor, so the ball lands
     * inside a corridor that is not its own. That is the whole question. */
    const cy = V.povY(r + 0.5) - cfg.LIFT_FULL;
    const top = V.povY(r + 1) - V.WALL;
    if (cy > top) continue;                           // not actually clear of it
    const sc = (!isW(c, r - 1) ? 2 : 0) + (!isW(c, r - 2) ? 2 : 0) +
               (!isW(c - 1, r - 1) || !isW(c + 1, r - 1) ? 1 : 0) + r / 100;
    if (!amb || sc > amb.sc) amb = { sc, c, r, q: r + 1 };
  }
  if (!amb) amb = { c: stoneSet[0][0], r: stoneSet[0][1], q: stoneSet[0][1] + 1, fallback: 1 };

  /* ── the pictures ──────────────────────────────────────────────────────── */
  const live = meta.filter((m) => !m.ctrl);
  const ims = [];
  for (const m of live) ims.push(await load(P[m.id].phone));
  const casts = [];
  for (const m of live) casts.push(await load(P[m.id].cast));

  const GUT = 26, TOP = 132, LBL = 104;
  const w = GUT + ims.length * (ims[0].width + GUT), h = TOP + ims[0].height + LBL;
  const A = mk(w, h);
  A.x.fillStyle = '#101318'; A.x.fillRect(0, 0, w, h);
  A.x.textBaseline = 'top';
  A.x.fillStyle = '#ffd166'; A.x.font = '700 27px system-ui, sans-serif';
  A.x.fillText('MOCKUP — NOT WIRED INTO THE GAME. js/ is untouched; the coin is patched in a copy of game.js read from git HEAD.', GUT, 18);
  A.x.fillStyle = '#e8ecf2'; A.x.font = '700 33px system-ui, sans-serif';
  A.x.fillText('SWOOBAH MAN — THE FLOATING BALL. Real board, real camera at wall 1.15, sandbrick material, real Pixel 7 scale.', GUT, 52);
  A.x.fillStyle = '#8fa0b0'; A.x.font = '20px system-ui, sans-serif';
  A.x.fillText('These are the actual device pixels a Pixel 7 draws. Judge the coin at THIS size — the 2x sheet is for reading detail, not for deciding.', GUT, 92);
  ims.forEach((im, i) => {
    const px = GUT + i * (im.width + GUT);
    A.x.fillStyle = '#000'; A.x.fillRect(px, TOP, im.width, im.height);
    A.x.drawImage(im, px, TOP);
    A.x.strokeStyle = '#39404a'; A.x.lineWidth = 2;
    A.x.strokeRect(px - 1, TOP - 1, im.width + 2, im.height + 2);
    A.x.fillStyle = '#e8ecf2'; A.x.font = '700 24px system-ui, sans-serif';
    A.x.fillText(live[i].t1, px, TOP + im.height + 16);
    A.x.fillStyle = '#8fa0b0'; A.x.font = '17px system-ui, sans-serif';
    A.x.fillText(live[i].t2, px, TOP + im.height + 46);
    A.x.fillStyle = '#c8b073'; A.x.font = '17px system-ui, sans-serif';
    A.x.fillText(live[i].note || '', px, TOP + im.height + 72);
  });

  /* the 2x detail, same region in all five */
  const dsc = P.P1.dscale;
  const x0 = Math.round(V.povX(CB.c0, CB.r1) * dsc), x1 = Math.round(V.povX(CB.c1, CB.r1) * dsc);
  const y0 = Math.round((V.povY(CB.r0) - V.WALL - 10) * dsc), y1 = Math.round(V.povY(CB.r1) * dsc);
  const cw = x1 - x0, chh = y1 - y0, Z = 2;
  const Bc = mk(GUT + live.length * (cw * Z + GUT), 132 + chh * Z + 54);
  Bc.x.fillStyle = '#101318'; Bc.x.fillRect(0, 0, Bc.c.width, Bc.c.height);
  Bc.x.textBaseline = 'top';
  Bc.x.fillStyle = '#ffd166'; Bc.x.font = '700 26px system-ui, sans-serif';
  Bc.x.fillText('THE SAME BOARD REGION IN ALL FIVE, magnified 2x from the REAL Pixel 7 device pixels (nearest neighbour — no new information is added).', GUT, 18);
  Bc.x.fillStyle = '#8fa0b0'; Bc.x.font = '19px system-ui, sans-serif';
  Bc.x.fillText(`cols ${CB.c0}-${CB.c1}, rows ${CB.r0}-${CB.r1}: ${CB.ns} coins with stone in front of them and ${CB.nf} in open air, so both cases are in frame.`, GUT, 52);
  Bc.x.fillText('Ask of each: can I find the money · does it still look like GOLD · do I know which tile each coin belongs to.', GUT, 80);
  ims.forEach((im, i) => {
    const px = GUT + i * (cw * Z + GUT);
    Bc.x.imageSmoothingEnabled = false;
    Bc.x.drawImage(im, x0, y0, cw, chh, px, 126, cw * Z, chh * Z);
    Bc.x.imageSmoothingEnabled = true;
    Bc.x.strokeStyle = '#39404a'; Bc.x.lineWidth = 2;
    Bc.x.strokeRect(px - 1, 125, cw * Z + 2, chh * Z + 2);
    Bc.x.fillStyle = '#e8ecf2'; Bc.x.font = '700 21px system-ui, sans-serif';
    Bc.x.fillText(live[i].t1, px, 126 + chh * Z + 12);
  });

  /* the ambiguity crop — panels 3 and 4, 1x and 3x */
  const ax = V.povX(amb.c + 0.5, amb.r), ayTop = V.povY(amb.r + 0.5) - cfg.LIFT_FULL;
  const aX0 = Math.round((ax - 20) * dsc), aX1 = Math.round((ax + 20) * dsc);
  const aY0 = Math.round((ayTop - 12) * dsc), aY1 = Math.round((V.povY(amb.r + 2.2)) * dsc);
  const aw = aX1 - aX0, ah = aY1 - aY0, Z3 = 3;
  const pick = [live.findIndex((m) => m.id === 'P3'), live.findIndex((m) => m.id === 'P4'),
                live.findIndex((m) => m.id === 'P5')];
  const Cc = mk(GUT + 3 * (aw * Z3 + GUT), 176 + ah * Z3 + 30 + ah + 60);
  Cc.x.fillStyle = '#101318'; Cc.x.fillRect(0, 0, Cc.c.width, Cc.c.height);
  Cc.x.textBaseline = 'top';
  Cc.x.fillStyle = '#ffd166'; Cc.x.font = '700 26px system-ui, sans-serif';
  Cc.x.fillText('THE AMBIGUITY TEST — the whole reason panel 4 exists.', GUT, 18);
  Cc.x.fillStyle = '#8fa0b0'; Cc.x.font = '19px system-ui, sans-serif';
  Cc.x.fillText(`Coin at tile (${amb.c}, ${amb.r}). Lifted ${cfg.LIFT_FULL} logical px it lands ON THE TOP FACE of the wall at (${amb.c}, ${amb.q}) — the block in front of it.`, GUT, 52);
  Cc.x.fillText('Question: does that ball read as "a coin in the corridor BEHIND the block" or as "a coin sitting ON the block"? The shadow is supposed to answer it.', GUT, 80);
  Cc.x.fillText('Top row 3x nearest-neighbour so the pixels can be counted; bottom row is the SAME crop at 1x, which is the size the decision is actually made at.', GUT, 108);
  pick.forEach((idx, i) => {
    const px = GUT + i * (aw * Z3 + GUT);
    Cc.x.imageSmoothingEnabled = false;
    Cc.x.drawImage(ims[idx], aX0, aY0, aw, ah, px, 170, aw * Z3, ah * Z3);
    Cc.x.drawImage(ims[idx], aX0, aY0, aw, ah, px, 170 + ah * Z3 + 46, aw, ah);
    Cc.x.imageSmoothingEnabled = true;
    Cc.x.strokeStyle = '#39404a'; Cc.x.lineWidth = 2;
    Cc.x.strokeRect(px - 1, 169, aw * Z3 + 2, ah * Z3 + 2);
    Cc.x.fillStyle = '#e8ecf2'; Cc.x.font = '700 21px system-ui, sans-serif';
    Cc.x.fillText(live[idx].t1, px, 170 + ah * Z3 + 14);
    /* the marker: where the coin's OWN tile centre is, on screen */
    const mx = Math.round(V.povX(amb.c + 0.5, amb.r) * dsc) - aX0;
    const my = Math.round(V.povY(amb.r + 0.5) * dsc) - aY0;
    Cc.x.strokeStyle = '#ff5f5f'; Cc.x.lineWidth = 2;
    Cc.x.beginPath();
    Cc.x.moveTo(px + mx * Z3 - 12, 170 + my * Z3); Cc.x.lineTo(px + mx * Z3 + 12, 170 + my * Z3);
    Cc.x.stroke();
  });
  Cc.x.fillStyle = '#ff5f5f'; Cc.x.font = '18px system-ui, sans-serif';
  Cc.x.fillText('the red tick marks where the coin\u2019s OWN tile centre is drawn — i.e. where the ground under the ball actually is (3x row only)', GUT, 142);

  /* the cast frame */
  const Dc = mk(GUT + casts.length * (casts[0].width + GUT), 128 + casts[0].height + 50);
  Dc.x.fillStyle = '#101318'; Dc.x.fillRect(0, 0, Dc.c.width, Dc.c.height);
  Dc.x.textBaseline = 'top';
  Dc.x.fillStyle = '#ffd166'; Dc.x.font = '700 26px system-ui, sans-serif';
  Dc.x.fillText('DOES THE BALL COLLIDE WITH THE CAST? The player and all five hunters, standing on coin tiles, in every panel.', GUT, 18);
  Dc.x.fillStyle = '#8fa0b0'; Dc.x.font = '19px system-ui, sans-serif';
  Dc.x.fillText('A sprite stands 1.75 tiles; a lifted ball floats at 1.02. The six sprites are in the SAME six places in all five panels.', GUT, 52);
  Dc.x.fillText('Look for: a ball hanging in a hunter\u2019s face, a ball lost against a sprite, or a sprite that eats the coin it is standing on.', GUT, 80);
  casts.forEach((im, i) => {
    const px = GUT + i * (im.width + GUT);
    Dc.x.fillStyle = '#000'; Dc.x.fillRect(px, 122, im.width, im.height);
    Dc.x.drawImage(im, px, 122);
    Dc.x.strokeStyle = '#39404a'; Dc.x.lineWidth = 2;
    Dc.x.strokeRect(px - 1, 121, im.width + 2, im.height + 2);
    Dc.x.fillStyle = '#e8ecf2'; Dc.x.font = '700 21px system-ui, sans-serif';
    Dc.x.fillText(live[i].t1, px, 122 + im.height + 12);
  });

  return { compare: A.c.toDataURL('image/png'), detail: Bc.c.toDataURL('image/png'),
           ambig: Cc.c.toDataURL('image/png'), cast: Dc.c.toDataURL('image/png'),
           shadow, ambigAt: amb, crop: CB, castSpots: P.P1.castSpots };
}

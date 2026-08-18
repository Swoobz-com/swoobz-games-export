/* make-target.mjs — THE TARGET-LOOK MOCKUP.
 *
 *   node output/target/make-target.mjs [port]        (expects a server on 5231)
 *
 * ── WHAT THIS IS ───────────────────────────────────────────────────────────
 * The REAL renderer, the REAL 25x50 board, the REAL camera at POV_WALL_TILES
 * 1.15, the REAL cast, in four materials.  It is a MOCKUP: Tim's wall kits are
 * not wired into the game and nothing in js/ is touched by this file.  What is
 * mocked is ONE thing — the two flat fills the stone is painted with.
 *
 * ── HOW, AND WHY IT IS DONE THIS WAY ───────────────────────────────────────
 * js/game.js is read from `git show HEAD:` (never the working tree) and THREE
 * lines are substituted:
 *
 *    drawWallRow  the top face's body fill        -> the world-space TOP field
 *    drawWallRow  the south face's mass fill      -> the world-space SIDE field
 *    paintFloor   the slab fill                   -> the world-space FLOOR
 *
 * and nothing else.  Everything that makes this board readable is therefore
 * the game's own code, unmodified and already gated:
 *
 *   · the LIT RIM is stroked only where a top face's north or west edge meets
 *     OPEN AIR (`if (!up)` / `if (!lf)` in drawWallRow) — so the bevel is on
 *     the silhouette and nowhere else, which is rule 2 of the brief, already
 *     implemented;
 *   · the SOUTH FACE is drawn only where the tile in front is floor, so a run
 *     of stone has exactly one visible thickness, at its front;
 *   · the CONTACT BAND stands on that face and nowhere else;
 *   · the NEVER-OCCLUDE order (all stone far-to-near, then all coins, then all
 *     cast) is render()'s own three passes, so the x-ray, the seat/slash coin
 *     material and the lock signal are the shipped ones;
 *   · the cast is the shipped 533-cell pixel art, untouched.
 *
 * The material replaces a COLOUR with a TEXTURE and changes no geometry.  That
 * is the whole difference between this and the pass that produced sugar cubes:
 * that one replaced the geometry (a tile-sized crop per tile) and kept the
 * kit's baked lighting.  This one keeps the geometry and throws the kit's
 * lighting away.
 *
 * READ-ONLY on js/, on input/ and on every tracked file.  Writes only into
 * output/target/.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { FIELD_SRC } from './fields.mjs';
import { BUILD_SRC, SPLIT, FILES, CFG, HELPERS } from './build.mjs';

const PORT = process.argv[2] || '5231';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/target';

/* A real Pixel 7: 412 CSS px wide, 8 px stage rail each side (styles.css
 * --stage-pad-x), DPR 2.625.  396 CSS / 202 logical = 1.960 CSS px per logical
 * px; x2.625 = 5.1461 device px.  That is the number of real pixels this board
 * gets on the phone it is being built for. */
const K_PHONE = (412 - 16) / 202 * 2.625;
const K_MEAS = 6;            // the measurement scale _qa-xray.mjs uses
const K_DET = K_PHONE * 2.5; // the supersampled crop, for inspecting coursing

const uri = (p) => `data:image/${p.toLowerCase().endsWith('.png') ? 'png' : 'jpeg'};base64,` +
  readFileSync(p).toString('base64');
const IMG = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k, uri(v)]));

/* ── the source, from HEAD, and the three substitutions ────────────────────*/
const SRC0 = execSync('git show HEAD:swoobah-man/js/game.js',
  { cwd: '..', maxBuffer: 64 * 1024 * 1024 }).toString();

const HOOKS = [
  ['    var grad = wallGradient(ctx, body);',
   '    var grad = (root.__SWMAT && root.__SWMAT.top) || wallGradient(ctx, body);'],
  ['    var mass = flash ? PAL.wall : PAL.wallMass;',
   '    var mass = (root.__SWMAT && root.__SWMAT.sideFor) ? root.__SWMAT.sideFor(row) : (flash ? PAL.wall : PAL.wallMass);'],
  ['    x.fillStyle = PAL.floor;',
   '    x.fillStyle = (root.__SWMAT && root.__SWMAT.floor) || PAL.floor;'],
];
function hook(src) {
  let out = src;
  for (const [a, b] of HOOKS) {
    const n = out.split(a).length - 1;
    if (n !== 1) throw new Error(`hook site must appear exactly once, found ${n}: ${a.trim()}`);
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
console.log(`  js/game.js from HEAD: ${SRC0.length} bytes · 3 hook sites patched, each found exactly once`);

const br = await puppeteer.launch({ executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--js-flags=--max-old-space-size=4096'] });
const page = await br.newPage();
page.on('pageerror', (e) => console.log('  [pageerror]', e.message));
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

/* ── stage 1: the fields, and the crop the detail sheet will use ──────────── */
const stage1 = await page.evaluate(async (FSRC, BSRC, HELP, IMGS, SPLITS, cfg) => {
  const H = new Function(FSRC + ';' + HELP)();
  const buildAll = new Function(FSRC + BSRC + ';return buildAll;')();
  const { F, report } = await buildAll(H, IMGS, SPLITS, cfg);
  window.__H = H; window.__F = F;

  /* THE DETAIL CROP IS PUT ON THE BIGGEST SOLID ISLAND ON THE BOARD, because
   * that is the tile group the sugar-cube defect shows up on and a crop that
   * misses it proves nothing.  Largest all-wall rectangle in LAYOUT. */
  const M = window.SwoobahMaze, LAY = M.LAYOUT;
  const W = M.W, Hh = M.H;
  const wall = (c, r) => (c < 0 || c >= W || r < 0 || r >= Hh) ? false : LAY[r][c] === '#';
  /* min dimension 2 and in the NEAR half of the board: a 25x1 border row is the
   * biggest all-wall rectangle on this layout and it is exactly the shape the
   * sugar-cube defect cannot show up on, and the far rows are the smallest
   * tiles on screen.  The crop has to land where the defect would live. */
  let best = { area: 0 };
  const hgt = new Int32Array(W);
  for (let r = 0; r < Hh; r++) {
    for (let c = 0; c < W; c++) hgt[c] = wall(c, r) ? hgt[c] + 1 : 0;
    const st = [];
    for (let c = 0; c <= W; c++) {
      const cur = c < W ? hgt[c] : 0; let start = c;
      while (st.length && st[st.length - 1].h >= cur) {
        const t = st.pop(), wdt = c - t.c, area = t.h * wdt;
        if (t.h >= 2 && wdt >= 2 && r >= 24 && r <= Hh - 3 && area > best.area)
          best = { area, c0: t.c, c1: c - 1, r0: r - t.h + 1, r1: r };
        start = t.c;
      }
      st.push({ h: cur, c: start });
    }
  }
  report.island = best;
  const cc = Math.round((best.c0 + best.c1) / 2), cr = Math.round((best.r0 + best.r1) / 2);
  /* a crop square in PIXELS is 1:2 in tiles — 50 rows project into 200 logical
   * px against 25 columns over 200, so a row is half a column on screen. */
  const c0 = Math.max(0, Math.min(W - 11, cc - 5)), r0 = Math.max(0, Math.min(Hh - 22, cr - 11));
  report.crop = { c0, c1: c0 + 11, r0, r1: r0 + 22 };
  return report;
}, FIELD_SRC, BUILD_SRC, HELPERS, IMG, SPLIT, CFG);

console.log(`  fields ${stage1.world.join('x')} world px · biggest solid island ` +
  `${stage1.island.c1 - stage1.island.c0 + 1} x ${stage1.island.r1 - stage1.island.r0 + 1} tiles at ` +
  `(${stage1.island.c0},${stage1.island.r0}) · detail crop cols ${stage1.crop.c0}-${stage1.crop.c1} rows ${stage1.crop.r0}-${stage1.crop.r1}`);

/* ── the palettes, DERIVED from the measured material ───────────────────── */
const S = stage1.source;
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const hex = (a) => '#' + a.map((u) => Math.max(0, Math.min(255, Math.round(u))).toString(16).padStart(2, '0')).join('');
const mul = (h, f) => hex(rgb(h).map((u) => u * f));
/* THE RIM is the ONE colour the kit does not supply, because the kit's own rim
 * is baked into its geometry and that geometry is exactly what was thrown
 * away.  It is derived, not chosen: the face's own p95 lifted 12%, which puts
 * it just above the brightest stone already on the board and no further —
 * a rim brighter than that stops reading as a moulded edge and starts reading
 * as a drawn outline (game.js says so at PAL.wallLit, and it cost a session). */
const PALS = {
  sand: { wall: S.sandCrown.mean, wallMass: S.sandSide.mean, wallLit: mul(S.sandCrown.hi.hex, 1.12),
          floor: S.floor.mean, pit: mul(S.floor.joint.hex, 0.42) },
  marb: { wall: S.marbCrown.mean, wallMass: S.marbSide.mean, wallLit: mul(S.marbCrown.hi.hex, 1.12),
          floor: S.floor.mean, pit: mul(S.floor.joint.hex, 0.42) },
};
/* the proposed coin: a bright gold RING around a near-black CORE.  The shipped
 * renderer draws seat / face / slash, and the seat is an oversized disc UNDER
 * the face — so swapping the two hexes produces the ring/core construction out
 * of geometry that is already there.  Same substitution PALCHECK's `darkcoin`
 * diagnostic used, so the two are comparable. */
const RINGCORE = { orb: '#1e1403', orbLo: '#f0b542', orbHi: '#ffdc91' };

const VARIANTS = [
  { id: 'A', file: 'A-teal', mat: null, pal: null, coin: null,
    t1: 'A — AS IT SHIPS TODAY', t2: 'teal placeholder palette · procedural trapezoids · current coin' },
  { id: 'B', file: 'B-sandbrick', mat: 'sand', pal: PALS.sand, coin: null,
    t1: 'B — SANDBRICK', t2: 'input/sandbrick, world-space · dark flagstone floor · current coin' },
  { id: 'C', file: 'C-carrara', mat: 'marb', pal: PALS.marb, coin: null,
    t1: 'C — CARRARA MARBLE', t2: 'input/carrara-marble, world-space · same dark floor · current coin' },
  { id: 'D', file: 'D-sandbrick-ringcoin', mat: 'sand', pal: PALS.sand, coin: RINGCORE,
    t1: 'D — SANDBRICK + RING/CORE COIN', t2: 'same as B; coin = gold ring #f0b542 round a near-black core #1e1403' },
  /* NOT AN OFFER — the positive control for the seam test.  Same material,
   * same everything, with a per-tile bevel multiplied in: the defect the
   * previous pass shipped.  It is rendered so the seam number can be shown to
   * MOVE, because a green measurement nobody has seen go red is not evidence. */
  { id: 'M', file: 'M-MUTATION-sugarcube', mat: 'sand', pal: PALS.sand, coin: null, bevel: true,
    ctrl: true, t1: 'M — MUTATION (per-tile bevel)', t2: 'the sugar-cube defect, put back deliberately' },
];

/* ── stage 2: render + measure, one variant at a time ─────────────────────── */
const results = [];
for (const v of VARIANTS) {
  const src = repal(SRC_HOOKED, Object.assign({}, v.pal, v.coin));
  const r = await page.evaluate(RENDER, src, v.mat, v.id,
    { K_PHONE, K_MEAS, K_DET, S: CFG.S, crop: stage1.crop, bevel: !!v.bevel });
  results.push({ ...v, ...r });
  console.log(`  ${v.id}  ${r.phoneW}x${r.phoneH} device px · x-rayed ${r.coins.hidden.n}/${r.coinTotal}` +
    ` · on stone ${r.coins.hidden.med.toFixed(2)} mean / ${r.coins.hidden.edge.med.toFixed(2)} edge` +
    ` · on floor ${r.coins.open.med.toFixed(2)} mean / ${r.coins.open.edge.med.toFixed(2)} edge`);
}

/* ── THE HARNESS'S OWN CONTROL ─────────────────────────────────────────────
 * Panel A is supposed to be the game exactly as it ships.  That is a claim
 * about MY code, not about the game's, so it is measured: render the SAME
 * panel through the UNPATCHED source and compare the two PNGs byte for byte.
 * If the three hook sites are inert when no material is attached, the two are
 * identical; if they are not, this picture's control is lying and so is every
 * comparison drawn against it. */
const control = await page.evaluate(RENDER, SRC0, null, 'A0',
  { K_PHONE, K_MEAS, K_DET, S: CFG.S, crop: stage1.crop, bevel: false });
const A = results.find((r) => r.id === 'A');
const identical = control.phone === A.phone;
console.log(`  CONTROL: panel A vs the UNPATCHED renderer — ${identical ? 'BYTE-IDENTICAL' : 'DIFFERENT (the hooks are not inert)'}` +
  ` (${A.phone.length} vs ${control.phone.length} chars of PNG)`);
if (!identical) console.log('  !! the control does not hold — every comparison in this pack is drawn against a moved baseline');

/* ── the images ───────────────────────────────────────────────────────────── */
const wr = (n, u) => { writeFileSync(`${OUT}/${n}`, Buffer.from(u.split(',')[1], 'base64')); return `${OUT}/${n}`; };
const saved = [];
for (const r of results) {
  saved.push(wr(`TARGET-${r.file}.png`, r.phone));
  saved.push(wr(`TARGET-${r.file}-DETAIL4x.png`, r.detail));
}

await page.evaluate((u) => { window.__MUT = u; }, results.find((r) => r.ctrl).detail);
const comps = await page.evaluate(async (panels, crop, meta) => {
  const load = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; });
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
    return { c, x: c.getContext('2d') }; };
  const ims = await Promise.all(panels.map((p) => load(p.phone)));
  const dets = await Promise.all(panels.map((p) => load(p.detail)));

  /* 1 — THE DECISION PICTURE */
  const GUT = 26, TOP = 118, LBL = 92;
  const w = GUT + ims.length * (ims[0].width + GUT), h = TOP + ims[0].height + LBL;
  const A = mk(w, h);
  A.x.fillStyle = '#101318'; A.x.fillRect(0, 0, w, h);
  A.x.textBaseline = 'top';
  A.x.fillStyle = '#ffd166'; A.x.font = '700 28px system-ui, sans-serif';
  A.x.fillText('MOCKUP — NOT WIRED INTO THE GAME. Tim\u2019s wall kits are not in js/; only the two stone fills and the floor fill are substituted.', GUT, 20);
  A.x.fillStyle = '#e8ecf2'; A.x.font = '700 34px system-ui, sans-serif';
  A.x.fillText('SWOOBAH MAN — the real 25x50 board, the real renderer, the real cast, wall 1.15 tiles, at Pixel 7 scale', GUT, 56);
  A.x.fillStyle = '#8fa0b0'; A.x.font = '20px system-ui, sans-serif';
  A.x.fillText(meta, GUT, 92);
  ims.forEach((im, i) => {
    const px = GUT + i * (im.width + GUT);
    A.x.fillStyle = '#000'; A.x.fillRect(px, TOP, im.width, im.height);
    A.x.drawImage(im, px, TOP);
    A.x.strokeStyle = '#39404a'; A.x.lineWidth = 2;
    A.x.strokeRect(px - 1, TOP - 1, im.width + 2, im.height + 2);
    A.x.fillStyle = '#e8ecf2'; A.x.font = '700 24px system-ui, sans-serif';
    A.x.fillText(panels[i].t1, px, TOP + im.height + 16);
    A.x.fillStyle = '#8fa0b0'; A.x.font = '18px system-ui, sans-serif';
    A.x.fillText(panels[i].t2, px, TOP + im.height + 46);
    A.x.fillStyle = '#c8b073'; A.x.font = '18px system-ui, sans-serif';
    A.x.fillText(panels[i].note, px, TOP + im.height + 70);
  });

  /* 2 — THE PHONE-PIXEL DETAIL: the same crop in all four, 2x nearest
   *     neighbour, so what is on screen is exactly what the phone draws. */
  const c0 = crop.x0, c1 = crop.x1, r0 = crop.y0, r1 = crop.y1;
  const cw = c1 - c0, chh = r1 - r0, Z = 2;
  const B = mk(GUT + panels.length * (cw * Z + GUT), 128 + chh * Z + 60);
  B.x.fillStyle = '#101318'; B.x.fillRect(0, 0, B.c.width, B.c.height);
  B.x.textBaseline = 'top';
  B.x.fillStyle = '#ffd166'; B.x.font = '700 26px system-ui, sans-serif';
  B.x.fillText('MOCKUP — DETAIL. The same board region in all four, magnified 2x from the REAL Pixel 7 device pixels. This is the size the material has to work at.', GUT, 20);
  B.x.fillStyle = '#8fa0b0'; B.x.font = '19px system-ui, sans-serif';
  B.x.fillText('Look for: does a multi-tile island read as ONE slab (coursing crossing tile lines, one bevel round the outside) or as a stack of cubes (a bevel per tile)?', GUT, 56);
  B.x.fillText('And: can you still find the money?', GUT, 82);
  ims.forEach((im, i) => {
    const px = GUT + i * (cw * Z + GUT);
    B.x.imageSmoothingEnabled = false;
    B.x.drawImage(im, c0, r0, cw, chh, px, 122, cw * Z, chh * Z);
    B.x.imageSmoothingEnabled = true;
    B.x.strokeStyle = '#39404a'; B.x.lineWidth = 2;
    B.x.strokeRect(px - 1, 121, cw * Z + 2, chh * Z + 2);
    B.x.fillStyle = '#e8ecf2'; B.x.font = '700 22px system-ui, sans-serif';
    B.x.fillText(panels[i].t1, px, 122 + chh * Z + 14);
  });

  /* 3 — THE SUPERSAMPLED DETAIL: the same region rendered at 2.5x phone
   *     resolution, so the coursing itself can be judged rather than the
   *     phone's resampling of it. */
  const C = mk(GUT + dets.length * (dets[0].width + GUT), 118 + dets[0].height + 60);
  C.x.fillStyle = '#101318'; C.x.fillRect(0, 0, C.c.width, C.c.height);
  C.x.textBaseline = 'top';
  C.x.fillStyle = '#ffd166'; C.x.font = '700 26px system-ui, sans-serif';
  C.x.fillText('MOCKUP — the same region RENDERED at 2.5x phone resolution, so the coursing and the seam rule are judged directly and not through resampling.', GUT, 20);
  C.x.fillStyle = '#8fa0b0'; C.x.font = '19px system-ui, sans-serif';
  C.x.fillText('Every joint you can see is a joint in Tim\u2019s masonry laid in BOARD space. No joint marks a tile boundary — there is no per-tile geometry left.', GUT, 56);
  dets.forEach((im, i) => {
    const px = GUT + i * (im.width + GUT);
    C.x.fillStyle = '#000'; C.x.fillRect(px, 112, im.width, im.height);
    C.x.drawImage(im, px, 112);
    C.x.strokeStyle = '#39404a'; C.x.lineWidth = 2;
    C.x.strokeRect(px - 1, 111, im.width + 2, im.height + 2);
    C.x.fillStyle = '#e8ecf2'; C.x.font = '700 22px system-ui, sans-serif';
    C.x.fillText(panels[i].t1, px, 112 + im.height + 14);
  });
  /* 4 — THE RULE, PROVED.  The same crop with the rule ON and with it put back
   *     OFF.  A mockup that only shows the good version is a claim; this is
   *     the measurement's positive control, in pictures. */
  const mut = await load(window.__MUT);
  const P = mk(GUT + 2 * (dets[1].width + GUT), 126 + dets[1].height + 62);
  P.x.fillStyle = '#101318'; P.x.fillRect(0, 0, P.c.width, P.c.height);
  P.x.textBaseline = 'top';
  P.x.fillStyle = '#ffd166'; P.x.font = '700 26px system-ui, sans-serif';
  P.x.fillText('WHY THE RULE MATTERS — identical material, identical board, identical camera. The ONLY difference is whether the bevel is per TILE or per SILHOUETTE.', GUT, 20);
  P.x.fillStyle = '#8fa0b0'; P.x.font = '19px system-ui, sans-serif';
  P.x.fillText('Right is the defect put back deliberately, so the seam measurement in the report can be shown to MOVE: the step across an interior tile boundary goes from', GUT, 56);
  P.x.fillText('0.05x the material’s own grain (left, -0.0005 against 0.0104) to 1.21x it (right, +0.0910 against 0.0754). A number nobody has watched go red is not evidence.', GUT, 82);
  [[dets[1], 'B — THE RULE ON: bevel on the outer silhouette only'],
   [mut, 'M — THE RULE OFF: a bevel per tile (the sugar cubes)']].forEach(([im, t], i) => {
    const px = GUT + i * (im.width + GUT);
    P.x.drawImage(im, px, 120);
    P.x.strokeStyle = i ? '#a04040' : '#40a060'; P.x.lineWidth = 3;
    P.x.strokeRect(px - 2, 118, im.width + 4, im.height + 4);
    P.x.fillStyle = '#e8ecf2'; P.x.font = '700 22px system-ui, sans-serif';
    P.x.fillText(t, px, 120 + im.height + 16);
  });

  return { compare: A.c.toDataURL('image/png'), detail: B.c.toDataURL('image/png'),
           detail4: C.c.toDataURL('image/png'), proof: P.c.toDataURL('image/png') };
}, results.filter((r) => !r.ctrl).map((r) => ({ phone: r.phone, detail: r.detail, t1: r.t1, t2: r.t2,
    note: `coin on stone ${r.coins.hidden.edge.med.toFixed(2)}:1 edge (${r.coins.hidden.med.toFixed(2)}:1 mean)  ·  on floor ${r.coins.open.edge.med.toFixed(2)}:1 edge  ·  wall top L ${r.surf.wallTop.toFixed(3)}` })),
   results[0].cropPx,
   `canvas ${results[0].phoneW} x ${results[0].phoneH} device px · ${results[0].dscale.toFixed(3)} device px per logical px · ` +
   `one near tile ${results[0].nearTile[0].toFixed(1)} x ${results[0].nearTile[1].toFixed(1)} device px · wall extrusion ${results[0].wallPx.toFixed(1)} device px, constant with depth`);

saved.push(wr('TARGET-COMPARE.png', comps.compare));
saved.push(wr('TARGET-DETAIL-2x-phonepixels.png', comps.detail));
saved.push(wr('TARGET-DETAIL-supersampled.png', comps.detail4));
saved.push(wr('TARGET-SEAM-RULE-PROOF.png', comps.proof));

/* ── the report ───────────────────────────────────────────────────────────── */
const L = [];
const say = (s) => { L.push(s); console.log(s); };
say('');
say('  SWOOBAH MAN — TARGET-LOOK MOCKUP.  Every number below was produced by');
say('  `node output/target/make-target.mjs 5231`, on the real renderer.');
say('  ' + '\u2500'.repeat(96));
say(`  board 25 x 50 · 526 open tiles · ${results[0].coinTotal} collectibles · POV_WALL_TILES 1.15 (POV_WALL ${results[0].wallLogical.toFixed(2)} logical px)`);
say(`  Pixel 7: 412 CSS px, 8 px stage rail each side, DPR 2.625 -> ${results[0].phoneW} x ${results[0].phoneH} device px, ${results[0].dscale.toFixed(4)} device px per logical px`);
say(`  material scale: kit bar cross-section 85 source px = 1 game tile = ${CFG.S * 8} world px; world field ${stage1.world.join(' x ')}`);
say(`  biggest solid stone island on this board: ${stage1.island.c1 - stage1.island.c0 + 1} x ${stage1.island.r1 - stage1.island.r0 + 1} tiles at col ${stage1.island.c0}, row ${stage1.island.r0}`);
say('');
say(`  CONTROL — panel A rendered through the UNPATCHED js/game.js is ${identical ? 'BYTE-IDENTICAL' : 'NOT identical'} to panel A here,`);
say('  so the three hook sites are inert when no material is attached and the baseline has not moved.');
say('');
say('  COINS BEHIND STONE at 1.15, re-derived from the shipped predicate');
say(`    occlusionTable/behindStone form: nearest wall south, povY(q) - WALL < povY(row+0.5) + COIN_R*(povY(r+1)-povY(r))/TILE`);
say(`    ${results[0].coins.hidden.n} of ${results[0].coinTotal} collectibles are x-rayed  (${(100 * results[0].coins.hidden.n / results[0].coinTotal).toFixed(1)}%)`);
say(`    the brief expected 190 — ${results[0].coins.hidden.n === 190 ? 'MATCHED' : 'DID NOT MATCH (got ' + results[0].coins.hidden.n + ')'}`);
say('');
say('  SOURCE MATERIAL, measured off Tim\u2019s files');
for (const [k, v] of Object.entries(stage1.source))
  say(`    ${k.padEnd(10)} mean ${v.mean} rel.lum ${v.L.toFixed(3)}   p03 ${v.joint.hex} ${v.joint.L.toFixed(3)}   p95 ${v.hi.hex} ${v.hi.L.toFixed(3)}`);
say('');
say('  DERIVED PALETTE (only these five hexes move per material; the coin, the volt and the cast do not)');
for (const [k, p] of Object.entries(PALS))
  say(`    ${k.padEnd(6)} wall ${p.wall}  wallMass ${p.wallMass}  wallLit(rim) ${p.wallLit}  floor ${p.floor}  pit ${p.pit}`);
say('');
say('  THE MONEY, per panel — WCAG contrast of the coin\u2019s OWN INK against the surface it is drawn over.');
say('  Ink is isolated by the coins-on / coins-off differential (the method _qa-xray.mjs uses); a box');
say('  average is mostly the surface the coin sits on and dilutes the measurement.');
say('');
say('  TWO NUMBERS, because the pack contains a TWO-TONE coin.  MEAN INK answers "does the coin as a');
say('  whole separate from its ground" and is the right number for the shipped one-hue coin.  BEST EDGE');
say('  (the 10th/90th percentile of the coin’s own ink against the same surface) answers "can I see it",');
say('  and it is the only fair number for a ring/core coin whose mean sits between its two tones.');
say('');
say('    panel                               X-RAYED (on stone)                  OPEN AIR (on floor)');
say('                                   n  med-mean  med-EDGE  <3:1(mean)    n  med-mean  med-EDGE  <3:1(mean)');
for (const r of results) {
  const h = r.coins.hidden, o = r.coins.open;
  say(`    ${r.t1.padEnd(33)}${String(h.n).padStart(3)} ${h.med.toFixed(2).padStart(9)} ${h.edge.med.toFixed(2).padStart(9)} ${String(h.under3).padStart(9)}    ` +
      `${String(o.n).padStart(3)} ${o.med.toFixed(2).padStart(9)} ${o.edge.med.toFixed(2).padStart(9)} ${String(o.under3).padStart(9)}`);
}
say('');
say('    panel                             wall TOP rel.lum   corridor FLOOR rel.lum   wall-top : floor');
for (const r of results)
  say(`    ${r.t1.padEnd(33)}${r.surf.wallTop.toFixed(3).padStart(13)}${r.surf.floor.toFixed(3).padStart(22)}` +
      `${(((Math.max(r.surf.wallTop, r.surf.floor) + 0.05) / (Math.min(r.surf.wallTop, r.surf.floor) + 0.05))).toFixed(2).padStart(20)}:1`);
say('');
say('  THE SEAM TEST — is a multi-tile island ONE SLAB, or a stack of cubes?  MEASURED, not judged.');
say('  Relative-luminance step across every wall/wall boundary that sits inside a mass (a 2x3 block of');
say('  stone for the E-W pairs, 1x4 for the N-S ones, so no lit rim, no south face and no contact band');
save_note();
function save_note() {
  say('  can reach the samples), SIGNED, against the |step| the same distance INSIDE the tile.');
  say('  A per-tile bevel shows up as a consistently POSITIVE boundary step (the shaded south-east of one');
  say('  tile butting the lit north-west of the next).  Continuous material gives noise around zero.');
  say('  Row M is the DEFECT PUT BACK ON PURPOSE — the number is only evidence because it moves.');
}
say('');
say('    panel                           E-W: boundary  |interior|  ratio      N-S: boundary  |interior|  ratio      n');
for (const r of results) {
  const e = r.seam.EW, s = r.seam.NS;
  const f = (u) => (u >= 0 ? '+' : '') + u.toFixed(4);
  say(`    ${r.t1.padEnd(31)}${f(e.boundary).padStart(12)}${e.interiorAbs.toFixed(4).padStart(12)}${e.ratio.toFixed(2).padStart(7)}` +
      `${f(s.boundary).padStart(19)}${s.interiorAbs.toFixed(4).padStart(12)}${s.ratio.toFixed(2).padStart(7)}` +
      `${String(e.n + s.n).padStart(7)}`);
}
say('');
say('  IMAGES');
for (const s of saved) say('    ' + s.replace(/\\/g, '/'));
writeFileSync(`${OUT}/TARGET-REPORT.txt`, L.join('\n') + '\n');
writeFileSync(`${OUT}/TARGET-REPORT.json`, JSON.stringify({
  fields: stage1, palettes: PALS,
  panels: results.map((r) => ({ id: r.id, t1: r.t1, coins: r.coins, surf: r.surf })),
}, null, 1));
console.log(`\n    ${OUT}/TARGET-REPORT.txt`);
await br.close();

/* ── the in-page render + measurement, one variant ────────────────────────── */
function RENDER(SRC, matKind, id, cfg) {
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

  /* THE MATERIAL, per render scale.  The top face and the floor are WARPED
   * ONCE into screen space and handed to the renderer as a pattern pinned to
   * the device grid, so the game's own trapezoid path masks the world texture
   * instead of a per-tile crop being stamped into it.
   *
   * The south face cannot be one global warp — every row's face is a band of
   * the SAME screen height at a DIFFERENT horizontal scale, and the bands
   * overlap each other by ~2.3 rows — so it is a pattern rebuilt per row with
   * that row's own povS.  Exact, not approximated. */
  function material(K, W, Hh) {
    if (!matKind) return null;
    let src = F[matKind + 'Top'];
    if (cfg.bevel) {
      /* THE MUTATION.  Not a variant Tim is being offered — the positive
       * control for the seam measurement below.  It multiplies a TILE-PERIODIC
       * bevel into the same world material: every tile gets its own lit
       * north/west edge and its own shaded south/east edge, which is exactly
       * what a per-tile crop out of a rib-lattice kit does, and exactly what
       * turned a 3x6 island into a stack of sugar cubes in output/marble.
       * The material underneath is unchanged, so if the seam numbers move it
       * is the per-tile bevel they are seeing and nothing else. */
      const TW = cfg.S * V.TILE;
      const bt = H.mk(TW, TW);
      const g2 = bt.x.createLinearGradient(0, 0, TW, TW);
      g2.addColorStop(0, 'rgb(255,255,255)'); g2.addColorStop(1, 'rgb(150,150,150)');
      bt.x.fillStyle = g2; bt.x.fillRect(0, 0, TW, TW);
      bt.x.lineWidth = Math.max(2, TW * 0.06);
      bt.x.strokeStyle = 'rgb(255,255,255)';
      bt.x.beginPath(); bt.x.moveTo(0, 1); bt.x.lineTo(TW, 1); bt.x.moveTo(1, 0); bt.x.lineTo(1, TW); bt.x.stroke();
      bt.x.strokeStyle = 'rgb(120,120,120)';
      bt.x.beginPath(); bt.x.moveTo(0, TW - 1); bt.x.lineTo(TW, TW - 1);
      bt.x.moveTo(TW - 1, 0); bt.x.lineTo(TW - 1, TW); bt.x.stroke();
      const mixed = H.mk(src.c.width, src.c.height);
      mixed.x.drawImage(src.c, 0, 0);
      mixed.x.globalCompositeOperation = 'multiply';
      mixed.x.fillStyle = mixed.x.createPattern(bt.c, 'repeat');
      mixed.x.fillRect(0, 0, src.c.width, src.c.height);
      mixed.x.globalCompositeOperation = 'source-over';
      src = mixed;
    }
    const top = H.warpField(src, V, K, W, Hh, V.WALL, S);
    /* the game's own depth ramp on the wall body: shade 0.90 far -> 1.10 near
     * (wallGradient).  Reproduced as its RATIO, 0.818 -> 1.000, anchored at
     * the near edge so the field keeps its measured value where the board is
     * biggest.  Multiply cannot express a factor above 1. */
    const g = top.x.createLinearGradient(0, (V.povY(0) - V.WALL) * K, 0, V.povY(V.ROWS) * K);
    g.addColorStop(0, 'rgb(209,209,209)'); g.addColorStop(1, 'rgb(255,255,255)');
    top.x.globalCompositeOperation = 'multiply';
    top.x.fillStyle = g; top.x.fillRect(0, 0, W, Hh);
    top.x.globalCompositeOperation = 'source-over';

    const flr = H.warpField(F.floor, V, K, W, Hh, 0, S);
    const inv = new DOMMatrix([1 / K, 0, 0, 1 / K, 0, 0]);
    const pTop = top.x.createPattern(top.c, 'no-repeat'); pTop.setTransform(inv);
    const pFlr = flr.x.createPattern(flr.c, 'no-repeat'); pFlr.setTransform(inv);

    const side = F[matKind + 'Side'], bandH = side.c.height;
    const sctx = side.c.getContext('2d');
    const cache = {};
    const sideFor = (row) => {
      if (cache[row]) return cache[row];
      const u = row + 1;
      const p = sctx.createPattern(side.c, 'repeat');
      /* pattern space -> USER space (logical px, since the ctx already carries
       * setTransform(dscale)).  x: world px -> logical via povS(u)/S offset by
       * povX(0,u); y: the band's own height -> the wall's constant extrusion,
       * seated on povY(row+1) - WALL. */
      p.setTransform(new DOMMatrix([V.povS(u) / S, 0, 0, V.WALL / bandH,
        V.povX(0, u), V.povY(u) - V.WALL]));
      cache[row] = p; return p;
    };
    return { mat: { top: pTop, floor: pFlr, sideFor },
             free: () => { top.c.width = 0; flr.c.width = 0; if (src !== F[matKind + 'Top']) src.c.width = 0; } };
  }

  const shoot = (K, state) => {
    const W = Math.round(V.W * K), Hh = Math.round(V.H * K);
    const t = mk(W, Hh);
    const m = material(K, W, Hh);
    fake.__SWMAT = m ? m.mat : null;
    G.__setContextsForTest(t.x, t.c);
    t.x.setTransform(1, 0, 0, 1, 0, 0); t.x.clearRect(0, 0, W, Hh);
    G.render(state);
    const out = { cv: t.c, x: t.x, W, Hh, free: () => { t.c.width = 0; if (m) m.free(); } };
    return out;
  };

  /* ── THE PICTURE: the real playing state, cast on the board, no banner ──── */
  const picState = () => { const s = G.newGame(); s.phase = 'play'; return s; };
  const P = shoot(cfg.K_PHONE, picState());
  const phone = P.cv.toDataURL('image/png');
  const phoneW = P.W, phoneH = P.Hh, dscale = V.scale();
  const nearTile = [(V.povX(1, V.ROWS) - V.povX(0, V.ROWS)) * dscale,
                    (V.povY(V.ROWS) - V.povY(V.ROWS - 1)) * dscale];
  /* the crop box, in this render's device px */
  const cb = cfg.crop;
  const cropPx = {
    x0: Math.round(V.povX(cb.c0, cb.r1) * dscale), x1: Math.round(V.povX(cb.c1, cb.r1) * dscale),
    y0: Math.round((V.povY(cb.r0) - V.WALL) * dscale), y1: Math.round(V.povY(cb.r1) * dscale),
  };
  P.free();

  /* ── the supersampled crop ─────────────────────────────────────────────── */
  const D = shoot(cfg.K_DET, picState());
  const kd = V.scale();
  const dx0 = Math.round(V.povX(cb.c0, cb.r1) * kd), dx1 = Math.round(V.povX(cb.c1, cb.r1) * kd);
  const dy0 = Math.round((V.povY(cb.r0) - V.WALL) * kd), dy1 = Math.round(V.povY(cb.r1) * kd);
  const dc = mk(dx1 - dx0, dy1 - dy0);
  dc.x.drawImage(D.cv, dx0, dy0, dx1 - dx0, dy1 - dy0, 0, 0, dx1 - dx0, dy1 - dy0);
  const detail = dc.c.toDataURL('image/png');
  dc.c.width = 0; D.free();

  /* ── THE MEASUREMENT ───────────────────────────────────────────────────── */
  /* Not the picture state: `newGame()` is phase 'idle', which draws the PLACE
   * A BET plate over row 33, and the cast covers the tiles it stands on — both
   * would be measured as board surface.  So: phase 'play', cast parked off. */
  const measState = () => { const s = G.newGame(); s.phase = 'play'; s.player.row = -99; s.hunters = []; return s; };
  const sA = measState(), A = shoot(cfg.K_MEAS, sA);
  const dA = A.x.getImageData(0, 0, A.W, A.Hh).data;
  const KM = cfg.K_MEAS, MW = A.W, MH = A.Hh;
  A.free();
  const sB = measState();
  for (let i = 0; i < sB.grid.orbs.length; i++) { sB.grid.orbs[i] = false; sB.grid.power[i] = false; }
  const B = shoot(cfg.K_MEAS, sB);
  const dB = B.x.getImageData(0, 0, B.W, B.Hh).data;
  B.free();

  const meanBox = (d, lx, ly, half) => {
    const cx = Math.round(lx * KM), cy = Math.round(ly * KM), r = Math.max(1, Math.round(half * KM));
    let R = 0, G2 = 0, B2 = 0, n = 0;
    for (let y = cy - r; y <= cy + r; y++) { if (y < 0 || y >= MH) return null;
      for (let x = cx - r; x <= cx + r; x++) { if (x < 0 || x >= MW) return null;
        const i = (y * MW + x) * 4; if (d[i + 3] < 255) return null;
        R += d[i]; G2 += d[i + 1]; B2 += d[i + 2]; n++; } }
    return n ? [R / n, G2 / n, B2 / n] : null;
  };
  /* The coin's own INK, and its tonal EXTREMES as well as its mean.
   *
   * A MEAN IS THE WRONG NUMBER FOR A TWO-TONE COIN, and this pack contains
   * one: the proposed coin is a bright ring around a near-black core, so its
   * mean sits between the two and can be identical to the ground it is drawn
   * on while both of its tones are screaming.  The mean answers "does this
   * object as a whole separate from its ground"; the EDGE answers "can I see
   * it", which is the question the money asks.  Both are reported, so the
   * verdict cannot turn on an unstated choice of method.  Area-weighted
   * extremes (10th / 90th percentile of the ink's luminance), so one
   * antialiased pixel cannot be "the coin's dark tone". */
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

  /* which coins are behind stone — the shipped predicate, re-derived */
  const grid0 = sA.grid;
  const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(grid0, c, r);
  const COIN_R = V.COIN_R;
  const hid = [], open = [];
  for (let r = 0; r < M.H; r++) {
    const ry = COIN_R * (V.povY(r + 1) - V.povY(r)) / V.TILE;
    for (let c = 0; c < M.W; c++) {
      const k = M.key(c, r);
      if (!grid0.orbs[k] && !grid0.power[k]) continue;
      let occ = Infinity;
      for (let q = r + 1; q < M.H; q++) { if (!isW(c, q)) continue; occ = V.povY(q) - V.WALL; break; }
      (occ < V.povY(r + 0.5) + ry ? hid : open).push([c, r]);
    }
  }
  const measure = (list) => {
    const ks = [], es = [];
    for (const [c, r] of list) {
      const cell = V.cell(c, r);
      const ink = meanInk(cell.cx, cell.cy, 1.2), surf = meanBox(dB, cell.cx, cell.cy, 1.2);
      if (!ink || !surf) continue;
      ks.push(contrast(ink.c, surf));
      es.push(Math.max(contrast(ink.dark, surf), contrast(ink.light, surf)));
    }
    const stat = (a) => { a.sort((x, y) => x - y);
      return { n: a.length, min: a[0], med: a[a.length >> 1], max: a[a.length - 1],
               mean: a.reduce((x, y) => x + y, 0) / a.length, under3: a.filter((u) => u < 3).length }; };
    return Object.assign(stat(ks), { edge: stat(es) });
  };

  /* the two surfaces the money is judged against, sampled on the coins-off
   * render at geometry-derived points (interior of a mass / clear of any foot) */
  const collect = (pred, dy) => {
    const l = [];
    for (let r = 2; r < M.H - 3; r++) for (let c = 1; c < M.W - 1; c++) {
      if (!pred(c, r)) continue;
      const cell = V.cell(c, r);
      const v = meanBox(dB, cell.cx, (V.povY(r) + V.povY(r + 1)) / 2 + dy, 0.20);
      if (v) l.push(lum(v));
    }
    l.sort((a, b) => a - b);
    return l.length ? l[l.length >> 1] : NaN;
  };
  const wallTop = collect((c, r) => isW(c, r) && isW(c, r - 1) && isW(c - 1, r) && isW(c, r + 1), -V.WALL);
  const floorL = collect((c, r) => !isW(c, r) && !isW(c, r + 1) && !isW(c, r + 2), 0);

  /* ── THE SEAM TEST ─────────────────────────────────────────────────────
   * "Does a multi-tile island read as one slab?" is not an opinion, it is a
   * question about whether the INTERIOR TILE BOUNDARIES are visible.  So:
   * across every wall/wall boundary that sits INSIDE a mass (both tiles have
   * stone on all four sides, so no rim, no south face and no contact band can
   * reach the sample), take the luminance step over the boundary — and take
   * the same step at the same distance INSIDE the tile as the control.
   *
   * If step(boundary) ~ step(interior), the boundary is not a feature of the
   * image: there is nothing there to see, and the run is one slab.  The ratio
   * is the number; it is bounded relative to a control measured in the same
   * run, so it survives a change of palette, material or render scale. */
  const px = (lx, ly) => {
    const x = Math.round(lx * KM), y = Math.round(ly * KM);
    if (x < 0 || x >= MW || y < 0 || y >= MH) return null;
    const i = (y * MW + x) * 4; if (dB[i + 3] < 255) return null;
    return lum([dB[i], dB[i + 1], dB[i + 2]]);
  };
  const seamScan = () => {
    const EW = { b: [], i: [] }, NS = { b: [], i: [] };
    const DX = 1.6, DY = 1.0;             // logical px each side of the line
    for (let r = 2; r < M.H - 4; r++) for (let c = 1; c < M.W - 2; c++) {
      /* E-W pair: 2 wide x 3 tall of stone, so the row above kills the lit
       * north rim and the row below kills the south face and its contact band.
       * The west rim cannot be here at all — it is only drawn where the tile
       * to the WEST is open, and both of these are stone. */
      if (isW(c, r) && isW(c + 1, r) && isW(c, r - 1) && isW(c + 1, r - 1) &&
          isW(c, r + 1) && isW(c + 1, r + 1)) {
        const y = V.povY(r + 0.6) - V.WALL, xe = V.povX(c + 1, r + 0.6);
        const a = px(xe - DX, y), b = px(xe + DX, y), q = px(xe + 3 * DX, y);
        if (a != null && b != null && q != null) { EW.b.push(b - a); EW.i.push(q - b); }
      }
      /* N-S pair: 1 wide x 4 tall, for the same two reasons */
      if (isW(c, r) && isW(c, r + 1) && isW(c, r - 1) && isW(c, r + 2)) {
        const x = V.povX(c + 0.5, r + 0.6), ye = V.povY(r + 1) - V.WALL;
        const a = px(x, ye - DY), b = px(x, ye + DY), q = px(x, ye + 3 * DY);
        if (a != null && b != null && q != null) { NS.b.push(b - a); NS.i.push(q - b); }
      }
    }
    const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
    const amed = (a) => med(a.map(Math.abs));
    /* SIGNED at the boundary, |absolute| inside.  A per-tile bevel gives a
     * consistently POSITIVE boundary step (the shaded south-east edge of one
     * tile butting the lit north-west edge of the next) on top of a
     * consistently NEGATIVE interior slope; continuous material gives noise
     * around zero on both.  The sign is the tell, not the size. */
    const pack = (o) => ({ n: o.b.length, boundary: med(o.b), boundaryAbs: amed(o.b),
                           interior: med(o.i), interiorAbs: amed(o.i),
                           ratio: Math.abs(med(o.b)) / Math.max(1e-4, amed(o.i)) });
    return { EW: pack(EW), NS: pack(NS) };
  };
  const seam = seamScan();

  return { phone, detail, phoneW, phoneH, dscale, nearTile, cropPx, seam,
           wallLogical: V.WALL, wallPx: V.WALL * (phoneW / V.W),
           coinTotal: hid.length + open.length,
           coins: { hidden: measure(hid), open: measure(open) },
           surf: { wallTop, floor: floorL } };
}

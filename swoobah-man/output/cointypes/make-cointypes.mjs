/* make-cointypes.mjs — THE COIN BAKE-OFF.  SIX TYPES, ONE BOARD, ONE CAMERA.
 *
 *   cd swoobah-man && node output/cointypes/make-cointypes.mjs 5231
 *
 * ── WHAT THIS IS ───────────────────────────────────────────────────────────
 * Tim asked for "a preview first with different type so i can pick".  This
 * renders SIX coin designs on the REAL 25x50 board, through the REAL renderer,
 * at the REAL camera (POV_WALL_TILES 1.15), wearing Tim's REAL sandbrick, and
 * measures each one's contrast the same way output/target/make-target.mjs
 * does — by the coins-on / coins-off differential, never a sample box.
 *
 * NOTHING IN js/ IS TOUCHED.  js/game.js is read from `git show HEAD:` and six
 * lines are substituted in the STRING: three are output/target's material
 * hooks (the two stone fills and the floor fill), three are new and all three
 * are inert unless a coin type is attached:
 *
 *    coinPaths   -> hand the batch to root.__SWCOIN.draw if one is attached
 *    drawCoinRow -> publish this row's povS to the coin type (it needs it to
 *                   recover the world radius; see coins.mjs)
 *    drawCoinRow -> feed behindStone the TYPE'S OWN lowest visible pixel, and
 *                   push the coin at the TYPE'S OWN lift
 *
 * The third is the one that matters: "how many coins does stone still cover"
 * is a different answer for a coin that floats and for a coin that lies flat,
 * and asking it of the shipped flat geometry would have made every type
 * measure 190.
 *
 * ── HOW THE MONEY IS MEASURED, AND WHY IT IS NOT THE X-RAY COUNT ───────────
 * The 190 coins with stone in front of them are a property of the BOARD, not
 * of the coin: same tiles for every type.  So the two populations are fixed
 * ONCE, from the shipped flat-coin predicate, and every type is measured on
 * the SAME two sets — otherwise a coin that lifts out of trouble would be
 * scored on a different, easier board than one that does not.
 *
 * Each coin's INK is isolated by rendering the board twice (coins on, coins
 * off) and keeping only the pixels that changed, then compared against the
 * coins-off surface in the same box.  The box follows the coin's LIFT, so a
 * floating sphere is measured against the stone it floats over rather than
 * against the tile it belongs to.
 *
 * READ-ONLY on js/, on input/, on output/target/ and on every tracked file.
 * Writes only into output/cointypes/.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { FIELD_SRC } from '../target/fields.mjs';
import { BUILD_SRC, SPLIT, FILES, CFG, HELPERS } from '../target/build.mjs';
import { COIN_SRC } from './coins.mjs';

const PORT = process.argv[2] || '5231';
const OUT = 'output/cointypes';
mkdirSync(OUT, { recursive: true });

/* the same phone the target pack was built for: Pixel 7, 412 CSS px wide, 8 px
 * stage rail each side (styles.css --stage-pad-x), DPR 2.625. */
const K_PHONE = (412 - 16) / 202 * 2.625;
const K_MEAS = 6;                 // the measurement scale _qa-xray.mjs uses
const LIFT = 8.16;                // logical px — output/target/lift.mjs 5231

const uri = (p) => `data:image/${p.toLowerCase().endsWith('.png') ? 'png' : 'jpeg'};base64,` +
  readFileSync(p).toString('base64');
const IMG = Object.fromEntries(Object.entries(FILES).map(([k, v]) => [k, uri(v)]));

/* ── the source, from HEAD, and the six substitutions ──────────────────────*/
const SRC0 = execSync('git show HEAD:swoobah-man/js/game.js',
  { cwd: '..', maxBuffer: 64 * 1024 * 1024 }).toString();

const HOOKS = [
  /* the three MATERIAL hooks — byte-for-byte output/target/make-target.mjs's */
  ['    var grad = wallGradient(ctx, body);',
   '    var grad = (root.__SWMAT && root.__SWMAT.top) || wallGradient(ctx, body);'],
  ['    var mass = flash ? PAL.wall : PAL.wallMass;',
   '    var mass = (root.__SWMAT && root.__SWMAT.sideFor) ? root.__SWMAT.sideFor(row) : (flash ? PAL.wall : PAL.wallMass);'],
  ['    x.fillStyle = PAL.floor;',
   '    x.fillStyle = (root.__SWMAT && root.__SWMAT.floor) || PAL.floor;'],
  /* the three COIN hooks */
  ['  function coinPaths(x, list, rx, ry, dead, xray) {\n    var i, cx, cy;',
   '  function coinPaths(x, list, rx, ry, dead, xray) {\n' +
   '    if (root.__SWCOIN) { root.__SWCOIN.draw(x, list, rx, ry, dead, xray, PAL); return; }\n' +
   '    var i, cx, cy;'],
  ['    var sc = povS(row + 0.5), sq = rowSquash(row);',
   '    var sc = povS(row + 0.5), sq = rowSquash(row);\n' +
   '    if (root.__SWCOIN) root.__SWCOIN.sc = sc;'],
  ['      var hid = behindStone(s.grid, c, row, COIN_R * sc * sq);\n' +
   '      if (isOrb) { (hid ? dotsX : dots).push(cx, cy); }\n' +
   '      else { (hid ? powX : pow).push(cx, cy); }',
   '      var _CT = root.__SWCOIN, _rx = COIN_R * sc, _ry = COIN_R * sc * sq;\n' +
   '      var hid = behindStone(s.grid, c, row, _CT ? _CT.halfBelow(_rx, _ry) : _ry);\n' +
   '      var _dy = _CT ? _CT.dy(_rx, _ry) : 0;\n' +
   '      if (isOrb) { (hid ? dotsX : dots).push(cx, cy + _dy); }\n' +
   '      else { (hid ? powX : pow).push(cx, cy + _dy); }'],
];
function hook(src) {
  let out = src;
  for (const [a, b] of HOOKS) {
    const n = out.split(a).length - 1;
    if (n !== 1) throw new Error(`hook site must appear exactly once, found ${n}: ${a.trim().slice(0, 60)}`);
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
console.log(`  js/game.js from HEAD: ${SRC0.length} bytes -> ${SRC_HOOKED.length}; 6 hook sites, each found exactly once`);

const br = await puppeteer.launch({ channel: 'chrome', headless: 'new',
  args: ['--no-sandbox', '--force-color-profile=srgb', '--js-flags=--max-old-space-size=4096'] });
const page = await br.newPage();
page.on('pageerror', (e) => console.log('  [pageerror]', e.message));
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

/* ── stage 1: Tim's material, built exactly as output/target builds it ───── */
const stage1 = await page.evaluate(async (FSRC, BSRC, HELP, IMGS, SPLITS, cfg) => {
  const H = new Function(FSRC + ';' + HELP)();
  const buildAll = new Function(FSRC + BSRC + ';return buildAll;')();
  const { F, report } = await buildAll(H, IMGS, SPLITS, cfg);
  window.__H = H; window.__F = F; window.__CACHE = {};
  return { world: report.world, source: report.source };
}, FIELD_SRC, BUILD_SRC, HELPERS, IMG, SPLIT, CFG);
console.log(`  fields ${stage1.world.join('x')} world px`);

const S = stage1.source;
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const hex = (a) => '#' + a.map((u) => Math.max(0, Math.min(255, Math.round(u))).toString(16).padStart(2, '0')).join('');
const mul = (h, f) => hex(rgb(h).map((u) => u * f));
const PALS = {
  sand: { wall: S.sandCrown.mean, wallMass: S.sandSide.mean, wallLit: mul(S.sandCrown.hi.hex, 1.12),
          floor: S.floor.mean, pit: mul(S.floor.joint.hex, 0.42) },
  marb: { wall: S.marbCrown.mean, wallMass: S.marbSide.mean, wallLit: mul(S.marbCrown.hi.hex, 1.12),
          floor: S.floor.mean, pit: mul(S.floor.joint.hex, 0.42) },
};

/* ── THE SIX TYPES ────────────────────────────────────────────────────────
 * `kind: null` is the CONTROL: the shipped coinPaths runs untouched, x-ray
 * branch and all.  The other five replace the paint in BOTH branches, because
 * a coin type is a design proposal and the x-ray treatment is a separate
 * decision that would otherwise hide the shape being judged. */
const TYPES = [
  { n: 1, id: 'flat-disc', sh: '1  FLAT DISC (as it ships)', kind: 'disc', t1: '1 — FLAT DISC (as it ships)',
    t2: 'flat ellipse lying on the ground · seat / face / slash · the x-ray branch intact' },
  { n: '1b', id: 'flat-disc-noxray', sh: '1b FLAT DISC, x-ray OFF [DIAG]', kind: 'disc', noXray: true, diag: true,
    t1: '1b — DIAGNOSTIC: the same disc, x-ray branch OFF',
    t2: 'NOT AN OFFER. The shipped coin drawn at FULL strength over stone too — it isolates the shape from the dimming' },
  { n: 2, id: 'ring-core', sh: '2  FLAT RING + DARK CORE', kind: 'ring', t1: '2 — FLAT RING + DARK CORE',
    t2: 'bright gold annulus round a near-black core #1e1403 · still flat on the ground' },
  { n: 3, id: 'sphere', sh: '3  FLOATING SPHERE', kind: 'sphere', t1: '3 — FLOATING SPHERE',
    t2: `a ball, NW key + SE terminator, lifted ${LIFT} logical px (1.02 tiles) · seat becomes its ground shadow` },
  { n: 4, id: 'on-edge', sh: '4  COIN ON EDGE', kind: 'edge', t1: '4 — COIN ON EDGE (the Sonic ring)',
    t2: 'a vertical disc standing on its rim · rim light along the upper edge · NOT lifted' },
  { n: 5, id: 'gem', sh: '5  FACETED GEM', kind: 'gem', t1: '5 — FACETED GEM',
    t2: 'eight hard facets, each flat-shaded off the NW key · base on the ground' },
  { n: 6, id: 'chip', sh: '6  THICK TOKEN / CHIP', kind: 'chip', t1: '6 — THICK TOKEN / CHIP',
    t2: 'a short cylinder lying flat · visible rim thickness, lit top face · not floating' },
  /* NOT AN OFFER — the MECHANISM PROOF.  Type 4 with its struck face marked in
   * the ring coin's #1e1403 instead of PAL.orbLo, and nothing else changed.
   * If it lands near type 2 then what wins this bake-off is the DARK VALUE on
   * the coin's face and not the silhouette, and every shape in the pack can be
   * rescued the same way — which is a far more useful answer for Tim than
   * "pick number 2". */
  { n: '4c', id: 'on-edge-darkcore', sh: '4c ON EDGE + #1e1403 [DIAG]', kind: 'edgecore', diag: true,
    t1: '4c — DIAGNOSTIC: type 4 with a #1e1403 hole',
    t2: 'NOT AN OFFER. Type 4 with ONE change — the struck face in the ring coin’s near-black instead of orbLo' },
];

/* ── stage 2: pick the detail crop — it must contain BOTH populations ───── */
const crop = await page.evaluate((SRC) => {
  const fake = Object.create(window);
  const G = new Function('window', 'document', SRC + '\n;return window.SwoobahGame;')(fake, undefined);
  const V = G.VIEW, M = window.SwoobahMaze;
  const st = G.newGame(), grid = st.grid;
  const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(grid, c, r);
  const stone = [], air = [];
  /* THE LIFT A GIVEN SHAPE NEEDS.  lift.mjs answered this for a flat ellipse
   * whose lowest pixel is ry below its centre (0.58 far, 0.87 near).  A BALL's
   * lowest pixel is rV = COIN_R = 1.45 below its centre AT EVERY DEPTH, because
   * vertical world px do not shrink — so it needs (1.45 - ry) MORE lift than
   * the number that pack quotes.  Both are computed, from the same walls. */
  let needFlat = 0, needBall = 0;
  for (let r = 0; r < M.H; r++) {
    const ry = V.COIN_R * (V.povY(r + 1) - V.povY(r)) / V.TILE;
    for (let c = 0; c < M.W; c++) {
      const k = M.key(c, r);
      if (!grid.orbs[k] && !grid.power[k]) continue;
      let occ = Infinity;
      for (let q = r + 1; q < M.H; q++) { if (!isW(c, q)) continue; occ = V.povY(q) - V.WALL; break; }
      const cy = V.povY(r + 0.5);
      (occ < cy + ry ? stone : air).push([c, r]);
      if (occ < Infinity) {
        needFlat = Math.max(needFlat, cy + ry - occ);
        needBall = Math.max(needBall, cy + V.COIN_R - occ);
      }
    }
  }
  /* THE CROP HAS TO CONTAIN BOTH, or the picture cannot show the difference
   * it exists to show.  Near half of the board only — those are the biggest
   * coins on screen and the ones a phone actually resolves. */
  const CW = 9, CH = 12;
  let best = { score: -1 };
  for (let r0 = 26; r0 <= M.H - CH - 2; r0++) for (let c0 = 0; c0 <= M.W - CW; c0++) {
    const inb = (l) => l.filter(([c, r]) => c >= c0 && c < c0 + CW && r >= r0 && r < r0 + CH).length;
    const a = inb(stone), b = inb(air);
    const score = Math.min(a, b) * 100 + a + b;
    if (a >= 2 && b >= 2 && score > best.score) best = { score, c0, r0, nStone: a, nAir: b };
  }
  return { ...best, c1: best.c0 + CW, r1: best.r0 + CH, nStoneTot: stone.length, nAirTot: air.length,
           needFlat, needBall, COIN_R: V.COIN_R };
}, SRC0);
console.log(`  detail crop cols ${crop.c0}-${crop.c1} rows ${crop.r0}-${crop.r1}` +
  ` · ${crop.nStone} coins over stone + ${crop.nAir} in open air` +
  ` · board totals ${crop.nStoneTot} / ${crop.nAirTot}`);
console.log(`  LIFT to clear every wall: flat ellipse ${crop.needFlat.toFixed(2)} logical px (lift.mjs says 8.16)` +
  ` · BALL ${crop.needBall.toFixed(2)} logical px`);

/* ── stage 3: render + measure ────────────────────────────────────────────*/
const MATS = [
  { key: 'sand', pal: PALS.sand, label: 'SANDBRICK', file: 'sandbrick' },
  { key: 'marb', pal: PALS.marb, label: 'CARRARA MARBLE', file: 'carrara' },
];
const results = {};
for (const mt of MATS) {
  results[mt.key] = [];
  for (const v of TYPES) {
    const src = repal(SRC_HOOKED, mt.pal);
    const r = await page.evaluate(RENDER, src, mt.key, { kind: v.kind, noXray: !!v.noXray },
      { K_PHONE, K_MEAS, S: CFG.S, crop, LIFT, COIN_SRC });
    results[mt.key].push({ ...v, ...r });
    console.log(`  ${mt.file.padEnd(9)} ${String(v.n).padEnd(2)} ${v.id.padEnd(17)} occluded ${String(r.occl).padStart(3)}/${r.coinTotal}` +
      ` · STONE ${r.stone.med.toFixed(2)} mean / ${r.stone.edge.med.toFixed(2)} edge` +
      ` · FLOOR ${r.open.med.toFixed(2)} mean / ${r.open.edge.med.toFixed(2)} edge` +
      (r.clip ? `  [!! ${r.clip} ink px on the sample-box border]` : ''));
  }
}

/* ── THE HARNESS'S TWO CONTROLS ───────────────────────────────────────────
 * Both are run on the TEAL board with no material attached, because the
 * unpatched renderer has no material hooks and so cannot draw Tim's stone at
 * all — comparing a textured render against it would only prove that stone is
 * not a flat colour, which is not in question.
 *
 *   C1  the six hook sites are INERT.  Patched source, nothing attached, vs
 *       the unpatched HEAD source.  If these differ, every panel in the pack
 *       is drawn against a baseline that moved.
 *   C2  panel 1 IS the shipped coin.  Patched source with coins.mjs's `disc`
 *       attached, vs the unpatched HEAD source.  If these differ, my
 *       transcription of coinPaths is not the shipped one and "as it ships" is
 *       a claim rather than a control. */
const cfgCtl = { K_PHONE, K_MEAS, S: CFG.S, crop, LIFT, COIN_SRC, phoneOnly: true };
const cRaw = await page.evaluate(RENDER, SRC0, null, null, cfgCtl);
const cInert = await page.evaluate(RENDER, SRC_HOOKED, null, null, cfgCtl);
const cDisc = await page.evaluate(RENDER, SRC_HOOKED, null, { kind: 'disc' }, cfgCtl);
const C1 = cInert.phone === cRaw.phone, C2 = cDisc.phone === cRaw.phone;
const P1 = results.sand[0];
console.log(`  CONTROL 1 — the six hooks are inert: ${C1 ? 'BYTE-IDENTICAL' : 'DIFFERENT — THE HOOKS ARE NOT INERT'}`);
console.log(`  CONTROL 2 — panel 1 is the shipped coin: ${C2 ? 'BYTE-IDENTICAL' : 'DIFFERENT — THE TRANSCRIPTION IS NOT THE SHIPPED coinPaths'}`);

/* ── the images ───────────────────────────────────────────────────────────*/
const wr = (n, u) => { writeFileSync(`${OUT}/${n}`, Buffer.from(u.split(',')[1], 'base64')); return `${OUT}/${n}`; };
const saved = [];
for (const mt of MATS) for (const r of results[mt.key])
  saved.push(wr(`COINTYPE-${r.n}-${r.id}-${mt.file}.png`, r.phone));

const note = (r) => `on STONE ${r.stone.edge.med.toFixed(2)}:1 edge / ${r.stone.med.toFixed(2)}:1 mean` +
  `   ·   on FLOOR ${r.open.edge.med.toFixed(2)}:1 edge / ${r.open.med.toFixed(2)}:1 mean` +
  `   ·   ${r.occl} of ${r.coinTotal} still behind stone`;

const comps = await page.evaluate(async (panels, carr, cp, meta) => {
  const load = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; });
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
    return { c, x: c.getContext('2d') }; };
  const ims = await Promise.all(panels.map((p) => load(p.phone)));
  const cims = await Promise.all(carr.map((p) => load(p.phone)));
  const W = ims[0].width, Hh = ims[0].height;

  const sheet = (list, imgs, title, sub, sub2) => {
    const GUT = 26, TOP = 150, LBL = 104;
    const c = mk(GUT + imgs.length * (W + GUT), TOP + Hh + LBL);
    c.x.fillStyle = '#101318'; c.x.fillRect(0, 0, c.c.width, c.c.height);
    c.x.textBaseline = 'top';
    c.x.fillStyle = '#ffd166'; c.x.font = '700 28px system-ui, sans-serif';
    c.x.fillText('MOCKUP — NOT WIRED INTO THE GAME. js/ is untouched; the stone, the floor and the coin paint are substituted in a copy of HEAD.', GUT, 18);
    c.x.fillStyle = '#e8ecf2'; c.x.font = '700 36px system-ui, sans-serif';
    c.x.fillText(title, GUT, 56);
    c.x.fillStyle = '#8fa0b0'; c.x.font = '20px system-ui, sans-serif';
    c.x.fillText(sub, GUT, 100);
    c.x.fillText(sub2, GUT, 124);
    imgs.forEach((im, i) => {
      const px = GUT + i * (W + GUT);
      c.x.fillStyle = '#000'; c.x.fillRect(px, TOP, W, Hh);
      c.x.drawImage(im, px, TOP);
      c.x.strokeStyle = '#39404a'; c.x.lineWidth = 2; c.x.strokeRect(px - 1, TOP - 1, W + 2, Hh + 2);
      c.x.fillStyle = '#e8ecf2'; c.x.font = '700 26px system-ui, sans-serif';
      c.x.fillText(list[i].t1, px, TOP + Hh + 14);
      c.x.fillStyle = '#8fa0b0'; c.x.font = '18px system-ui, sans-serif';
      c.x.fillText(list[i].t2, px, TOP + Hh + 46);
      c.x.fillStyle = '#c8b073'; c.x.font = '700 19px system-ui, sans-serif';
      c.x.fillText(list[i].note, px, TOP + Hh + 72);
    });
    return c.c.toDataURL('image/png');
  };

  const compare = sheet(panels, ims,
    'SWOOBAH MAN — SIX COIN TYPES on the real 25x50 board, real renderer, real cast, wall 1.15 tiles, Tim’s sandbrick, at Pixel 7 scale',
    meta[0], meta[1]);
  const carrara = sheet(carr, cims,
    'THE SAME SIX ON CARRARA MARBLE — the harder ground: a white wall top is the surface a gold coin has least to say against',
    meta[0], meta[2]);

  /* ── THE DETAIL: the same region in all six, 3x nearest neighbour ─────── */
  const x0 = cp.x0, y0 = cp.y0, cw = cp.x1 - cp.x0, ch = cp.y1 - cp.y0, Z = 3;
  const GUT = 26, TOP = 176;
  const D = mk(GUT + ims.length * (cw * Z + GUT), TOP + ch * Z + 78);
  D.x.fillStyle = '#101318'; D.x.fillRect(0, 0, D.c.width, D.c.height);
  D.x.textBaseline = 'top';
  D.x.fillStyle = '#ffd166'; D.x.font = '700 28px system-ui, sans-serif';
  D.x.fillText('THE SAME BOARD REGION IN ALL SIX, magnified 3x from the REAL Pixel 7 device pixels (nearest neighbour — no pixel is invented).', GUT, 18);
  D.x.fillStyle = '#8fa0b0'; D.x.font = '20px system-ui, sans-serif';
  D.x.fillText(`This crop deliberately holds BOTH populations: ${cp.nStone} coins with stone in front of them and ${cp.nAir} in open air on the corridor floor.`, GUT, 58);
  D.x.fillText('The question it answers: can you still find the money where it crosses the bright stone, and does it still look like the same object in both places?', GUT, 86);
  D.x.fillStyle = '#c8b073'; D.x.font = '700 20px system-ui, sans-serif';
  D.x.fillText('MAGNIFIED 3x. This is NOT what the phone shows — see COINTYPES-ACTUAL-SIZE.png for that.', GUT, 122);
  ims.forEach((im, i) => {
    const px = GUT + i * (cw * Z + GUT);
    D.x.imageSmoothingEnabled = false;
    D.x.drawImage(im, x0, y0, cw, ch, px, TOP, cw * Z, ch * Z);
    D.x.imageSmoothingEnabled = true;
    D.x.strokeStyle = '#39404a'; D.x.lineWidth = 2; D.x.strokeRect(px - 1, TOP - 1, cw * Z + 2, ch * Z + 2);
    D.x.fillStyle = '#e8ecf2'; D.x.font = '700 24px system-ui, sans-serif';
    D.x.fillText(panels[i].t1, px, TOP + ch * Z + 16);
  });

  /* ── THE TRUTH: 1:1 device pixels, no zoom at all ─────────────────────── */
  const nx0 = cp.n0, ny0 = cp.n2, ncw = cp.n1 - cp.n0, nch = cp.n3 - cp.n2;
  const colW = Math.max(cw, ncw) + 30;
  const A = mk(GUT + ims.length * colW, 226 + ch + 44 + nch + 66);
  A.x.fillStyle = '#101318'; A.x.fillRect(0, 0, A.c.width, A.c.height);
  A.x.textBaseline = 'top';
  A.x.fillStyle = '#ffd166'; A.x.font = '700 28px system-ui, sans-serif';
  A.x.fillText('ACTUAL SIZE — 1:1 DEVICE PIXELS. No magnification. This is exactly the number of pixels a Pixel 7 gives these coins.', GUT, 18);
  A.x.fillStyle = '#8fa0b0'; A.x.font = '20px system-ui, sans-serif';
  A.x.fillText(meta[3], GUT, 58);
  A.x.fillText('TOP ROW: the crop from the detail sheet (stone + open air). BOTTOM ROW: the nearest rows, where the coins are as big as they ever get.', GUT, 86);
  A.x.fillStyle = '#c8b073'; A.x.font = '700 20px system-ui, sans-serif';
  A.x.fillText('A COIN THAT ONLY WORKS MAGNIFIED DOES NOT WORK. If you cannot tell two of these apart here, they are the same coin as far as the player is concerned.', GUT, 122);
  ims.forEach((im, i) => {
    const px = GUT + i * colW;
    A.x.fillStyle = '#e8ecf2'; A.x.font = '700 22px system-ui, sans-serif';
    A.x.fillText(panels[i].sh, px, 168);
    A.x.drawImage(im, x0, y0, cw, ch, px, 200, cw, ch);
    A.x.strokeStyle = '#39404a'; A.x.lineWidth = 1; A.x.strokeRect(px - 0.5, 199.5, cw + 1, ch + 1);
    A.x.drawImage(im, nx0, ny0, ncw, nch, px, 200 + ch + 40, ncw, nch);
    A.x.strokeRect(px - 0.5, 199.5 + ch + 40, ncw + 1, nch + 1);
  });

  /* ── THE ZOOM: what SHAPE is it, actually ────────────────────────────── */
  const zx = cp.z0, zy = cp.z2, zw = cp.z1 - cp.z0, zh = cp.z3 - cp.z2, ZZ = 7;
  const Zc = mk(GUT + ims.length * (zw * ZZ + GUT), 150 + zh * ZZ + 60);
  Zc.x.fillStyle = '#101318'; Zc.x.fillRect(0, 0, Zc.c.width, Zc.c.height);
  Zc.x.textBaseline = 'top';
  Zc.x.fillStyle = '#ffd166'; Zc.x.font = '700 28px system-ui, sans-serif';
  Zc.x.fillText('WHAT SHAPE IS IT — a few tiles at 7x nearest neighbour. For judging the FORM only; nobody will ever see the coin this big.', GUT, 18);
  Zc.x.fillStyle = '#8fa0b0'; Zc.x.font = '20px system-ui, sans-serif';
  Zc.x.fillText('The light is NORTH-WEST in all six, the same key the wall spec strokes its lit rim on (drawWallRow: north and west edges only).', GUT, 58);
  Zc.x.fillText('Every hue here is the registry gold — orb #f0b542, orbHi #ffdc91, orbLo #8a6320 — plus the ring coin’s near-black core #1e1403.', GUT, 86);
  ims.forEach((im, i) => {
    const px = GUT + i * (zw * ZZ + GUT);
    Zc.x.imageSmoothingEnabled = false;
    Zc.x.drawImage(im, zx, zy, zw, zh, px, 146, zw * ZZ, zh * ZZ);
    Zc.x.imageSmoothingEnabled = true;
    Zc.x.strokeStyle = '#39404a'; Zc.x.lineWidth = 2; Zc.x.strokeRect(px - 1, 145, zw * ZZ + 2, zh * ZZ + 2);
    Zc.x.fillStyle = '#e8ecf2'; Zc.x.font = '700 24px system-ui, sans-serif';
    Zc.x.fillText(panels[i].t1, px, 146 + zh * ZZ + 14);
  });

  return { compare, carrara, detail: D.c.toDataURL('image/png'), actual: A.c.toDataURL('image/png'),
           zoom: Zc.c.toDataURL('image/png') };
},
  results.sand.map((r) => ({ phone: r.phone, t1: r.t1, t2: r.t2, sh: r.sh, note: note(r) })),
  results.marb.map((r) => ({ phone: r.phone, t1: r.t1, t2: r.t2, sh: r.sh, note: note(r) })),
  { ...P1.cropPx, nStone: crop.nStone, nAir: crop.nAir },
  [`canvas ${P1.phoneW} x ${P1.phoneH} device px · ${P1.dscale.toFixed(3)} device px per logical px · wall extrusion ${(P1.wallLogical * P1.dscale).toFixed(1)} device px, constant with depth`,
   `the seat (ground contact mark) is IDENTICAL in all six — same ellipse, same PAL.orbLo, same 0.6 alpha — so the only thing that moves between panels is the coin body itself`,
   `Carrara wall top rel.lum ${results.marb[0].surf.wallTop.toFixed(3)} against sandbrick's ${results.sand[0].surf.wallTop.toFixed(3)}; the corridor floor is the same dark flagstone in both`,
   `one coin at the NEAREST row is ${P1.nearCoin[0].toFixed(1)} x ${P1.nearCoin[1].toFixed(1)} device px; at the FARTHEST row ${P1.farCoin[0].toFixed(1)} x ${P1.farCoin[1].toFixed(1)} device px`]);

saved.push(wr('COINTYPES-COMPARE.png', comps.compare));
saved.push(wr('COINTYPES-DETAIL.png', comps.detail));
saved.push(wr('COINTYPES-ACTUAL-SIZE.png', comps.actual));
saved.push(wr('COINTYPES-ZOOM.png', comps.zoom));
saved.push(wr('COINTYPES-CARRARA.png', comps.carrara));

/* ── the report ───────────────────────────────────────────────────────────*/
const L = [];
const say = (s) => { L.push(s); console.log(s); };
say('  SWOOBAH MAN — SIX COIN TYPES.  Every number below was produced by');
say('    cd swoobah-man && node output/cointypes/make-cointypes.mjs 5231');
say('  on the real renderer, the real 25x50 board and the real camera.  The lift');
say('  8.16 logical px comes from `node output/target/lift.mjs 5231`.');
say('  ' + '─'.repeat(112));
say(`  board 25 x 50 · ${P1.coinTotal} collectibles · POV_WALL_TILES 1.15 (POV_WALL ${P1.wallLogical.toFixed(2)} logical px)`);
say(`  Pixel 7: 412 CSS px, 8 px rail each side, DPR 2.625 -> ${P1.phoneW} x ${P1.phoneH} device px, ${P1.dscale.toFixed(4)} device px per logical px`);
say(`  a coin at the NEAREST row is ${P1.nearCoin[0].toFixed(2)} x ${P1.nearCoin[1].toFixed(2)} device px; at the FARTHEST ${P1.farCoin[0].toFixed(2)} x ${P1.farCoin[1].toFixed(2)}`);
say(`  the two populations, fixed ONCE off the shipped flat-coin predicate and identical for every type:`);
say(`    ${crop.nStoneTot} coins have stone in front of them (${(100 * crop.nStoneTot / P1.coinTotal).toFixed(1)}%) · ${crop.nAirTot} are in open air`);
say(`    the brief expected 190 — ${crop.nStoneTot === 190 ? 'MATCHED' : 'DID NOT MATCH (got ' + crop.nStoneTot + ')'}`);
say('');
say('  TWO CONTROLS, both on the teal board with no material attached (the unpatched renderer has no');
say('  material hooks, so it cannot draw Tim’s stone at all and a textured comparison would prove nothing).');
say(`    C1  the six hook sites are INERT when nothing is attached: ${C1 ? 'BYTE-IDENTICAL to unpatched HEAD' : '*** DIFFERENT — THE HOOKS ARE NOT INERT ***'}`);
say(`    C2  panel 1 IS the shipped coin (coins.mjs \`disc\` vs coinPaths): ${C2 ? 'BYTE-IDENTICAL to unpatched HEAD' : '*** DIFFERENT — THE TRANSCRIPTION IS NOT THE SHIPPED ONE ***'}`);
say('');
say('  THE LIFT 8.16 IS A FLAT COIN’S NUMBER AND A BALL NEEDS MORE THAN IT.');
say(`    lift that clears every wall for a FLAT ELLIPSE (lowest pixel ry below centre): ${crop.needFlat.toFixed(2)} logical px`);
say(`    lift that clears every wall for a BALL     (lowest pixel COIN_R = ${crop.COIN_R} below centre): ${crop.needBall.toFixed(2)} logical px`);
say('    Vertical world px do NOT shrink with depth in this projection (POV_WALL is constant), so a ball’s');
say('    lowest pixel is 1.45 below its centre AT EVERY DEPTH while a flat coin’s is 0.58 far / 0.87 near.');
say(`    Panel 3 is rendered at the briefed ${LIFT}, and at that height ${results.sand.find((r) => r.id === 'sphere').occl} of 509 balls still overlap the stone in`);
say('    front of them. This is a fact for whoever owns HOW HIGH; it is not re-litigated here.');
say('');
say('  METHOD.  Each coin’s INK is isolated by a coins-on / coins-off differential and compared');
say('  against the coins-off surface in the same box, following the coin’s own LIFT — never a sample');
say('  box average, which is mostly the ground the coin sits on.  MEAN INK is the honest number for a');
say('  ONE-TONE coin; BEST EDGE (the 10th/90th percentile of the ink against the same surface) is the');
say('  only fair number for a TWO-TONE one whose mean sits between its tones.  Both are printed and the');
say('  honest one is named per row.  The floor is this repo’s 3:1 structural minimum.');
say('');
for (const mt of MATS) {
  const P = results[mt.key][0];
  say(`  ${mt.label} — wall top rel.lum ${P.surf.wallTop.toFixed(3)} · corridor floor rel.lum ${P.surf.floor.toFixed(3)}`);
  say('');
  say('    WHY THIS IS HARD, before any coin is designed. Every ink the coin is allowed to use, against the');
  say('    two surfaces it has to be found on. This is a property of the PALETTE and Tim’s STONE, not of any');
  say('    coin shape — no arrangement of the first three rows can beat the number in the first three rows.');
  say('      ink                 hex        rel.lum    vs WALL TOP    vs FLOOR');
  for (const p of P.palTable)
    say(`      ${p.name.padEnd(18)}${p.hex.padEnd(11)}${p.L.toFixed(3).padStart(7)}${(p.vsWall.toFixed(2) + ':1').padStart(15)}${(p.vsFloor.toFixed(2) + ':1').padStart(12)}`);
  say('');
  for (const [tag, key, blurb] of [
    ['AS DRAWN — everything the panel shows', 'drawn',
     'for 1/1b/2/5/6 the ground contact mark is under the coin and is IN this number; for 3 and 4 it has detached and is not'],
    ['BODY ONLY — the seat suppressed in all six', 'body',
     'the coin bodies compared to each other and to nothing else']]) {
    say(`    ${tag}`);
    say(`      ${blurb}`);
    say('      type                           STILL BEHIND   |  the 190 OVER STONE           |  the 319 in OPEN AIR');
    say('                                     STONE  (of 509) |   mean    edge   <3:1(honest) |   mean    edge   <3:1(honest)');
    for (const r of results[mt.key]) {
      const q = r[key], hs = r.twoTone ? q.stone.edge : q.stone, os = r.twoTone ? q.open.edge : q.open;
      say(`      ${r.sh.padEnd(31)}${String(r.occl).padStart(5)}         |` +
          `${q.stone.med.toFixed(2).padStart(8)}${q.stone.edge.med.toFixed(2).padStart(8)}${String(hs.under3).padStart(11)}    |` +
          `${q.open.med.toFixed(2).padStart(8)}${q.open.edge.med.toFixed(2).padStart(8)}${String(os.under3).padStart(11)}`);
    }
    say('');
  }
  say(`    honest statistic: ${results[mt.key].map((r) => r.n + '=' + (r.twoTone ? 'EDGE' : 'mean')).join('  ')}`);
  say('');
}
say('  THE GEOMETRY EACH TYPE ACTUALLY HAS (logical px, at the NEAR row / at the FAR row)');
say('    type                          body lift    lowest pixel below ground   screen half-height');
for (const r of results.sand)
  say(`    ${r.sh.padEnd(31)}${r.geom.dyNear.toFixed(2).padStart(6)} /${r.geom.dyFar.toFixed(2).padStart(6)}` +
      `${r.geom.hbNear.toFixed(2).padStart(12)} /${r.geom.hbFar.toFixed(2).padStart(7)}` +
      `${r.geom.hNear.toFixed(2).padStart(14)} /${r.geom.hFar.toFixed(2).padStart(7)}`);
say('');
say('  SAMPLE-BOX INTEGRITY, AND THE ONE THING THIS INSTRUMENT DOES NOT DO CLEANLY.');
say('  The box is 2.2 logical px half-width — 4.4 x 4.4 logical px, about half a tile wide and one near row');
say('  tall — centred on the coin BODY, identical for all six.  "border ink" counts ink pixels touching the');
say('  box edge.  It is NOT zero for the tall types, and the reason is worth stating rather than hiding: a');
say('  standing coin, a gem and a ball are 2.9-3.8 logical px tall while rows are 3.22 apart at the far end,');
say('  so the coin on the NEXT row reaches into this coin’s box.  The leaked ink is the same design in the');
say('  same gold, so it barely moves a contrast ratio — but it is a real contaminant and the ranking below');
say('  should not be read to two decimal places for types 3, 4 and 5.  It changes nothing at one decimal.');
say('    material   type                            AS DRAWN: ink px / border    BODY ONLY: ink px / border');
for (const mt of MATS) for (const r of results[mt.key])
  say(`    ${mt.file.padEnd(10)} ${r.sh.padEnd(31)} ${String(r.drawn.inkPx).padStart(11)} /${String(r.drawn.clip).padStart(7)}` +
      `      ${String(r.body.inkPx).padStart(11)} /${String(r.body.clip).padStart(7)}`);
say('');
say('  IMAGES');
for (const s of saved) say('    ' + s.replace(/\\/g, '/'));
writeFileSync(`${OUT}/COINTYPES-REPORT.txt`, L.join('\n') + '\n');
writeFileSync(`${OUT}/COINTYPES-REPORT.json`, JSON.stringify({
  lift: LIFT, crop, controls: { hooksInert: C1, panel1IsShipped: C2 },
  panels: Object.fromEntries(MATS.map((m) => [m.key, results[m.key].map((r) => ({
    n: r.n, id: r.id, t1: r.t1, occl: r.occl, twoTone: r.twoTone,
    drawn: r.drawn, body: r.body, geom: r.geom, surf: r.surf, palTable: r.palTable }))])),
}, null, 1));
console.log(`\n    ${OUT}/COINTYPES-REPORT.txt`);
await br.close();

/* ── the in-page render + measurement, one type on one material ───────────*/
function RENDER(SRC, matKind, spec, cfg) {
  const H = window.__H, F = window.__F;
  const fake = Object.create(window);
  const G = new Function('window', 'document', SRC + '\n;return window.SwoobahGame;')(fake, undefined);
  const V = G.VIEW, M = window.SwoobahMaze;
  const S = cfg.S;
  const coinKind = spec && spec.kind ? spec.kind : null;
  const COIN = coinKind ? new Function(cfg.COIN_SRC)()(coinKind, cfg.LIFT) : null;
  if (COIN) COIN.noXray = !!(spec && spec.noXray);

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
    return { c, x: c.getContext('2d', { willReadFrequently: true }) }; };
  const lin = (u) => { u /= 255; return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); };
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const contrast = (a, b) => { const p = lum(a), q = lum(b);
    return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };

  /* THE MATERIAL — byte-for-byte output/target/make-target.mjs's `material()`,
   * minus the sugar-cube mutation branch, which this pack has no use for. */
  function material(K, W, Hh) {
    if (!matKind) return null;
    const src = F[matKind + 'Top'];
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
    const side = F[matKind + 'Side'], bandH = side.c.height;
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

  const shoot = (K, state, withCoinType) => {
    const W = Math.round(V.W * K), Hh = Math.round(V.H * K);
    const t = mk(W, Hh);
    const m = material(K, W, Hh);
    fake.__SWMAT = m ? m.mat : null;
    fake.__SWCOIN = withCoinType ? COIN : null;
    G.__setContextsForTest(t.x, t.c);
    t.x.setTransform(1, 0, 0, 1, 0, 0); t.x.clearRect(0, 0, W, Hh);
    G.render(state);
    return { cv: t.c, x: t.x, W, Hh, free: () => { t.c.width = 0; if (m) m.free(); } };
  };

  /* ── THE PICTURE: the real playing state, cast on the board, no banner ── */
  const picState = () => { const s = G.newGame(); s.phase = 'play'; return s; };
  const P = shoot(cfg.K_PHONE, picState(), true);
  const phone = P.cv.toDataURL('image/png');
  const phoneW = P.W, phoneH = P.Hh, dscale = V.scale();
  const cb = cfg.crop;
  const cropPx = {
    x0: Math.round(V.povX(cb.c0, cb.r1) * dscale), x1: Math.round(V.povX(cb.c1, cb.r1) * dscale),
    y0: Math.round((V.povY(cb.r0) - V.WALL) * dscale), y1: Math.round(V.povY(cb.r1) * dscale),
    /* the NEAREST rows too — the biggest coins the phone ever draws */
    n0: Math.round(V.povX(7, V.ROWS) * dscale), n1: Math.round(V.povX(17, V.ROWS) * dscale),
    n2: Math.round((V.povY(V.ROWS - 9) - V.WALL) * dscale), n3: Math.round(V.povY(V.ROWS) * dscale),
    /* and a few tiles of it, for judging the coin's FORM */
    z0: Math.round(V.povX(cb.c0 + 1, cb.r0 + 5) * dscale), z1: Math.round(V.povX(cb.c0 + 6, cb.r0 + 5) * dscale),
    z2: Math.round((V.povY(cb.r0 + 1) - V.WALL) * dscale), z3: Math.round(V.povY(cb.r0 + 5) * dscale),
  };
  const nc = (row) => { const sc = V.povS(row + 0.5), rx = V.COIN_R * sc,
    ry = rx * (V.povY(row + 1) - V.povY(row)) / (V.TILE * sc);
    return [2 * rx * dscale, 2 * ry * dscale]; };
  const nearCoin = nc(V.ROWS - 1), farCoin = nc(0);
  P.free();
  if (cfg.phoneOnly) return { phone, phoneW, phoneH, dscale, cropPx, nearCoin, farCoin };

  /* ── THE MEASUREMENT ─────────────────────────────────────────────────── */
  const measState = () => { const s = G.newGame(); s.phase = 'play'; s.player.row = -99; s.hunters = []; return s; };
  const KM = cfg.K_MEAS;
  const MW = Math.round(V.W * KM), MH = Math.round(V.H * KM);
  const sA = measState();
  /* the coins-off render depends only on the MATERIAL — the coin hooks cannot
   * run when there are no coins — so it is built once and reused. */
  let dB = window.__CACHE['off' + matKind];
  if (!dB) {
    const sB = measState();
    for (let i = 0; i < sB.grid.orbs.length; i++) { sB.grid.orbs[i] = false; sB.grid.power[i] = false; }
    const B = shoot(KM, sB, false);
    dB = B.x.getImageData(0, 0, B.W, B.Hh).data;
    window.__CACHE['off' + matKind] = dB;
    B.free();
  }
  let dA = null;

  const HALF = 2.2;   // logical px — covers rx 1.45 + the 1.14x seat, with air
  const meanBox = (lx, ly) => {
    const cx = Math.round(lx * KM), cy = Math.round(ly * KM), r = Math.round(HALF * KM);
    let R = 0, G2 = 0, B2 = 0, n = 0;
    for (let y = cy - r; y <= cy + r; y++) { if (y < 0 || y >= MH) return null;
      for (let x = cx - r; x <= cx + r; x++) { if (x < 0 || x >= MW) return null;
        const i = (y * MW + x) * 4; if (dB[i + 3] < 255) return null;
        R += dB[i]; G2 += dB[i + 1]; B2 += dB[i + 2]; n++; } }
    return n ? [R / n, G2 / n, B2 / n] : null;
  };
  const meanInk = (lx, ly) => {
    const cx = Math.round(lx * KM), cy = Math.round(ly * KM), r = Math.round(HALF * KM);
    let R = 0, G2 = 0, B2 = 0, n = 0, edge = 0; const Ls = [];
    for (let y = cy - r; y <= cy + r; y++) { if (y < 0 || y >= MH) continue;
      for (let x = cx - r; x <= cx + r; x++) { if (x < 0 || x >= MW) continue;
        const i = (y * MW + x) * 4;
        if (dA[i] === dB[i] && dA[i + 1] === dB[i + 1] && dA[i + 2] === dB[i + 2]) continue;
        R += dA[i]; G2 += dA[i + 1]; B2 += dA[i + 2]; n++;
        if (y === cy - r || y === cy + r || x === cx - r || x === cx + r) edge++;
        Ls.push([dA[i], dA[i + 1], dA[i + 2]]); } }
    if (!n) return null;
    Ls.sort((a, b) => lum(a) - lum(b));
    return { c: [R / n, G2 / n, B2 / n], n, edge,
             dark: Ls[Math.floor(Ls.length * 0.10)], light: Ls[Math.floor(Ls.length * 0.90)] };
  };

  /* the two populations — the SHIPPED flat-coin predicate, so every type is
   * measured on the same board */
  const grid0 = sA.grid;
  const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(grid0, c, r);
  const stone = [], air = [];
  let occl = 0;
  for (let r = 0; r < M.H; r++) {
    const sc = V.povS(r + 0.5), rx = V.COIN_R * sc;
    const ry = V.COIN_R * (V.povY(r + 1) - V.povY(r)) / V.TILE;
    if (COIN) COIN.sc = sc;
    const hb = COIN ? COIN.halfBelow(rx, ry) : ry;
    const dy = COIN ? COIN.dy(rx, ry) : 0;
    for (let c = 0; c < M.W; c++) {
      const k = M.key(c, r);
      if (!grid0.orbs[k] && !grid0.power[k]) continue;
      let occ = Infinity;
      for (let q = r + 1; q < M.H; q++) { if (!isW(c, q)) continue; occ = V.povY(q) - V.WALL; break; }
      (occ < V.povY(r + 0.5) + ry ? stone : air).push([c, r, dy]);
      if (occ < V.povY(r + 0.5) + hb) occl++;   /* THIS type's own x-ray count */
    }
  }
  let clip = 0, inkPx = 0;
  const measure = (list) => {
    const ks = [], es = [];
    for (const [c, r, dy] of list) {
      const cell = V.cell(c, r);
      const ink = meanInk(cell.cx, cell.cy + dy), surf = meanBox(cell.cx, cell.cy + dy);
      if (!ink || !surf) continue;
      clip += ink.edge; inkPx += ink.n;
      ks.push(contrast(ink.c, surf));
      es.push(Math.max(contrast(ink.dark, surf), contrast(ink.light, surf)));
    }
    const stat = (a) => { a.sort((x, y) => x - y);
      return { n: a.length, min: a[0], med: a[a.length >> 1], max: a[a.length - 1],
               mean: a.reduce((x, y) => x + y, 0) / a.length, under3: a.filter((u) => u < 3).length }; };
    return Object.assign(stat(ks), { edge: stat(es) });
  };
  /* TWO PASSES, because the SEAT is the one thing that cannot be measured the
   * same way for a coin that lies down and a coin that floats.
   *
   *   AS DRAWN   everything the panel actually shows.  For 1/1b/2/5/6 that
   *              includes the ground contact mark, because it is underneath
   *              the coin; for 3 and 4 the shadow has detached and falls
   *              outside a body-centred box, so it is not in their number.
   *              That asymmetry is the DESIGN's — lifting a coin is precisely
   *              what takes its dark ring away from it.
   *   BODY ONLY  the seat suppressed in ALL six, so the coin bodies are
   *              compared to each other and nothing else.
   *
   * If the two tables rank the types differently, the ranking is an artefact
   * of where the shadow landed and neither number should be trusted. */
  const pass = (noSeat) => {
    if (COIN) COIN.noSeat = noSeat;
    const A = shoot(KM, sA, true);
    dA = A.x.getImageData(0, 0, A.W, A.Hh).data;
    A.free();
    clip = 0; inkPx = 0;
    const s2 = measure(stone), o2 = measure(air);
    return { stone: s2, open: o2, clip, inkPx };
  };
  const drawn = pass(false), body = pass(true);
  if (COIN) COIN.noSeat = false;
  const st = drawn.stone, op = drawn.open;

  /* the two surfaces, for the record */
  const collect = (pred, dy) => {
    const l = [];
    for (let r = 2; r < M.H - 3; r++) for (let c = 1; c < M.W - 1; c++) {
      if (!pred(c, r)) continue;
      const cell = V.cell(c, r);
      const cx = Math.round(cell.cx * KM), cy = Math.round(((V.povY(r) + V.povY(r + 1)) / 2 + dy) * KM);
      const rr = Math.max(1, Math.round(0.20 * KM));
      let R = 0, G2 = 0, B2 = 0, n = 0, bad = false;
      for (let y = cy - rr; y <= cy + rr && !bad; y++) for (let x = cx - rr; x <= cx + rr; x++) {
        if (y < 0 || y >= MH || x < 0 || x >= MW) { bad = true; break; }
        const i = (y * MW + x) * 4; if (dB[i + 3] < 255) { bad = true; break; }
        R += dB[i]; G2 += dB[i + 1]; B2 += dB[i + 2]; n++; }
      if (!bad && n) l.push(lum([R / n, G2 / n, B2 / n]));
    }
    l.sort((a, b) => a - b);
    return l.length ? l[l.length >> 1] : NaN;
  };
  const wallTop = collect((c, r) => isW(c, r) && isW(c, r - 1) && isW(c - 1, r) && isW(c, r + 1), -V.WALL);
  const floorL = collect((c, r) => !isW(c, r) && !isW(c, r + 1) && !isW(c, r + 2), 0);

  /* the geometry each type actually has, at both ends of the board */
  const gAt = (row) => {
    const sc = V.povS(row + 0.5), rx = V.COIN_R * sc;
    const ry = V.COIN_R * (V.povY(row + 1) - V.povY(row)) / V.TILE;
    if (COIN) COIN.sc = sc;
    const dy = COIN ? COIN.dy(rx, ry) : 0, hb = COIN ? COIN.halfBelow(rx, ry) : ry;
    /* screen half-height of the BODY: flat types ry, ball/standing rx/sc, gem
     * 1.30 rx/sc, chip ry + half its thickness */
    const rV = rx / sc;
    const h = coinKind === 'sphere' || coinKind === 'edge' ? rV
            : coinKind === 'gem' ? 1.30 * rV
            : coinKind === 'chip' ? ry + 0.275 * rV : ry;
    return { dy, hb, h };
  };
  const gN = gAt(V.ROWS - 1), gF = gAt(0);

  /* ── WHY, IN ONE TABLE ───────────────────────────────────────────────────
   * The contrast of every ink the coin is allowed to use against the two
   * surfaces it has to be seen on.  This is the whole problem in five rows and
   * it is a property of the PALETTE and the STONE, not of any coin design. */
  const hx = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const cAgainst = (L) => (a) => (Math.max(lum(a), L) + 0.05) / (Math.min(lum(a), L) + 0.05);
  const inks = { orb: G.PAL.orb, orbHi: G.PAL.orbHi, orbLo: G.PAL.orbLo,
                 'core #1e1403': '#1e1403', 'white': '#ffffff' };
  const palTable = Object.entries(inks).map(([k, h]) => ({
    name: k, hex: h, L: lum(hx(h)),
    vsWall: cAgainst(wallTop)(hx(h)), vsFloor: cAgainst(floorL)(hx(h)) }));

  return { phone, phoneW, phoneH, dscale, cropPx, nearCoin, farCoin, palTable,
           wallLogical: V.WALL, coinTotal: stone.length + air.length,
           occl, clip: drawn.clip, inkPx: drawn.inkPx, drawn, body,
           stone: st, open: op, surf: { wallTop, floor: floorL },
           /* WHICH STATISTIC IS HONEST FOR THIS TYPE.
            *   MEAN  the coin is essentially ONE value — the flat disc (a gold
            *         face with a slash on it), the standing disc (a gold face
            *         with thin rim lights on it).
            *   EDGE  the coin deliberately carries two widely separated values,
            *         so its mean is a fiction sitting between two tones neither
            *         of which is anywhere on the coin: the ring/core, the gem's
            *         eight flat facets, the chip's dark rim against its lit top,
            *         and the SPHERE, whose lit hemisphere and shaded hemisphere
            *         are two populations rather than a single tone. */
           twoTone: coinKind === 'ring' || coinKind === 'gem' || coinKind === 'chip' || coinKind === 'sphere' || coinKind === 'edgecore',
           geom: { dyNear: gN.dy, dyFar: gF.dy, hbNear: gN.hb, hbFar: gF.hb, hNear: gN.h, hFar: gF.h } };
}

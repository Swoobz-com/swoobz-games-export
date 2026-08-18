/* PALCHECK — the palette DECISION PACK, measured on the REAL renderer.
 *
 *   node output/ruin/PALCHECK.mjs [port]      (expects `node serve.mjs <port>`)
 *
 * WHAT IT DOES, AND WHY IT IS NOT ANY OF THE EXISTING INSTRUMENTS.
 *
 * `_qa-ruinpal.mjs` measures a palette as a table of ratios between named
 * hexes, and its `proof` mode draws a 13x11 DIAGRAM board of its own. Neither
 * touches js/game.js. `_qa-ruinshot.mjs` draws the real LAYOUT but through its
 * own preview renderer with a third palette. So no instrument in this repo has
 * ever put a candidate palette through THE SHIPPED RENDERER on THE SHIPPED
 * BOARD — which is the only place the question "does the board read inside-out"
 * can actually be answered.
 *
 * METHOD. The real js/game.js source is read from `git show HEAD:` (the working
 * tree is being edited concurrently by another agent), the six BOARD palette
 * hexes are string-substituted, and the patched source is instantiated inside
 * the live page against a fake `window` (prototype-chained to the real one, so
 * SwoobahMaze/Tables/Entities/Math/Round resolve to the real modules) with
 * `document` shadowed to undefined so the IIFE does not boot a second game.
 * The result is the REAL render() over the REAL 25x50 LAYOUT with one thing
 * changed.
 *
 * THE THREE MEASUREMENTS
 *
 *   1  SURFACE LUMINANCE, by geometry-derived probe points on the real render,
 *      plus a whole-frame colour census so "the wall top is the brightest
 *      surface" is a claim about the actual frame and not about a hex.
 *
 *   2  X-RAYED COINS UNDER 3:1 against the surface they are drawn over. The
 *      coin's colour is its own INK (the coins-on / coins-off differential, the
 *      method _qa-xray.mjs already uses — a box average is mostly the surface
 *      the coin sits on and dilutes the measurement); the surface's colour is
 *      the SAME BOX in the coins-off render, which is by construction "its own
 *      wall top".
 *
 *   3  The same numbers under all three palettes, so the delta is the palette's
 *      and nothing else's.
 *
 * ONLY THE SIX BOARD HEXES MOVE. The coin gold (#f0b542) is already identical
 * to the candidates' own coinRing, and the cast, the volt and the text are
 * untouched — otherwise the delta would not be attributable.
 */
import puppeteer from 'puppeteer-core';
import { execSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const PORT = process.argv[2] || '5231';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/ruin';
const K = 6;          // measurement scale (as _qa-xray.mjs: a coin is ~10px)
/* A real Pixel 7: 412 CSS px wide, 8px stage rail each side on a phone
 * (styles.css --stage-pad-x), DPR 2.625. 396 CSS / 202 logical = 1.960 CSS px
 * per logical px; x2.625 = 5.147 device px. That is the number of real pixels
 * this board gets on the phone it is being built for. */
const K_PHONE = (412 - 16) / 202 * 2.625;

const SRC = execSync('git show HEAD:swoobah-man/js/game.js',
  { cwd: '..', maxBuffer: 64 * 1024 * 1024 }).toString();

/* ── THE THREE PALETTES ──────────────────────────────────────────────────────
 * The candidate palettes are named for a wall with FOUR stone tones (top / sun
 * face / shade face / foot). The shipped renderer draws a top face, ONE
 * vertical face (the south one, camera-facing), a contact band and a lit rim
 * on the top face's north+west edges. The mapping below is therefore stated,
 * not assumed:
 *
 *   PAL.wall      the TOP FACE body (a 0.90->1.10 depth ramp is applied)  <- wallTop
 *   PAL.wallMass  the SOUTH FACE, the thickness seen edge-on              <- wallShade
 *   PAL.wallLit   the lit RIM on the top face's north and west edges      <- wallSun
 *   PAL.floor     the corridor floor, i.e. the walkable ground            <- sandLit
 *   PAL.pit       the CONTACT BAND at the foot of every wall (alpha 0.50) <- wallFoot
 *   PAL.floorLift the faint checker — unchanged, it is a white alpha
 *
 * wallLit <- wallSun is the one JUDGEMENT CALL and it is worth naming. The
 * candidates' physical model has nothing brighter than wallTop (SUN_H, factor
 * 1.00), so a rim BRIGHTER than the top face — which is what the shipped teal
 * draws — does not exist in either candidate. The rim marks the north and west
 * edges where the top face meets open air, and the west edge is exactly where a
 * sun-facing vertical face would be, so wallSun is the derived value for it.
 * The same rule is applied to BOTH candidates, so it cannot favour either. */
const VARIANTS = [
  { id: 'teal', label: 'TEAL (as shipped)', map: null },
  { id: 'dark', label: 'DARK STONE (17/17 gates)', map: {
      floor: '#eba966', pit: '#412611',
      wall: '#985930', wallMass: '#533523', wallLit: '#7b4523' } },
  { id: 'pale', label: 'PALE SANDSTONE (2 gates FAIL)', map: {
      floor: '#e4ac72', pit: '#432517',
      wall: '#e1b48b', wallMass: '#a35e40', wallLit: '#c48c5b' } },
  /* DIAGNOSTIC, not a candidate. Both ruin palettes put a GOLD coin on GOLD
   * sand, and _qa-ruinpal.mjs already says what that costs in its own law-1
   * diagnostic — "flat gold ring alone on lit sand 1.10:1 <- the one-tone coin,
   * and why it fails". Its answer is a coin REDESIGN: a bright gold ring around
   * a near-black core, which carries its own contrast and does not care what
   * the ground is worth.
   *
   * The shipped renderer draws seat / face / slash, not ring / core. But the
   * seat is an OVERSIZED disc drawn UNDER the face, so swapping the two hexes —
   * seat := the candidate's gold ring, face := the candidate's near-black core
   * — produces the candidate's construction out of the geometry that is already
   * there. It is an approximation (the seat is drawn at alpha 0.6 and dropped
   * by COIN_SHADE, so the "ring" is soft and low), and it is here to answer one
   * question with a measurement instead of an argument: is the coin collapse on
   * bright sand a PALETTE problem or a COIN-DRAWING problem? */
  { id: 'darkcoin', label: 'DARK STONE + ring/core coin (DIAGNOSTIC)', diag: true, map: {
      floor: '#eba966', pit: '#412611',
      wall: '#985930', wallMass: '#533523', wallLit: '#7b4523',
      orb: '#1e1403', orbLo: '#f0b542', orbHi: '#ffdc91' } },
];

function patch(src, map) {
  if (!map) return src;
  let out = src;
  for (const [k, v] of Object.entries(map)) {
    const re = new RegExp('(\\b' + k + ":\\s*')#[0-9a-fA-F]{6}(')");
    if (!re.test(out)) throw new Error('palette key not found in source: ' + k);
    out = out.replace(re, '$1' + v + '$2');
  }
  return out;
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 400));

/* The RESOLVED palette of each variant, parsed out of the source that will
 * actually be instantiated — so the classifier can never be told a colour the
 * render does not use. */
function palOf(src) {
  const body = src.slice(src.indexOf('var PAL = {'), src.indexOf('var PAL = {') + 6000);
  const out = {};
  for (const m of body.matchAll(/(\w+):\s*'(#[0-9a-fA-F]{6})'/g)) if (!(m[1] in out)) out[m[1]] = m[2];
  return out;
}

const results = [];
for (const v of VARIANTS) {
  const src = patch(SRC, v.map);
  const r = await page.evaluate(measure, src, K, K_PHONE, v.id, palOf(src));
  results.push({ ...v, pal: palOf(src), ...r });
}

/* ── the in-page measurement ─────────────────────────────────────────────── */
function measure(SRC, K, KP, id, PALV) {
  const fake = Object.create(window);
  const G = new Function('window', 'document', SRC + '\n;return window.SwoobahGame;')(fake, undefined);
  const M = window.SwoobahMaze, V = G.VIEW;
  const W = Math.round(V.W * K), H = Math.round(V.H * K);

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
    return { c, x: c.getContext('2d', { willReadFrequently: true }) }; };
  const A = mk(W, H), B = mk(W, H);
  const shot = (t, s) => { G.__setContextsForTest(t.x, t.c); t.x.clearRect(0, 0, t.c.width, t.c.height);
    G.render(s); return t.x.getImageData(0, 0, t.c.width, t.c.height).data; };

  const lin = (u) => { u /= 255; return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); };
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const contrast = (a, b) => { const p = lum(a), q = lum(b);
    return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };
  const hexOf = (c) => '#' + c.map((u) => Math.round(u).toString(16).padStart(2, '0')).join('');

  /* mean colour of a logical-space box in one render. `opaque` REJECTS the box
   * outright if any pixel in it is not fully painted — a probe that straddles
   * the slab's edge or a tunnel mouth averages transparent black into a
   * surface and silently drags the whole class down. */
  const meanBox = (d, lx, ly, half, opaque) => {
    const cx = Math.round(lx * K), cy = Math.round(ly * K), r = Math.max(1, Math.round(half * K));
    let R = 0, G2 = 0, B2 = 0, n = 0;
    for (let y = cy - r; y <= cy + r; y++) {
      if (y < 0 || y >= H) return null;
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || x >= W) return null;
        const i = (y * W + x) * 4;
        if (opaque && d[i + 3] < 255) return null;
        R += d[i]; G2 += d[i + 1]; B2 += d[i + 2]; n++; } }
    return n ? [R / n, G2 / n, B2 / n] : null;
  };
  /* mean over ONLY the pixels the coin layer is responsible for (_qa-xray's
   * meanInk): the coins-on / coins-off differential is the coin's own ink. */
  const meanInk = (d, onA, onB, lx, ly, half) => {
    const cx = Math.round(lx * K), cy = Math.round(ly * K), r = Math.round(half * K);
    let R = 0, G2 = 0, B2 = 0, n = 0;
    /* the coin's own tonal EXTREMES as well as its mean. A mean is the right
     * number for "does this object as a whole separate from its ground"; it is
     * the wrong number for "can I see an edge", which is what _qa-ruinpal calls
     * C_edge and gates law 1 on. Both are reported so the verdict cannot turn
     * on an unstated choice of method. AREA-WEIGHTED extremes: the 10th and
     * 90th percentile of the ink's luminance, so a single antialiased pixel
     * cannot be "the coin's dark tone". */
    const L = [];
    for (let y = cy - r; y <= cy + r; y++) { if (y < 0 || y >= H) continue;
      for (let x = cx - r; x <= cx + r; x++) { if (x < 0 || x >= W) continue;
        const i = (y * W + x) * 4;
        if (onA[i] === onB[i] && onA[i + 1] === onB[i + 1] && onA[i + 2] === onB[i + 2]) continue;
        R += d[i]; G2 += d[i + 1]; B2 += d[i + 2]; n++;
        L.push([d[i], d[i + 1], d[i + 2]]); } }
    if (!n) return null;
    L.sort((a, b) => lum(a) - lum(b));
    return { c: [R / n, G2 / n, B2 / n], n,
             dark: L[Math.floor(L.length * 0.10)], light: L[Math.floor(L.length * 0.90)] };
  };

  const grid0 = M.build();
  const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(grid0, c, r);

  /* THE MEASUREMENT STATE IS NOT THE PICTURE STATE, and that is deliberate.
   *
   * `newGame()` returns phase 'idle', which draws the PLACE A BET banner — a
   * black plate on BANNER_ROW (33, the lower tunnel row). The first run of this
   * file measured the banner as a board surface and reported every coin on row
   * 33 at ~1.0:1 against "its wall top". The cast does the same thing to the
   * tiles it stands on. So for MEASUREMENT the phase is 'play' (no banner) and
   * the cast is parked off-row; for the PICTURES the real playing state with
   * the cast on the board is used. */
  const measState = () => {
    const s = G.newGame();
    s.phase = 'play';
    s.player.row = -99;                     // drawPlayer gates on s.player.row
    s.hunters = [];
    return s;
  };
  const sA = measState();
  const dA = shot(A, sA);
  const sB = measState();
  for (let i = 0; i < sB.grid.orbs.length; i++) { sB.grid.orbs[i] = false; sB.grid.power[i] = false; }
  const dB = shot(B, sB);

  /* ── 1. GEOMETRY-DERIVED SURFACE PROBES ────────────────────────────────── */
  const probe = { };
  const push = (k, c) => { if (!c) return; (probe[k] = probe[k] || []).push(c); };
  const WALLH = V.WALL;
  for (let r = 1; r < M.H - 2; r++) {
    for (let c = 1; c < M.W - 1; c++) {
      const cell = V.cell(c, r);
      const midY = (V.povY(r) + V.povY(r + 1)) / 2;
      /* the maker's mark is struck into the stone at (MARK_COL, MARK_ROW) =
       * (12, 25) and is PAL.pit — a real surface, but not one of these. */
      if (Math.abs(c - 12) < 3 && Math.abs(r - 25) < 3) continue;
      if (c === M.GATE.col && Math.abs(r - M.GATE.row) < 2) continue;   // the arch
      if (isW(c, r)) {
        /* wall TOP, interior of a mass: no rim (the rim is drawn where N or W
         * is open), no south face and no contact band (both need open S).
         * Sampled on the coins-off render so a coin x-rayed over it cannot
         * pollute it. */
        if (isW(c, r - 1) && isW(c - 1, r) && isW(c, r + 1))
          push('wall TOP face', meanBox(dB, cell.cx, midY - WALLH, 0.22, true));
        /* the LIT RIM: a 1.3px stroke on the top face's north edge, drawn where
         * the tile north of this one is open. Sampled ON the stroke. */
        if (!isW(c, r - 1) && isW(c, r + 1))
          push('wall LIT RIM (N edge)', meanBox(dB, cell.cx, V.povY(r) - WALLH + 0.65, 0.09, true));
        /* wall SOUTH FACE: open in front. The face is WALLH tall from
         * povY(r+1)-WALLH down to povY(r+1); the contact band climbs
         * 0.34*WALLH from the bottom, so sample the upper fifth. */
        if (!isW(c, r + 1)) {
          const yB = V.povY(r + 1);
          push('wall SOUTH face (mass)', meanBox(dB, cell.cx, yB - WALLH * 0.85, 0.14, true));
          /* THE CONTACT BAND IS A GRADIENT, so a box average of it is a number
           * nothing on screen is worth, and a box guessed 0.2px off lands on
           * the wall top of the row in front (this camera projects a row into
           * ~4 logical px and the wall is 4 px tall, so the surfaces stack
           * exactly one row apart). Measured the way _qa-ruinpal.mjs measured
           * the reference's own contact bands instead: a vertical PROFILE
           * through the foot, reporting its DARKEST row. Only where the two
           * rows in front are open, so the profile cannot walk into stone. */
          if (!isW(c, r + 2)) {
            let dark = null, dl = Infinity;
            const px = Math.round(cell.cx * K);
            for (let yy = Math.round((yB - WALLH * 0.5) * K); yy <= Math.round((yB + 1.2) * K); yy++) {
              if (yy < 0 || yy >= H || px < 0 || px >= W) continue;
              const i = (yy * W + px) * 4; if (dB[i + 3] < 255) continue;
              const cc = [dB[i], dB[i + 1], dB[i + 2]], l = lum(cc);
              if (l < dl) { dl = l; dark = cc; }
            }
            push('contact band (darkest row)', dark);
          }
        }
      } else {
        /* corridor FLOOR, clear of every wall foot: no stone within 2 rows
         * south (the contact band reaches CAST_DY/TILE = 0.525 row forward). */
        if (!isW(c, r + 1) && !isW(c, r + 2)) {
          const lifted = ((Math.floor(c / 2) + Math.floor(r / 2)) & 1) === 0;
          push(lifted ? 'corridor FLOOR + checker' : 'corridor FLOOR (plain)',
            meanBox(dB, cell.cx, cell.cy, 0.18, true));
        }
      }
    }
  }
  /* the GATE arch: a volt stroke with a bloom, set into the south face of the
   * gate tile's wall. Reported as the BRIGHTEST opaque pixel in that tile,
   * because a mean over a 1.6px stroke plus its bloom is a mean over the stone
   * it is drawn on. */
  {
    const gc = M.GATE.col, gr = M.GATE.row, cell = V.cell(gc, gr);
    let best = null, bl = -1;
    const cx = Math.round(cell.cx * K), cy = Math.round((V.povY(gr + 1) - WALLH * 0.5) * K);
    for (let y = cy - K * 3; y <= cy + K; y++) for (let x = cx - K * 2; x <= cx + K * 2; x++) {
      if (y < 0 || y >= H || x < 0 || x >= W) continue;
      const i = (y * W + x) * 4; if (dB[i + 3] < 255) continue;
      const c = [dB[i], dB[i + 1], dB[i + 2]], l = lum(c);
      if (l > bl) { bl = l; best = c; }
    }
    if (best) probe['GATE arch (brightest px)'] = [best];
  }

  const stat = (k) => {
    const l = (probe[k] || []).map(lum);
    if (!l.length) return null;
    l.sort((a, b) => a - b);
    const mean = l.reduce((a, b) => a + b, 0) / l.length;
    const mc = probe[k].reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0])
      .map((u) => u / probe[k].length);
    return { n: l.length, min: l[0], max: l[l.length - 1], mean, hex: hexOf(mc) };
  };

  /* ── 2. THE COINS ──────────────────────────────────────────────────────── */
  const occluded = (col, row) => {
    for (let q = row + 1; q < M.H; q++) { if (!isW(col, q)) continue;
      return (V.povY(q) - V.WALL) < V.cell(col, row).cy; }
    return false;
  };
  const hidden = [], openAir = [];
  for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
    const k = M.key(c, r);
    if (grid0.orbs[k] || grid0.power[k]) (occluded(c, r) ? hidden : openAir).push([c, r]);
  }
  const coinRow = (list) => list.map(([c, r]) => {
    const cell = V.cell(c, r);
    const ink = meanInk(dA, dA, dB, cell.cx, cell.cy, 1.2);
    const surf = meanBox(dB, cell.cx, cell.cy, 1.2);
    if (!ink || !surf) return null;
    const kEdge = Math.max(contrast(ink.dark, surf), contrast(ink.light, surf));
    return { c, r, k: contrast(ink.c, surf), kEdge, px: ink.n, rgb: ink.c,
             ink: hexOf(ink.c), surf: hexOf(surf), surfL: lum(surf) };
  }).filter(Boolean);
  const hid = coinRow(hidden), open = coinRow(openAir);
  const summary = (l) => {
    const st = (f) => { const ks = l.map(f).sort((a, b) => a - b);
      return { under3: ks.filter((u) => u < 3).length, min: ks[0], med: ks[ks.length >> 1],
               max: ks[ks.length - 1], mean: ks.reduce((a, b) => a + b, 0) / ks.length }; };
    return { n: l.length, mean: st((o) => o.k), edge: st((o) => o.kEdge) };
  };

  /* ── 3. WHOLE-FRAME CLASSIFICATION ─────────────────────────────────────── */
  /* Every painted pixel of the coins-and-board render assigned to its NEAREST
   * named surface in RGB, so "which surface owns the bright end of the board"
   * is answered over the whole frame instead of over hand-placed boxes. The
   * fills are flat, so nearest-neighbour is exact except on antialiased edges
   * and inside the two gradients (the top face's depth ramp and the contact
   * band), whose endpoints are both in the anchor list. */
  const shadeHex = (h, f) => { const n = parseInt(h.slice(1), 16);
    return [Math.min(255, ((n >> 16) & 255) * f), Math.min(255, ((n >> 8) & 255) * f),
            Math.min(255, (n & 255) * f)]; };
  const rgbOf = (h) => { const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const P = PALV;
  const ANCH = [
    ['wall TOP face (far, x0.90)', shadeHex(P.wall, 0.90)],
    ['wall TOP face (near, x1.10)', shadeHex(P.wall, 1.10)],
    ['wall LIT RIM', rgbOf(P.wallLit)],
    ['wall SOUTH face (mass)', rgbOf(P.wallMass)],
    ['contact band (darkest)', rgbOf(P.pit)],
    ['corridor FLOOR', rgbOf(P.floor)],
    ['coin face (gold)', rgbOf(P.orb)],
    ['coin highlight', rgbOf(P.orbHi)],
    ['coin seat', rgbOf(P.orbLo)],
    ['volt (gate / player)', rgbOf(P.player)],
    ['text', rgbOf(P.text)],
  ];
  const cls = ANCH.map(([n]) => ({ name: n, n: 0, sum: 0 }));
  let painted = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (dA[i + 3] < 255) continue;
      painted++;
      let bi = 0, bd = Infinity;
      for (let k = 0; k < ANCH.length; k++) {
        const a = ANCH[k][1];
        const d = (dA[i] - a[0]) ** 2 + (dA[i + 1] - a[1]) ** 2 + (dA[i + 2] - a[2]) ** 2;
        if (d < bd) { bd = d; bi = k; }
      }
      cls[bi].n++; cls[bi].sum += lum([dA[i], dA[i + 1], dA[i + 2]]);
    }
  }
  const census = cls.filter((o) => o.n)
    .map((o) => ({ hex: hexOf(ANCH.find((a) => a[0] === o.name)[1]), name: o.name,
                   L: lum(ANCH.find((a) => a[0] === o.name)[1]),
                   Lmeas: o.sum / o.n, share: o.n / painted }))
    .sort((a, b) => b.Lmeas - a.Lmeas);
  /* and the raw luminance distribution of the same pixels */
  const ls = new Float64Array(painted); let li = 0;
  for (let i = 0; i < W * H; i++) { const j = i * 4;
    if (dA[j + 3] < 255) continue; ls[li++] = lum([dA[j], dA[j + 1], dA[j + 2]]); }
  const sorted = Array.from(ls).sort((a, b) => a - b);
  const pct = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  const dist = { p50: pct(0.50), p90: pct(0.90), p99: pct(0.99), max: sorted[sorted.length - 1] };

  /* ── 4. THE PICTURES — the REAL playing state, cast on the board ───────── */
  const picState = () => { const s = G.newGame(); s.phase = 'play'; return s; };
  const sPic = picState();
  const PW = Math.round(V.W * KP), PH = Math.round(V.H * KP);
  const PC = mk(PW, PH);
  G.__setContextsForTest(PC.x, PC.c);
  PC.x.clearRect(0, 0, PW, PH);
  G.render(sPic);
  const phone = PC.c.toDataURL('image/png');

  /* a DETAIL strip at 4x the phone scale, cropped around the player's spawn —
   * walls, corridors, coins and the cast in one box, which is the read the
   * inside-out question actually turns on. */
  const KD = KP * 4;
  const D = mk(Math.round(V.W * KD), Math.round(V.H * KD));
  G.__setContextsForTest(D.x, D.c);
  D.x.clearRect(0, 0, D.c.width, D.c.height);
  G.render(sPic);
  /* A ROW IS HALF A COLUMN ON SCREEN under this camera (50 rows of board
   * project into 200 logical px against 25 columns over 202), so a crop that
   * is square in TILES is 2:1 in pixels. The first version of this file cropped
   * +-6 cols by +-5 rows and produced a 8:1 letterbox nobody could judge. */
  const pc = Math.round(sPic.player.x / V.TILE), pr = Math.round(sPic.player.y / V.TILE);
  const c0 = Math.max(0, pc - 5), c1 = Math.min(V.COLS, pc + 6);
  const r0 = Math.max(0, pr - 13), r1 = Math.min(V.ROWS, pr + 13);
  const box = { x0: V.povX(c0, r1) , x1: V.povX(c1, r1),
                y0: V.povY(r0) - V.WALL, y1: V.povY(r1) };
  const dc = mk(Math.round((box.x1 - box.x0) * KD), Math.round((box.y1 - box.y0) * KD));
  dc.x.drawImage(D.c, Math.round(box.x0 * KD), Math.round(box.y0 * KD),
    dc.c.width, dc.c.height, 0, 0, dc.c.width, dc.c.height);
  const detail = dc.c.toDataURL('image/png');

  /* the coins join the surface ranking as measured ink, not as a hex */
  const inkStat = (l) => {
    if (!l.length) return null;
    const m = l.reduce((a, o) => [a[0] + o.rgb[0], a[1] + o.rgb[1], a[2] + o.rgb[2]], [0, 0, 0])
      .map((u) => u / l.length);
    const ls2 = l.map((o) => lum(o.rgb)).sort((a, b) => a - b);
    return { n: l.length, min: ls2[0], max: ls2[ls2.length - 1],
             mean: ls2.reduce((a, b) => a + b, 0) / ls2.length, hex: hexOf(m) };
  };

  const surfaces = {};
  for (const k of Object.keys(probe)) surfaces[k] = stat(k);
  surfaces['COIN ink, open air'] = inkStat(open);
  surfaces['COIN ink, x-rayed'] = inkStat(hid);

  return {
    view: { W: V.W, H: V.H, COLS: V.COLS, ROWS: V.ROWS, TILE: V.TILE, WALL: V.WALL },
    render: { W, H, PW, PH, KP },
    surfaces,
    coins: { hidden: summary(hid), open: summary(open),
             worstHidden: hid.slice().sort((a, b) => a.k - b.k).slice(0, 4),
             medianHidden: hid.slice().sort((a, b) => a.k - b.k)[hid.length >> 1],
             hiddenAll: hid.map((o) => o.k) },
    census, dist, painted,
    phone, detail, spawn: [pc, pr],
  };
}

/* ── report ──────────────────────────────────────────────────────────────── */
mkdirSync(OUT, { recursive: true });
const f3 = (u) => (u === null || u === undefined ? '  n/a ' : u.toFixed(3));
const f2 = (u) => (u === null || u === undefined ? ' n/a' : u.toFixed(2));

console.log('\n  PALCHECK — the shipped renderer, the shipped 25x50 board, three palettes');
console.log('  ' + '\u2500'.repeat(76));
const v0 = results[0];
console.log(`  logical view ${v0.view.W} x ${v0.view.H} · board ${v0.view.COLS} x ${v0.view.ROWS}` +
  ` · TILE ${v0.view.TILE} · wall ${v0.view.WALL}px (0.50 tile)`);
console.log(`  measured at ${v0.render.W} x ${v0.render.H} device px (${K}x logical)`);
console.log(`  phone render ${v0.render.PW} x ${v0.render.PH} device px (Pixel 7: 412 CSS, DPR 2.625)`);

for (const v of results) {
  console.log(`\n  \u2500\u2500 ${v.label} \u2500\u2500`);
  console.log('     SURFACE LUMINANCE, ranked (measured on the real render, not on a hex)');
  console.log('       surface                        rel.lum   min     max      n   mean hex');
  const order = Object.entries(v.surfaces)
    .filter(([, s]) => s)
    .sort((a, b) => b[1].mean - a[1].mean);
  for (const [k, s] of order)
    console.log(`       ${k.padEnd(28)}  ${f3(s.mean)}   ${f3(s.min)}  ${f3(s.max)} ${String(s.n).padStart(6)}   ${s.hex}`);

  console.log('\n     WHOLE FRAME — every painted pixel assigned to its nearest named surface');
  console.log('       surface                        rel.lum   share');
  for (const c of v.census)
    console.log(`       ${c.name.padEnd(28)}  ${f3(c.Lmeas)}   ${(c.share * 100).toFixed(1).padStart(5)}%`);
  console.log(`       distribution over ${v.painted} painted px: p50 ${f3(v.dist.p50)}` +
    ` · p90 ${f3(v.dist.p90)} · p99 ${f3(v.dist.p99)} · max ${f3(v.dist.max)}`);

  const h = v.coins.hidden, o = v.coins.open, m = v.coins.medianHidden;
  const line = (t, s) => `       ${t.padEnd(22)} ${String(s.under3).padStart(3)} under 3:1   ` +
    `min ${f2(s.min)} · median ${f2(s.med)} · mean ${f2(s.mean)} · max ${f2(s.max)}`;
  console.log(`\n     X-RAYED coins vs the surface they are drawn over (their own wall top) — n=${h.n}`);
  console.log(line('coin MEAN ink', h.mean));
  console.log(line('coin best EDGE step', h.edge));
  console.log(`       the median coin (${m.c},${m.r}): ink ${m.ink} on ${m.surf}` +
    ` = ${m.k.toFixed(2)}:1 mean, ${m.kEdge.toFixed(2)}:1 best edge`);
  console.log(`     OPEN-AIR coins on the corridor floor (the control) — n=${o.n}`);
  console.log(line('coin MEAN ink', o.mean));
  console.log(line('coin best EDGE step', o.edge));
}

/* the pictures */
const saved = [];
for (const v of results) {
  const p1 = `${OUT}/PALCHECK-${v.id.toUpperCase()}.png`;
  writeFileSync(p1, Buffer.from(v.phone.split(',')[1], 'base64'));
  saved.push(p1);
  const p2 = `${OUT}/PALCHECK-${v.id.toUpperCase()}-DETAIL.png`;
  writeFileSync(p2, Buffer.from(v.detail.split(',')[1], 'base64'));
  saved.push(p2);
}

/* composites, built in the page so the labels are drawn with a real 2D ctx.
 * The TRIPTYCH is the three CANDIDATES only; the diagnostic is its own file so
 * a decision pack cannot accidentally be read as a four-way choice. */
const main = results.filter((r) => !r.diag);
const comps = await page.evaluate(async (imgs, labels) => {
  const load = (u) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = u; });
  const build = async (list, gap, title) => {
    const im = await Promise.all(list.map(load));
    const LB = 46, TB = title ? 54 : 0;
    const w = im.reduce((a, b) => a + b.width, 0) + gap * (im.length + 1);
    const h = Math.max(...im.map((i) => i.height)) + LB + gap * 2 + TB;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = '#15181d'; x.fillRect(0, 0, w, h);
    if (title) { x.fillStyle = '#e8ecf1'; x.font = '600 30px system-ui, sans-serif';
      x.textBaseline = 'top'; x.fillText(title, gap, 14); }
    let ox = gap;
    im.forEach((i, k) => {
      x.drawImage(i, ox, TB + gap);
      x.strokeStyle = '#3a4048'; x.lineWidth = 2;
      x.strokeRect(ox - 1, TB + gap - 1, i.width + 2, i.height + 2);
      x.fillStyle = '#e8ecf1'; x.font = '600 26px system-ui, sans-serif';
      x.textBaseline = 'top'; x.textAlign = 'left';
      x.fillText(labels[k], ox, TB + gap + i.height + 10);
      ox += i.width + gap;
    });
    return c.toDataURL('image/png');
  };
  return {
    phones: await build(imgs.map((o) => o.phone), 22,
      'SWOOBAH MAN — the real 25x50 board, the real renderer, at Pixel 7 resolution'),
    details: await build(imgs.map((o) => o.detail), 22,
      'DETAIL — the same crop around the player spawn, 4x phone scale'),
  };
}, main.map((r) => ({ phone: r.phone, detail: r.detail })), main.map((r) => r.label));

writeFileSync(`${OUT}/PALCHECK-TRIPTYCH.png`, Buffer.from(comps.phones.split(',')[1], 'base64'));
writeFileSync(`${OUT}/PALCHECK-TRIPTYCH-DETAIL.png`, Buffer.from(comps.details.split(',')[1], 'base64'));
saved.push(`${OUT}/PALCHECK-TRIPTYCH.png`, `${OUT}/PALCHECK-TRIPTYCH-DETAIL.png`);

console.log('\n  images:');
for (const s of saved) console.log('    ' + s);
console.log('');
await browser.close();

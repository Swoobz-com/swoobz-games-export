/* slib.mjs — the picture furniture for STEP 3d/3e's sheets. NOTHING here
 * measures anything that decides anything: it crops, magnifies, captions and
 * hashes. Every number a sheet carries comes from grab.mjs / lib2.mjs, which
 * are the instruments the gates already use.
 *
 * WHY A LOCAL FILE AT ALL. Two things this round needs do not exist upstream:
 *
 *   bigLabel()  output/tilemock2/lib2.mjs `label` is a fixed 3x5 glyph at S=2,
 *               i.e. 10 px tall. On a 3200-px-wide contact sheet that is not a
 *               label, it is a smudge. HOUSE LAW 1 says every panel is labelled
 *               IN THE IMAGE, so the caption has to survive the sheet's own
 *               scale. This does NOT re-implement the font: it draws through
 *               lib2's own `label` onto a small strip and nearest-neighbours the
 *               strip up, so the glyphs are lib2's glyphs and nothing else.
 *
 *   sheetOf()   the row/caption/gutter arithmetic, so the four sheets are laid
 *               out by ONE function and a panel cannot silently be a different
 *               size on one sheet than another.
 */
import { blank, blit, nnUp, label } from '../tilemock2/lib2.mjs';

export const BG = [14, 10, 14];
export const FG = [236, 226, 232];
export const DIM = [150, 132, 146];

/** lib2's `label`, drawn on a strip and magnified by k. Uppercased by lib2.
 *  The glyph set is A-Z 0-9 and  . / - | : ( ) % + =  — anything else comes out
 *  blank, so captions here use only those. */
export function bigLabel(dst, text, x0, y0, k = 3, rgb = FG, bg = BG) {
  const w = text.length * 8 + 6, h = 14;
  const t = blank(w, h, bg);
  label(t, text, 3, 3, rgb);
  blit(dst, nnUp(t, k), x0, y0);
  return { w: w * k, h: h * k };
}
export const capH = (k = 3) => 14 * k;

/** A contact sheet: a title, then rows of { cap, panels: [{cap, img}] }.
 *  Panels in a row are laid left to right; every panel gets its own caption
 *  directly above it. Gaps and margins are the same on every sheet. */
export function sheetOf(title, rows, { gap = 18, margin = 20, k = 3, sub = [] } = {}) {
  /* A CAPTION MAY BE WIDER THAN ITS PANEL, and a sheet whose last caption is
   * clipped by the right edge is a sheet with an unlabelled panel — house law 1
   * again. The width therefore budgets for the caption, not only the picture. */
  const rowW = (r) => {
    let x = 0, need = 0;
    for (const p of r.panels) {
      need = Math.max(need, x + Math.max(p.img.w, p.cap.length * 8 * k));
      x += p.img.w + gap;
    }
    return Math.max(need, r.cap.length * 8 * k);
  };
  const subK = Math.max(1, k - 1);
  const W = Math.max(...rows.map(rowW), title.length * 8 * k, ...sub.map((s) => s.length * 8 * subK)) + margin * 2;
  const titleH = capH(k) + 8;
  const subH = sub.length * (capH(subK) + 4);
  const rowH = (r) => capH(k) + 6 + capH(k) + 6 + Math.max(...r.panels.map((p) => p.img.h));
  const H = margin + titleH + subH + 10 + rows.reduce((s, r) => s + rowH(r) + gap + 8, 0) + margin;
  const sh = blank(W, H, BG);
  let y = margin;
  bigLabel(sh, title, margin, y, k, FG);
  y += titleH;
  for (const s of sub) { bigLabel(sh, s, margin, y, subK, DIM); y += capH(subK) + 4; }
  y += 10;
  for (const r of rows) {
    bigLabel(sh, r.cap, margin, y, k, FG);
    y += capH(k) + 6;
    /* CENTRED, so a sheet whose width is set by a long caption does not hand
     * Tim a picture pinned to one edge with a field of black beside it —
     * BUT ONLY IF EVERY CAPTION STILL FITS. The width above was budgeted for a
     * LEFT-aligned block; centring moves captions right and can push the last
     * one off the edge, which is house law 1 broken by a cosmetic. So centring
     * is checked and abandoned rather than assumed. */
    const blockW = r.panels.reduce((s, p) => s + p.img.w, 0) + gap * (r.panels.length - 1);
    let x0 = margin + Math.max(0, Math.floor((W - 2 * margin - blockW) / 2));
    {
      let xx = x0, over = false;
      for (const p of r.panels) { if (xx + p.cap.length * 8 * k > W - margin) over = true; xx += p.img.w + gap; }
      if (over) x0 = margin;
    }
    let x = x0;
    for (const p of r.panels) { bigLabel(sh, p.cap, x, y, k, FG); x += p.img.w + gap; }
    y += capH(k) + 6;
    x = x0;
    for (const p of r.panels) { blit(sh, p.img, x, y); x += p.img.w + gap; }
    y += Math.max(...r.panels.map((p) => p.img.h)) + gap + 8;
  }
  return sh;
}

/** Box-average downsample to an exact size — VERBATIM from output/stones/
 *  cobpics.mjs `fit` (also copied into B7PZERO/eye.mjs for the same reason:
 *  both are top-level SCRIPTS and cannot be imported). It is how every 377-px
 *  panel in the record was made, so a new one has to be made the same way. */
export function fit(img, W, H) {
  const o = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) };
  const sx = img.w / W, sy = img.h / H;
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
        const i = (yy * img.w + xx) * 4;
        r += img.d[i]; g += img.d[i + 1]; b += img.d[i + 2]; n++;
      }
      const o2 = (y * W + x) * 4;
      o.d[o2] = r / n; o.d[o2 + 1] = g / n; o.d[o2 + 2] = b / n; o.d[o2 + 3] = 255;
    }
  }
  return o;
}

/** How much two same-size buffers differ — the cheap companion to the hash.
 *  A hash says "not identical"; this says "and by how much", which is the
 *  difference between a seam that fired and a seam that fired VISIBLY. */
export function diffOf(a, b) {
  let n = 0, big = 0, sum = 0, mx = 0;
  const N = a.w * a.h;
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    const d = Math.max(Math.abs(a.d[o] - b.d[o]), Math.abs(a.d[o + 1] - b.d[o + 1]),
                       Math.abs(a.d[o + 2] - b.d[o + 2]));
    if (d >= 2) n++;
    if (d >= 8) big++;
    sum += d; if (d > mx) mx = d;
  }
  return { pct2: 100 * n / N, pct8: 100 * big / N, mean: sum / N, max: mx };
}

/** THE POSE FOR THE THREE POSITIONS — VERBATIM from output/stones/B7PZERO/
 *  eye.mjs:88-121, which took it verbatim from output/stones/cobpics.mjs.
 *  Copied, not re-written, for the reason eye.mjs states: a second, differently
 *  written pose would make the three positions a DIFFERENT three positions. */
export const poseJS = (which, extra) => `
  var M = window.SwoobahMaze, D4 = { up: [0,-1], down: [0,1], left: [-1,0], right: [1,0] };
  var key = function (c, r) { return r * V.COLS + c; };
  var prev = new Map([[key(M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row), null]]);
  var q = [[M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row]];
  while (q.length) {
    var cr = q.shift(), c = cr[0], r = cr[1];
    if (c === M.GATE.col && r === M.GATE.row) break;
    for (var k in D4) {
      var nc = M.wrapCol(c + D4[k][0], r), nr = r + D4[k][1];
      if (nr < 0 || nr >= V.ROWS || M.isWall(S.grid, nc, nr) || prev.has(key(nc, nr))) continue;
      prev.set(key(nc, nr), [c, r]); q.push([nc, nr]);
    }
  }
  var path = [], cur = [M.GATE.col, M.GATE.row];
  while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])) || null; }
  path.reverse();
  var SPOT = [path[0], path[Math.floor(path.length * 0.55)], path[path.length - 2]][${which}];
  var pc = SPOT[0], pr = SPOT[1];
  if (M.isWall(S.grid, pc, pr)) throw new Error('posed on a WALL');
  var lastX = -1, lastY = -1, still = 0;
  for (var t = 0; t < 600; t++) {
    S.player.x = pc * V.TILE + V.TILE / 2; S.player.y = pr * V.TILE + V.TILE / 2;
    S.player.col = pc; S.player.row = pr; S.player.dir = 'up'; S.player.wantDir = null;
    S.player.acc = 0; S.player.cornerPx = 0;
    S.hunters.forEach(function (h) { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
    G.tick(S);
    var a = V.CAM.at();
    if (a.x === lastX && a.y === lastY) { if (++still >= 3) break; } else still = 0;
    lastX = a.x; lastY = a.y;
  }
  V.CAM.zoom(1.62);
  ${extra || ''}
`;

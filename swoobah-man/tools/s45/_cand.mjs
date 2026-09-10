/* S45 round 2 — apply / revert a draw-loop candidate as an exact text swap, so a candidate can be
 * tried, dumped, compared, reverted, and re-applied for its frame-time measurement reproducibly.
 *
 *   node tools/s45/_cand.mjs A apply      # band as SOURCE SUB-RECT (no clip/save/restore) in drawLavaBounce + s41LavaRim
 *   node tools/s45/_cand.mjs A revert
 *   node tools/s45/_cand.mjs D1 apply     # path lights as ONE drift-locked layer (boardxl.js) -- MEASUREMENT ONLY, not shippable under CAM_DRIFT
 *   node tools/s45/_cand.mjs D1 revert
 *   node tools/s45/_cand.mjs status
 * Refuses to apply twice or revert what is not applied (the swap must match exactly once).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const GAME = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const XL = resolve(GAME, 'js', 'xlplay.js'), BX = resolve(GAME, 'js', 'boardxl.js');

const CANDS = {
  A: [
    { file: XL,
      from: `      ctx.save();
      ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
      ctx.globalAlpha = a;
      ctx.drawImage(warm, sx, sy, boxW, boxH, dx, dy, w, h);
      ctx.restore();`,
      to: `      /* S45 cand A: the band as a SOURCE SUB-RECT — no clip, no save/restore. The dest band maps
       * back onto the sheet through the same (w,h)/(boxW,boxH) ratio the full blit uses. */
      ctx.globalAlpha = a;
      ctx.drawImage(warm, sx + (bx - dx) / w * boxW, sy + (by - dy) / h * boxH, bw / w * boxW, bh / h * boxH,
                    bx, by, bw, bh);` },
    { file: XL,
      from: `      ctx.save();
      ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
      ctx.globalAlpha = a;
      ctx.drawImage(rim, sx, sy, cellWH[0], cellWH[1], dx, dy, w, h);
      ctx.restore();`,
      to: `      /* S45 cand A (s41 twin): the band as a SOURCE SUB-RECT — no clip, no save/restore. */
      ctx.globalAlpha = a;
      ctx.drawImage(rim, sx + (bx - dx) / w * cellWH[0], sy + (by - dy) / h * cellWH[1], bw / w * cellWH[0], bh / h * cellWH[1],
                    bx, by, bw, bh);` },
  ],
  D1: [
    { file: BX,
      from: `  function drawBoardMarks(ctx, t, eaten) {
    var i, j, xy, s;
    warmSprites();
    for (j = 0; j < MOVE.rows; j++) for (i = 0; i < MOVE.cols; i++) {
      if (!laneAt(i, j)) continue;
      xy = cellToScreen(i, j);
      s = cellSize(i, j);
      pathLight(ctx, xy[0], xy[1], Math.min(s[0], s[1]));
    }`,
      to: `  /* S45 cand D1: the path lights are PERMANENT and static per layout, so they are composited once
   * into a transparent layer the size of the canvas and blitted as ONE drawImage per frame instead
   * of one per lane square. Rebuilt when the drift-free size changes (same key as warmSprites). */
  var lightLayer = null, lightLayerFor = null, lightLayerCount = 0;
  function pathLightLayer(cw, ch) {
    var sig = view.baseW + 'x' + view.baseH + '@' + cw + 'x' + ch;   /* DRIFT-LOCKED: the lights would NOT follow the 0.5 % camera drift -- measurement only */
    if (lightLayer && lightLayerFor === sig) return lightLayer;
    var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    var g = cv.getContext('2d'), n = 0;
    for (var j = 0; j < MOVE.rows; j++) for (var i = 0; i < MOVE.cols; i++) {
      if (!laneAt(i, j)) continue;
      var xy = cellToScreen(i, j), s = cellSize(i, j);
      var sp = pathLightSprite(Math.max(1.2, Math.min(s[0], s[1]) * 0.105));
      if (!sp || !sp.img) return null;          /* a sprite is still importing: draw direct this frame */
      g.drawImage(sp.img, xy[0] - sp.R, xy[1] - sp.R); n++;
    }
    lightLayer = cv; lightLayerFor = sig; lightLayerCount = n;
    return cv;
  }
  function drawBoardMarks(ctx, t, eaten) {
    var i, j, xy, s;
    warmSprites();
    var layer = ctx.canvas ? pathLightLayer(ctx.canvas.width, ctx.canvas.height) : null;
    if (layer) ctx.drawImage(layer, 0, 0);
    else for (j = 0; j < MOVE.rows; j++) for (i = 0; i < MOVE.cols; i++) {
      if (!laneAt(i, j)) continue;
      xy = cellToScreen(i, j);
      s = cellSize(i, j);
      pathLight(ctx, xy[0], xy[1], Math.min(s[0], s[1]));
    }` },
  ],
};

const [name, mode] = process.argv.slice(2);
if (name === 'status' || !name) {
  for (const [k, swaps] of Object.entries(CANDS)) {
    const st = swaps.map((s) => { const src = readFileSync(s.file, 'utf8'); return src.includes(s.to) ? 'applied' : src.includes(s.from) ? 'clean' : 'UNKNOWN'; });
    console.log(k, st.join(' / '));
  }
  process.exit(0);
}
const swaps = CANDS[name];
if (!swaps || !['apply', 'revert'].includes(mode)) { console.log('usage: node tools/s45/_cand.mjs <A|D1> <apply|revert> | status'); process.exit(2); }
for (const s of swaps) {
  const src = readFileSync(s.file, 'utf8');
  const [from, to] = mode === 'apply' ? [s.from, s.to] : [s.to, s.from];
  const n = src.split(from).length - 1;
  if (n !== 1) { console.log(`${name} ${mode}: expected exactly 1 match in ${s.file}, found ${n} — nothing written`); process.exit(1); }
  writeFileSync(s.file, src.replace(from, to));
  console.log(`${name} ${mode}: ${s.file} patched`);
}

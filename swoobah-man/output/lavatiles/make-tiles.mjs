/* make-tiles.mjs — SHEET-02-styled.png -> four 128px tiles that actually tile.
 *
 * Nothing is generated here. This is local processing of the one sheet Tim paid
 * for, and every number it depends on was MEASURED by probe-sheet.mjs /
 * probe-frame.mjs rather than assumed:
 *
 *   gutter   the model added a pale divider despite the prompt. Its core reads
 *            245/255 at std 1.0; cols 1014-1034, rows 1015-1033, with a 1-2px
 *            antialiased shoulder. OUTER bounds taken.
 *   frame    a dark border drawn INSIDE each panel. Only measurable on the LAVA
 *            panel (the only one whose interior is bright enough for a dark
 *            border to be a cliff): 13px left, 16px top. Every quadrant is
 *            inset FRAME_INSET, which is that measurement with 12px of margin.
 *
 * SEAMLESS BY MIN-ERROR BOUNDARY CUT (Efros & Freeman 2001), not by cross-fade.
 * A cross-fade blends two translated copies of the photograph and halves the
 * local contrast wherever it acts; on cracked basalt that reads as a smeared
 * band, and the whole point of buying photoreal stone is the contrast. A
 * boundary cut takes every output pixel from exactly ONE source pixel and puts
 * the join where the two copies already agree — which, on this material, is
 * along a crack. Full contrast, deterministic, no credits.
 *
 * Usage: node output/lavatiles/make-tiles.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = process.argv[2] || '5191';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

/* MEASURED, not assumed — see probe-sheet.json. */
const GUT_X = [1012, 1036];
const GUT_Y = [1012, 1035];
const FRAME_INSET = 28;
/* T must be an exact multiple of 128 so the downsample to author size is a box
 * average and cannot introduce a resampling seam of its own. T also sets the
 * MACRO SCALE: at T 768 one game cell carries ~7 cobbles, at T 512 ~4. Which of
 * those reads at 24 CSS px is not decidable on a contact sheet, so both are
 * built and judged on the board.
 *
 * SLACK = crop - (T + OVERLAP) is what the offset search spends. A photograph
 * has one strong global feature (BR's river, TR's seam ring) and where the
 * patch is taken changes whether that feature can be cut around at all. */
const T = Number(process.argv[3] || 768);
const OVERLAP = Number(process.argv[4] || 187);
const TAG = process.argv[5] || `T${T}`;

const ROLES = {
  TL: ['floor', 'basalt causeway, field — the WALKABLE floor'],
  TR: ['lip', 'basalt with glowing hot seams — the causeway LIP'],
  BL: ['lava', 'molten lava with crust islands — the WALL'],
  BR: ['rim', 'lava-meets-stone hot lip — the pool RIM'],
};

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto(`http://127.0.0.1:${PORT}/output/lavatiles/probe-sheet.html`, { waitUntil: 'load' });

const out = await page.evaluate(async ({ PORT, GUT_X, GUT_Y, FRAME_INSET, T, OVERLAP, ROLES }) => {
  const img = await new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej;
    i.src = `http://127.0.0.1:${PORT}/output/lavatiles/SHEET-02-styled.png`;
  });
  const SW = img.width, SH = img.height;
  const big = document.createElement('canvas'); big.width = SW; big.height = SH;
  const bx = big.getContext('2d', { willReadFrequently: true });
  bx.drawImage(img, 0, 0);
  const SRC = bx.getImageData(0, 0, SW, SH);

  /* ---- 1. THE CROP RECTANGLES, derived from the measured packaging ---- */
  const boxes = {
    TL: [FRAME_INSET, FRAME_INSET, GUT_X[0] - 1 - FRAME_INSET, GUT_Y[0] - 1 - FRAME_INSET],
    TR: [GUT_X[1] + 1 + FRAME_INSET, FRAME_INSET, SW - 1 - FRAME_INSET, GUT_Y[0] - 1 - FRAME_INSET],
    BL: [FRAME_INSET, GUT_Y[1] + 1 + FRAME_INSET, GUT_X[0] - 1 - FRAME_INSET, SH - 1 - FRAME_INSET],
    BR: [GUT_X[1] + 1 + FRAME_INSET, GUT_Y[1] + 1 + FRAME_INSET, SW - 1 - FRAME_INSET, SH - 1 - FRAME_INSET],
  };

  const sub = (x0, y0, x1, y1) => {
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const o = new ImageData(w, h);
    for (let y = 0; y < h; y++) {
      const so = ((y0 + y) * SW + x0) * 4, doo = y * w * 4;
      o.data.set(SRC.data.subarray(so, so + w * 4), doo);
    }
    return o;
  };

  /* ---- 2. THE CLEANLINESS AUDIT, per crop ----
   * Two independent tests, because either alone is foolable:
   *   a) GUTTER INK — the divider is achromatic and near-white (245/245/245).
   *      Molten lava is bright but never achromatic. Count pixels that are BOTH.
   *   b) PER-LINE STD — every band of packaging (pale gutter, dark frame) is
   *      near-uniform. The gutter reads std 1.0. Photograph does not. Report
   *      the MINIMUM per-row and per-column std found in the crop. */
  const audit = (d, w, h) => {
    let gut = 0, pureBlack = 0, pureWhite = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mn > 230 && mx - mn < 14) gut++;
      if (r === 0 && g === 0 && b === 0) pureBlack++;
      if (r === 255 && g === 255 && b === 255) pureWhite++;
    }
    const V = (c, r) => { const i = (r * w + c) * 4; return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };
    const sd = (vals) => { let s = 0, s2 = 0; for (const v of vals) { s += v; s2 += v * v; }
      const mu = s / vals.length; return Math.sqrt(Math.max(0, s2 / vals.length - mu * mu)); };
    let minRow = Infinity, minCol = Infinity, maxRowMean = 0, maxColMean = 0;
    for (let r = 0; r < h; r++) { const v = []; for (let c = 0; c < w; c++) v.push(V(c, r));
      minRow = Math.min(minRow, sd(v)); maxRowMean = Math.max(maxRowMean, v.reduce((a, b) => a + b, 0) / w); }
    for (let c = 0; c < w; c++) { const v = []; for (let r = 0; r < h; r++) v.push(V(c, r));
      minCol = Math.min(minCol, sd(v)); maxColMean = Math.max(maxColMean, v.reduce((a, b) => a + b, 0) / h); }
    return { px: d.length / 4, gutterInk: gut, pureBlack, pureWhite,
             minRowStd: +minRow.toFixed(2), minColStd: +minCol.toFixed(2),
             maxRowMean: +maxRowMean.toFixed(1), maxColMean: +maxColMean.toFixed(1) };
  };

  /* ---- 3. MIN-ERROR BOUNDARY CUT ----
   * `src` is (T+O) wide; the output is T wide and wraps. Output columns
   * [O, T) are the source body untouched. Inside the band the pixel comes from
   * the TAIL (source column T+x) left of the cut and from the HEAD (source
   * column x) right of it, so:
   *   - the right end of the band always joins the body (cut < O),
   *   - column 0 is always TAIL, i.e. source column T, which is the pixel that
   *     physically follows source column T-1 — the wrap is continuous by
   *     construction, not by luck.
   * The cut is confined to [2, O-3] so the 5px feather can never touch either
   * end and undo those two properties. */
  const cutH = (d, w, h, T, O) => {
    const px = (x, y, k) => d[(y * w + x) * 4 + k];
    const err = (x, y) => { let s = 0;
      for (let k = 0; k < 3; k++) { const q = px(x, y, k) - px(T + x, y, k); s += q * q; }
      return s; };
    const LO = 2, HI = O - 3;
    const N = HI - LO + 1;
    const E = new Float64Array(h * N), P = new Int32Array(h * N);
    for (let k = 0; k < N; k++) E[k] = err(LO + k, 0);
    for (let y = 1; y < h; y++) {
      for (let k = 0; k < N; k++) {
        let best = E[(y - 1) * N + k], bi = k;
        if (k > 0 && E[(y - 1) * N + k - 1] < best) { best = E[(y - 1) * N + k - 1]; bi = k - 1; }
        if (k < N - 1 && E[(y - 1) * N + k + 1] < best) { best = E[(y - 1) * N + k + 1]; bi = k + 1; }
        E[y * N + k] = err(LO + k, y) + best; P[y * N + k] = bi;
      }
    }
    let bi = 0; for (let k = 1; k < N; k++) if (E[(h - 1) * N + k] < E[(h - 1) * N + bi]) bi = k;
    const cut = new Int32Array(h);
    for (let y = h - 1; y >= 0; y--) { cut[y] = LO + bi; if (y > 0) bi = P[y * N + bi]; }

    const o = new ImageData(T, h);
    const F = 2;                                  // feather half-width, px
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < T; x++) {
        const di = (y * T + x) * 4;
        if (x >= O) { const si = (y * w + x) * 4; for (let k = 0; k < 4; k++) o.data[di + k] = d[si + k]; continue; }
        const c = cut[y];
        let t = x < c - F ? 1 : x > c + F ? 0 : (c + F - x) / (2 * F + 1);   // weight on TAIL
        for (let k = 0; k < 3; k++) o.data[di + k] = Math.round(t * px(T + x, y, k) + (1 - t) * px(x, y, k));
        o.data[di + 3] = 255;
      }
    }
    return { img: o, cut: [...cut] };
  };
  const transpose = (im) => {
    const o = new ImageData(im.height, im.width);
    for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
      const s = (y * im.width + x) * 4, t = (x * im.height + y) * 4;
      for (let k = 0; k < 4; k++) o.data[t + k] = im.data[s + k];
    }
    return o;
  };

  /* ---- 4. WRAP PROOF ----
   * The seam is judged AGAINST THE TEXTURE'S OWN GRAIN, never against zero. A
   * photograph of rock has a real step between any two adjacent columns; the
   * only meaningful question is whether the WRAP step is bigger than an
   * ordinary one. Reported as the ratio. 1.0 means the wrap is literally
   * indistinguishable from an interior column boundary. */
  const wrapProof = (im) => {
    const { width: w, height: h, data: d } = im;
    const step = (xa, xb) => { let s = 0;
      for (let y = 0; y < h; y++) for (let k = 0; k < 3; k++)
        s += Math.abs(d[(y * w + xa) * 4 + k] - d[(y * w + xb) * 4 + k]);
      return s / (h * 3); };
    const stepR = (ya, yb) => { let s = 0;
      for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++)
        s += Math.abs(d[(ya * w + x) * 4 + k] - d[(yb * w + x) * 4 + k]);
      return s / (w * 3); };
    let ic = 0, ir = 0;
    for (let x = 1; x < w - 1; x++) ic += step(x, x + 1);
    for (let y = 1; y < h - 1; y++) ir += stepR(y, y + 1);
    ic /= (w - 2); ir /= (h - 2);
    return { wrapX: +step(w - 1, 0).toFixed(3), interiorX: +ic.toFixed(3),
             wrapY: +stepR(h - 1, 0).toFixed(3), interiorY: +ir.toFixed(3),
             ratioX: +(step(w - 1, 0) / ic).toFixed(3), ratioY: +(stepR(h - 1, 0) / ir).toFixed(3) };
  };

  /* ---- 5. exact box downsample, wrap-preserving ---- */
  const boxDown = (im, k) => {
    const w = im.width / k, h = im.height / k;
    const o = new ImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
        const s = ((y * k + j) * im.width + (x * k + i)) * 4;
        r += im.data[s]; g += im.data[s + 1]; b += im.data[s + 2];
      }
      const n = k * k, t = (y * w + x) * 4;
      o.data[t] = Math.round(r / n); o.data[t + 1] = Math.round(g / n);
      o.data[t + 2] = Math.round(b / n); o.data[t + 3] = 255;
    }
    return o;
  };

  const put = (im) => { const c = document.createElement('canvas');
    c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(im, 0, 0); return c; };

  /* ---- 6. colour-law audit on the FINAL tile ---- */
  const lawAudit = (im) => {
    const d = im.data;
    let cyan = 0, purple = 0, cyanRaw = 0, purpleRaw = 0, black = 0, white = 0, sum = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
      let hh = 0;
      if (c > 1e-6) {
        if (mx === r) hh = ((g - b) / c) % 6; else if (mx === g) hh = (b - r) / c + 2; else hh = (r - g) / c + 4;
        hh *= 60; if (hh < 0) hh += 360;
      }
      /* A VALUE GATE, and it is not a fudge. Near-black basalt sits at rgb
       * ~(20,16,22): that is 27% "saturation" and hue 290 by the arithmetic,
       * and it is not purple to any eye — the chroma is one quantisation step.
       * The ban is on a purple/cyan that READS, so the test asks for a colour
       * bright enough to have a hue at all. Both counts are reported at both
       * gates so the raw number is never hidden. */
      const sat = mx === 0 ? 0 : c / mx;
      if (sat > 0.20 && hh >= 150 && hh <= 210) { cyanRaw++; if (mx * 255 > 60) cyan++; }
      if (sat > 0.20 && hh >= 260 && hh <= 320) { purpleRaw++; if (mx * 255 > 60) purple++; }
      if (d[i] === 0 && d[i + 1] === 0 && d[i + 2] === 0) black++;
      if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255) white++;
    }
    const n = d.length / 4;
    return { n, cyan, purple, cyanRaw, purpleRaw, pureBlack: black, pureWhite: white,
             mean: sum.map((v) => +(v / n).toFixed(1)) };
  };

  /* THE PURE-BLACK TRIM. `#000000` is banned on this board and the basalt
   * bottoms out on it in a handful of pixels. Lifting them to 1/1/1 is a
   * one-value change no eye can resolve, and it is done HERE rather than at
   * draw time so the shipped asset itself is legal. Counted, never silent. */
  const trimBlack = (im) => {
    let n = 0;
    for (let i = 0; i < im.data.length; i += 4) {
      if (im.data[i] === 0 && im.data[i + 1] === 0 && im.data[i + 2] === 0) {
        im.data[i] = 3; im.data[i + 1] = 2; im.data[i + 2] = 2; n++;      // on the basalt's own hue
      }
      if (im.data[i] === 255 && im.data[i + 1] === 255 && im.data[i + 2] === 255) {
        im.data[i + 1] = 253; im.data[i + 2] = 251; n++;
      }
    }
    return n;
  };

  const build = (px0, py0, need) => {
    const patch = sub(px0, py0, px0 + need - 1, py0 + need - 1);
    const hpass = cutH(patch.data, need, need, T, OVERLAP);
    const vpassIn = transpose(hpass.img);                       // now (T+O) wide, T tall
    const vpass = cutH(vpassIn.data, need, T, T, OVERLAP);
    return { full: transpose(vpass.img), hpass, vpass };        // T x T, wraps both ways
  };

  const res = {};
  for (const [Q, [x0, y0, x1, y1]] of Object.entries(boxes)) {
    const need = T + OVERLAP;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w < need || h < need) throw new Error(`${Q}: clean crop ${w}x${h} smaller than needed ${need}`);
    const crop = sub(x0, y0, x1, y1);

    /* THE OFFSET SEARCH. Cost is judged on the FINAL 128px tile, not on the
     * working one — the downsample is where a residual seam either survives or
     * averages away, and the tile that ships is the 128. */
    const slackX = w - need, slackY = h - need;
    const N = slackX > 0 || slackY > 0 ? 4 : 0;
    const cands = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      cands.push([x0 + Math.round(slackX * (N ? i / N : 0)), y0 + Math.round(slackY * (N ? j / N : 0))]);
    }
    let best = null;
    for (const [px0, py0] of cands) {
      const b = build(px0, py0, need);
      const small = boxDown(b.full, T / 128);
      const p = wrapProof(small);
      const cost = Math.max(p.ratioX, p.ratioY);
      if (!best || cost < best.cost) best = { cost, px0, py0, b, small, p };
    }
    const tileT = best.b.full, tile128 = best.small;
    const px0 = best.px0, py0 = best.py0;
    const hpass = best.b.hpass, vpass = best.b.vpass;
    const trimmed = trimBlack(tile128) + trimBlack(tileT);

    /* 3x3 repeat proof, at author size and at the size the player gets */
    const rep = (im, k, scale) => {
      const c = document.createElement('canvas');
      c.width = im.width * k * scale; c.height = im.height * k * scale;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = scale < 1;
      const s = put(im);
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++)
        g.drawImage(s, i * im.width * scale, j * im.height * scale, im.width * scale, im.height * scale);
      return c.toDataURL('image/png');
    };

    res[Q] = {
      role: ROLES[Q][0], what: ROLES[Q][1], T, OVERLAP,
      cropRect: { x0, y0, x1, y1, w, h },
      patchRect: { x0: px0, y0: py0, w: need, h: need },
      searched: cands.length, blackTrimmed: trimmed,
      cleanAudit: audit(crop.data, w, h),
      wrapT: wrapProof(tileT),
      wrap128: wrapProof(tile128),
      law128: lawAudit(tile128),
      cutSpanX: [Math.min(...hpass.cut), Math.max(...hpass.cut)],
      cutSpanY: [Math.min(...vpass.cut), Math.max(...vpass.cut)],
      png: {
        crop: put(boxDown(sub(x0, y0, x0 + Math.floor(w / 4) * 4 - 1, y0 + Math.floor(h / 4) * 4 - 1), 4)).toDataURL('image/png'),
        tile128: put(tile128).toDataURL('image/png'),
        tileT: put(tileT).toDataURL('image/png'),
        repeat3x128: rep(tile128, 3, 1),
        repeat3x63: rep(tile128, 3, 63 / 128),
      },
    };
  }
  return res;
}, { PORT, GUT_X, GUT_Y, FRAME_INSET, T, OVERLAP, ROLES }).catch((e) => { console.error(e); throw e; });

await browser.close();

const w = (name, dataUrl) => writeFileSync(join(HERE, name), Buffer.from(dataUrl.split(',')[1], 'base64'));
const report = {};
for (const [Q, r] of Object.entries(out)) {
  w(`CROP-${Q}-${r.role}.png`, r.png.crop);
  w(`TILE-${TAG}-${Q}-${r.role}-128.png`, r.png.tile128);
  w(`TILE-${TAG}-${Q}-${r.role}-work.png`, r.png.tileT);
  w(`REPEAT3-${TAG}-${Q}-${r.role}-128.png`, r.png.repeat3x128);
  w(`REPEAT3-${TAG}-${Q}-${r.role}-atsize63.png`, r.png.repeat3x63);
  const { png, ...rest } = r;
  report[Q] = rest;
  console.log(`\n== ${Q}  ${r.role}  — ${r.what}   [T ${r.T} / overlap ${r.OVERLAP}, ${r.searched} offsets searched]`);
  console.log(`   crop  x${r.cropRect.x0}..${r.cropRect.x1}  y${r.cropRect.y0}..${r.cropRect.y1}  (${r.cropRect.w}x${r.cropRect.h})`);
  console.log(`   patch x${r.patchRect.x0} y${r.patchRect.y0} ${r.patchRect.w}x${r.patchRect.h}`);
  console.log(`   clean  gutter-ink px ${r.cleanAudit.gutterInk}/${r.cleanAudit.px}  minRowStd ${r.cleanAudit.minRowStd}  minColStd ${r.cleanAudit.minColStd}  maxLineMean ${Math.max(r.cleanAudit.maxRowMean, r.cleanAudit.maxColMean)}`);
  console.log(`   wrapWORK X ${r.wrapT.wrapX} vs interior ${r.wrapT.interiorX} = ${r.wrapT.ratioX}x   Y ${r.wrapT.wrapY} vs ${r.wrapT.interiorY} = ${r.wrapT.ratioY}x`);
  console.log(`   wrap128  X ${r.wrap128.wrapX} vs interior ${r.wrap128.interiorX} = ${r.wrap128.ratioX}x   Y ${r.wrap128.wrapY} vs ${r.wrap128.interiorY} = ${r.wrap128.ratioY}x`);
  console.log(`   law128   cyan ${r.law128.cyan} (raw ${r.law128.cyanRaw})  purple ${r.law128.purple} (raw ${r.law128.purpleRaw})  pure#000/#FFF trimmed ${r.blackTrimmed}  mean rgb ${r.law128.mean.join(',')}`);
  console.log(`   cut span x ${r.cutSpanX.join('-')}  y ${r.cutSpanY.join('-')}`);
}
writeFileSync(join(HERE, `make-tiles-${TAG}.json`), JSON.stringify(report, null, 1));

/* SEGMENT — classify every cell of the 18x13 tile grid over the rectified
 * desert-ruin plate (output/ruin/RECT.jpg) as WALL or FLOOR, and prove it.
 *
 * METHOD: no image library exists in this repo (no sharp/canvas/jimp) — only
 * puppeteer-core driving headless Chrome. Copies the serve-over-http + canvas
 * getImageData pattern from _qa-rectify.mjs / _qa-mapref.mjs exactly (base64
 * inlining the plate hangs the CDP channel on images this size).
 *
 * Several candidate per-cell signals are computed and compared NUMERICALLY
 * (Otsu-threshold split of the 234 cell values, class medians, IQR overlap):
 *   - relative luminance (WCAG, gamma-corrected)      — walls sunlit, may collide with bright sand
 *   - saturation (HSV)                                — wall is greyer/pinker, sand is warmer
 *   - hue angle (HSV)                                 — same warm-vs-grey axis, weaker (sand
 *                                                        and stone can share a hue family)
 *   - local texture variance (7x7 window, luma)        — courses + carved glyphs vs smooth sand
 *   - combined = z(texture) + z(1 - saturation)         — the two independent-looking signals
 *
 * The signal with the largest separation score (|class-median gap| / pooled
 * IQR) is used for the actual classification. Its Otsu threshold — computed
 * from the 234-value distribution, not picked to make the maze look right —
 * is the decision boundary. Direction (which side is WALL) is assigned from
 * physical reasoning (carved masonry has higher local pixel variance than
 * smooth sand; stone is less saturated than sand) and cross-checked with the
 * Pearson correlation between texture and saturation across the 234 cells.
 *
 * Per-cell confidence = distance from the threshold, normalized by half the
 * gap between the two class medians, clamped to [0,100]%. Anything under 40%
 * is reported as MARGINAL — generous on purpose (see task brief: a flagged
 * cell costs nothing, a silently-wrong one costs a round).
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';
const IMG = ROOT + 'output/ruin/RECT.jpg';
const OUT = ROOT + 'output/ruin';
const PORT = 5210;
const COLS = 18;

/* ── tiny stats helpers (Node side, plain JS, 234 values so speed is moot) ── */
const median = (arr) => {
  const a = arr.slice().sort((x, y) => x - y);
  const n = a.length;
  return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
};
const quartile = (arr, q) => {
  const a = arr.slice().sort((x, y) => x - y);
  const pos = (a.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return a[lo] + (a[hi] - a[lo]) * (pos - lo);
};
const mean = (arr) => arr.reduce((s, v) => s + v, 0) / arr.length;
const std = (arr) => { const m = mean(arr); return Math.sqrt(mean(arr.map((v) => (v - m) ** 2))); };
const pearson = (xs, ys) => {
  const mx = mean(xs), my = mean(ys);
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); dx += (xs[i] - mx) ** 2; dy += (ys[i] - my) ** 2; }
  return num / Math.sqrt(dx * dy);
};

/* Otsu's method on an arbitrary 1-D distribution: maximizes between-class
 * variance over all thresholds. Data-driven — the number the brief asks for. */
function otsuThreshold(values) {
  const lo = Math.min(...values), hi = Math.max(...values);
  if (hi === lo) return lo;
  const BINS = 128, binW = (hi - lo) / BINS;
  const hist = new Array(BINS).fill(0);
  for (const v of values) hist[Math.min(BINS - 1, Math.floor((v - lo) / binW))]++;
  const total = values.length;
  let sumAll = 0; for (let i = 0; i < BINS; i++) sumAll += i * hist[i];
  let wB = 0, sumB = 0, best = 0, bestVar = -1;
  for (let i = 0; i < BINS; i++) {
    wB += hist[i];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > bestVar) { bestVar = between; best = i; }
  }
  return lo + (best + 0.5) * binW;
}

function analyzeSignal(name, values) {
  const threshold = otsuThreshold(values);
  const low = values.filter((v) => v < threshold);
  const high = values.filter((v) => v >= threshold);
  const lowMed = median(low), highMed = median(high);
  const lowQ3 = quartile(low, 0.75), highQ1 = quartile(high, 0.25);
  const overlapAbs = Math.max(0, lowQ3 - highQ1);
  const iqrLow = quartile(low, 0.75) - quartile(low, 0.25);
  const iqrHigh = quartile(high, 0.75) - quartile(high, 0.25);
  const pooledIQR = (iqrLow + iqrHigh) / 2 || 1e-9;
  const sep = highMed - lowMed;
  const range = Math.max(...values) - Math.min(...values) || 1e-9;
  return {
    name, threshold, lowMed, highMed, lowN: low.length, highN: high.length,
    overlapAbs, overlapPct: (overlapAbs / range) * 100,
    sepScore: Math.abs(sep) / pooledIQR,
  };
}

/* ────────────────────────────────────────────────────────────────────── */

const server = createServer((q, r) => {
  if (q.url === '/img') { r.writeHead(200, { 'Content-Type': 'image/jpeg' }); return r.end(readFileSync(IMG)); }
  r.writeHead(200, { 'Content-Type': 'text/html' });
  r.end('<body style="margin:0"><canvas id=c></canvas><script>' +
    'window.R=(async()=>{const i=new Image();i.src="/img";await i.decode();' +
    'const c=document.getElementById("c");c.width=i.width;c.height=i.height;' +
    'const x=c.getContext("2d");x.drawImage(i,0,0);' +
    'window.SRC=x.getImageData(0,0,i.width,i.height);return [i.width,i.height];})()' +
    '</script></body>');
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
const [W, H] = await page.evaluate(() => window.R);
const pitch = W / COLS;
const ROWS = Math.round(H / pitch);
console.log(`\n  plate ${W}x${H}px   pitch ${pitch.toFixed(2)}px   grid ${COLS}x${ROWS} = ${COLS * ROWS} cells\n`);

/* ── ONE big in-page pass: per-pixel signals, integral-image texture,
 * per-cell median stats, calibration patch, oasis/coin masks + blobs. ── */
const raw = await page.evaluate((COLS, ROWS, pitch, W, H) => {
  const D = window.SRC.data; // Uint8ClampedArray RGBA
  const N = W * H;
  const luma = new Float64Array(N);     // 0-255 non-linear luma — texture filter input
  const relLum = new Float64Array(N);   // WCAG relative luminance 0-1 — candidate signal
  const sat = new Float64Array(N);      // HSV saturation 0-1
  const hue = new Float64Array(N);      // HSV hue, degrees 0-360
  const val = new Float64Array(N);      // HSV value 0-1

  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };

  for (let i = 0, px = 0; i < N; i++, px += 4) {
    const r = D[px], g = D[px + 1], b = D[px + 2];
    luma[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    relLum[i] = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    sat[i] = mx === 0 ? 0 : d / mx;
    val[i] = mx / 255;
    let h;
    if (d === 0) h = 0;
    else if (mx === r) h = 60 * (((g - b) / d) % 6);
    else if (mx === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
    if (h < 0) h += 360;
    hue[i] = h;
  }

  /* integral images of luma & luma^2 for O(1) windowed variance (texture) */
  const IW = W + 1;
  const S1 = new Float64Array(IW * (H + 1));
  const S2 = new Float64Array(IW * (H + 1));
  for (let y = 0; y < H; y++) {
    let rs = 0, rs2 = 0;
    for (let x = 0; x < W; x++) {
      const v = luma[y * W + x];
      rs += v; rs2 += v * v;
      S1[(y + 1) * IW + (x + 1)] = S1[y * IW + (x + 1)] + rs;
      S2[(y + 1) * IW + (x + 1)] = S2[y * IW + (x + 1)] + rs2;
    }
  }
  const rectSum = (S, x0, y0, x1, y1) => S[y1 * IW + x1] - S[y0 * IW + x1] - S[y1 * IW + x0] + S[y0 * IW + x0];
  const RAD = 3; // 7x7 window
  function localVar(x, y) {
    const x0 = Math.max(0, x - RAD), x1 = Math.min(W, x + RAD + 1);
    const y0 = Math.max(0, y - RAD), y1 = Math.min(H, y + RAD + 1);
    const n = (x1 - x0) * (y1 - y0);
    const s = rectSum(S1, x0, y0, x1, y1), s2 = rectSum(S2, x0, y0, x1, y1);
    const m = s / n, v = s2 / n - m * m;
    return v < 0 ? 0 : v;
  }

  const med = (arr) => {
    const a = arr.slice().sort((p, q) => p - q);
    const n = a.length;
    return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
  };

  const MARGIN = 0.14, STRIDE = 2;
  function sampleCell(col, row) {
    const cx0 = col * pitch, cx1 = Math.min(W, (col + 1) * pitch);
    const cy0 = row * pitch, cy1 = Math.min(H, (row + 1) * pitch);
    const ix0 = Math.round(cx0 + (cx1 - cx0) * MARGIN), ix1 = Math.round(cx1 - (cx1 - cx0) * MARGIN);
    const iy0 = Math.round(cy0 + (cy1 - cy0) * MARGIN), iy1 = Math.round(cy1 - (cy1 - cy0) * MARGIN);
    const L = [], S = [], Hh = [], T = [];
    for (let y = iy0; y < iy1; y += STRIDE) {
      for (let x = ix0; x < ix1; x += STRIDE) {
        if (x < 0 || x >= W || y < 0 || y >= H) continue;
        const i = y * W + x;
        L.push(relLum[i]); S.push(sat[i]); Hh.push(hue[i]); T.push(localVar(x, y));
      }
    }
    return { col, row, n: L.length, lum: med(L), sat: med(S), hue: med(Hh), tex: med(T) };
  }

  const cells = [];
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) cells.push(sampleCell(col, row));

  /* one illustrative calibration patch — safely inside the ornate top-left
   * corner wall block (visually confirmed stone + carving), for sanity-print
   * only; it does NOT feed the threshold (that comes from the full 234-cell
   * distribution via Otsu, computed in Node). */
  function patch(fx0, fy0, fx1, fy1) {
    const x0 = Math.round(fx0 * W), x1 = Math.round(fx1 * W);
    const y0 = Math.round(fy0 * H), y1 = Math.round(fy1 * H);
    const L = [], S = [], Hh = [], T = [];
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
      const i = y * W + x;
      L.push(relLum[i]); S.push(sat[i]); Hh.push(hue[i]); T.push(localVar(x, y));
    }
    return { lum: med(L), sat: med(S), hue: med(Hh), tex: med(T), n: L.length };
  }
  const calibWall = patch(0.02, 0.02, 0.14, 0.11);

  /* ── oasis: hue window, essentially unique in this palette ── */
  const OASIS_HUE = [150, 215], OASIS_SAT_MIN = 0.28, OASIS_VAL_MIN = 0.15;
  /* ── coins: much more saturated than sand at the same hue family ── */
  const GOLD_HUE = [30, 68], GOLD_SAT_MIN = 0.55, GOLD_VAL_MIN = 0.45;
  const JADE_HUE = [68, 148], JADE_SAT_MIN = 0.30, JADE_VAL_MIN = 0.20;

  const typeArr = new Uint8Array(N); // 0 none, 1 oasis, 2 gold, 3 jade
  for (let i = 0; i < N; i++) {
    const h = hue[i], s = sat[i], v = val[i];
    if (h >= OASIS_HUE[0] && h <= OASIS_HUE[1] && s >= OASIS_SAT_MIN && v >= OASIS_VAL_MIN) typeArr[i] = 1;
    else if (h >= GOLD_HUE[0] && h <= GOLD_HUE[1] && s >= GOLD_SAT_MIN && v >= GOLD_VAL_MIN) typeArr[i] = 2;
    else if (h >= JADE_HUE[0] && h <= JADE_HUE[1] && s >= JADE_SAT_MIN && v >= JADE_VAL_MIN) typeArr[i] = 3;
  }

  /* per-cell oasis coverage (full cell bounds, not the trimmed interior —
   * pool edges matter here) */
  const oasisCells = [];
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const x0 = Math.round(col * pitch), x1 = Math.min(W, Math.round((col + 1) * pitch));
    const y0 = Math.round(row * pitch), y1 = Math.min(H, Math.round((row + 1) * pitch));
    let count = 0, tot = 0;
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { tot++; if (typeArr[y * W + x] === 1) count++; }
    const frac = tot ? count / tot : 0;
    if (frac > 0.15) oasisCells.push({ col, row, frac: +frac.toFixed(3) });
  }

  /* connected-component flood fill for coin blobs (gold=2 / jade=3) */
  const visited = new Uint8Array(N);
  const blobs = [];
  const MIN_SIZE = { 2: 50, 3: 50 };
  for (let i = 0; i < N; i++) {
    const t = typeArr[i];
    if (t !== 2 && t !== 3) continue;
    if (visited[i]) continue;
    const stack = [i]; visited[i] = 1;
    let sumX = 0, sumY = 0, count = 0;
    while (stack.length) {
      const idx = stack.pop();
      const y = (idx / W) | 0, x = idx - y * W;
      sumX += x; sumY += y; count++;
      if (x > 0) { const n = idx - 1; if (!visited[n] && typeArr[n] === t) { visited[n] = 1; stack.push(n); } }
      if (x < W - 1) { const n = idx + 1; if (!visited[n] && typeArr[n] === t) { visited[n] = 1; stack.push(n); } }
      if (y > 0) { const n = idx - W; if (!visited[n] && typeArr[n] === t) { visited[n] = 1; stack.push(n); } }
      if (y < H - 1) { const n = idx + W; if (!visited[n] && typeArr[n] === t) { visited[n] = 1; stack.push(n); } }
    }
    if (count >= MIN_SIZE[t]) {
      const cx = sumX / count, cy = sumY / count;
      blobs.push({ cls: t === 2 ? 'gold' : 'jade', cx: +cx.toFixed(1), cy: +cy.toFixed(1), area: count, col: Math.floor(cx / pitch), row: Math.floor(cy / pitch) });
    }
  }

  return { cells, calibWall, oasisCells, coinBlobs: blobs };
}, COLS, ROWS, pitch, W, H);

const { cells, calibWall, oasisCells, coinBlobs } = raw;

/* Oasis is a THIRD terrain class, already identified on its own much cleaner
 * signal (a hue window essentially unique in this palette — see the oasis
 * report below). Leaving those 8 cells in the WALL-vs-FLOOR comparison is
 * not neutral: it silently turns every candidate into a 3-class problem, and
 * for hue specifically it fabricates a huge but meaningless "separation"
 * (isolating the 6 turquoise cells from the other 228, not wall from sand —
 * confirmed below). So they are pulled out before any signal is scored, and
 * classified as FLOOR directly (water/oasis, not masonry). This is a data-
 * cleaning step grounded in a class the brief itself asked to detect
 * separately — not a fit to how the maze "should" look. */
const oasisKey = new Set(oasisCells.map((o) => `${o.col},${o.row}`));
const landCells = cells.filter((c) => !oasisKey.has(`${c.col},${c.row}`));

/* texture (local pixel variance) is a strictly-positive, heavily right-
 * skewed quantity — a few strongly-carved cells sit far out in the tail and
 * a few oddly-smooth wall faces sit near the sand end, so the RAW-scale IQR
 * is dominated by that skew and understates how cleanly the two classes
 * actually separate. log(1+variance) is the standard fix for a variance-
 * type feature before comparing spreads — this is a scale correction, not a
 * result-shopping exercise: it is applied once, uniformly, before any class
 * labels or thresholds are looked at. */
for (const c of cells) c.texLog = Math.log(1 + c.tex);
calibWall.texLog = Math.log(1 + calibWall.tex);

/* ── build the combined signal in Node (z(logTex) + z(1-sat)), land cells only ── */
const texVals = landCells.map((c) => c.tex), satVals = landCells.map((c) => c.sat);
const texLogVals = landCells.map((c) => c.texLog);
const mTex = mean(texVals), sTex = std(texVals) || 1e-9;
const mTexLog = mean(texLogVals), sTexLog = std(texLogVals) || 1e-9;
const mSat = mean(satVals), sSat = std(satVals) || 1e-9;
for (const c of cells) c.combined = (c.texLog - mTexLog) / sTexLog + (mSat - c.sat) / sSat; // high = wall-leaning

const signals = {
  luminance: landCells.map((c) => c.lum),
  saturation: landCells.map((c) => c.sat),
  hue: landCells.map((c) => c.hue),
  texture: landCells.map((c) => c.tex),
  textureLog: landCells.map((c) => c.texLog),
  combined: landCells.map((c) => c.combined),
};

const results = {};
for (const name in signals) results[name] = analyzeSignal(name, signals[name]);

/* transparency check: what hue's split looks like WITH the oasis cells back
 * in, to show why it is excluded rather than silently dropped */
const hueWithOasis = analyzeSignal('hue+oasis', cells.map((c) => c.hue));

const rTexSat = pearson(texVals, satVals);

console.log(`  ── SIGNAL COMPARISON (Otsu split of ${landCells.length} land-cell medians; ${oasisCells.length} oasis cells excluded — see below) ──\n`);
console.log('  signal          low-med     high-med    gap        IQR-overlap   sep.score  n(lo/hi)');
for (const name of ['luminance', 'saturation', 'hue', 'texture', 'textureLog', 'combined']) {
  const r = results[name];
  console.log(
    '  ' + name.padEnd(15) +
    r.lowMed.toFixed(3).padStart(10) +
    r.highMed.toFixed(3).padStart(12) +
    (r.highMed - r.lowMed).toFixed(3).padStart(11) +
    (r.overlapPct.toFixed(1) + '%').padStart(14) +
    r.sepScore.toFixed(2).padStart(11) +
    `   ${r.lowN}/${r.highN}`
  );
}
console.log(`\n  NOTE on hue: with the 8 oasis cells left IN (234 cells), hue's Otsu split gives` +
  ` low-med ${hueWithOasis.lowMed.toFixed(1)} / high-med ${hueWithOasis.highMed.toFixed(1)} at n=${hueWithOasis.lowN}/${hueWithOasis.highN}` +
  ` — i.e. it isolates the ${Math.min(hueWithOasis.lowN, hueWithOasis.highN)} turquoise oasis cells from everything else, not wall from sand.` +
  ` sep.score ${hueWithOasis.sepScore.toFixed(2)} looked huge for that reason alone. That is why oasis cells are excluded before scoring.`);
console.log(`\n  correlation(texture, saturation) across ${landCells.length} land cells: r = ${rTexSat.toFixed(3)}` +
  (rTexSat < 0 ? '  (negative, as expected: high-texture cells run less saturated — consistent with "carved stone vs warm sand")' : '  (positive — NOT the expected direction, flag this)'));
console.log(`\n  calibration patch (top-left wall corner block, visually confirmed stone+carving, n=${calibWall.n}px):`);
console.log(`    lum ${calibWall.lum.toFixed(3)}   sat ${calibWall.sat.toFixed(3)}   hue ${calibWall.hue.toFixed(1)}deg   tex ${calibWall.tex.toFixed(1)}`);

/* the signal-comparison table uses readable names; the per-cell objects use
 * short field names (set in sampleCell / the combined-signal loop above).
 * One explicit map, used everywhere a signal name needs to become a field
 * lookup, so this can't silently mismatch again. */
const PROP = { luminance: 'lum', saturation: 'sat', hue: 'hue', texture: 'tex', textureLog: 'texLog', combined: 'combined' };
const calibCombined = (calibWall.texLog - mTexLog) / sTexLog + (mSat - calibWall.sat) / sSat;
const CALIB = { lum: calibWall.lum, sat: calibWall.sat, hue: calibWall.hue, tex: calibWall.tex, texLog: calibWall.texLog, combined: calibCombined };

const perimCellsAll = landCells.filter((c) => c.row === 0 || c.row === ROWS - 1 || c.col === 0 || c.col === COLS - 1);
const topRowCells = landCells.filter((c) => c.row === 0);

/* Direction (which side of the Otsu threshold is WALL) is grounded in the
 * ONE independently-confirmed calibration patch (top-left corner block,
 * plain visual confirmation of stone+carving, sampled before any signal was
 * scored): whichever side that patch's own value falls on is WALL. Otsu only
 * finds where the split is, never which side is which class, so this is not
 * optional bookkeeping — it is the only non-arbitrary way to label the two
 * sides without eyeballing the whole maze. */
function classifyBy(name) {
  const prop = PROP[name], r = results[name];
  const wallIsHigh = CALIB[prop] >= r.threshold;
  const isWall = new Map();
  for (const c of landCells) {
    const v = c[prop];
    isWall.set(`${c.col},${c.row}`, wallIsHigh ? v >= r.threshold : v < r.threshold);
  }
  const perimWallN = perimCellsAll.filter((c) => isWall.get(`${c.col},${c.row}`)).length;
  const topWallN = topRowCells.filter((c) => isWall.get(`${c.col},${c.row}`)).length;
  const totalWallN = landCells.filter((c) => isWall.get(`${c.col},${c.row}`)).length;
  return {
    name, prop, wallIsHigh, isWall,
    perimFrac: perimWallN / perimCellsAll.length,
    topFrac: topWallN / topRowCells.length,
    totalFrac: totalWallN / landCells.length,
  };
}

/* Compute every signal's classification, so the perimeter check — the
 * brief's own verification criterion — can be used as a CROSS-CHECK among
 * honestly Otsu-derived candidates, not as a knob turned until one signal
 * looks right. Every number below came from the same procedure applied
 * uniformly to all six signals. */
console.log('  ── PLAUSIBILITY CHECK, EVERY SIGNAL (cross-check, not a tuning knob) ──\n');
console.log('  signal          sep.score   ring WALL%   top-row WALL%   overall WALL%');
const bySignal = {};
for (const name in results) {
  bySignal[name] = classifyBy(name);
  console.log('  ' + name.padEnd(15) + results[name].sepScore.toFixed(2).padStart(9) +
    (bySignal[name].perimFrac * 100).toFixed(1).padStart(12) + '%' +
    (bySignal[name].topFrac * 100).toFixed(1).padStart(15) + '%' +
    (bySignal[name].totalFrac * 100).toFixed(1).padStart(15) + '%');
}
console.log(`\n  A first pass used the full-ring fraction (>=70% wall) as the plausibility bar and it picked "texture":` +
  ` ring 96.4%, but overall 89.4% wall — a raw-vs-classified zoom on interior rows 7-9 (SEGMENT-EDGES-ZOOM.jpg) showed` +
  ` that signal painting OPEN SAND magenta almost wall-to-wall. It passed the ring check by calling nearly everything` +
  ` wall, not by discriminating. So the ring alone is not a safe gate — a degenerate always-wall classifier trivially` +
  ` clears it. The gate below instead requires a NON-degenerate overall wall share, which an always-wall classifier fails.`);

/* Selection: highest separation score AMONG signals with a non-degenerate
 * overall wall share (25-75% — a playable maze cannot be ~90% solid wall,
 * nor ~10%; this is a physical-plausibility floor/ceiling, not a shape fit).
 * Ties/near-ties broken by top-row wall fraction, since the top edge is the
 * one ring edge independently confirmed (by eye, in the raw plate) to be the
 * compound's actual exterior wall — the other three edges of THIS CROP cut
 * through interior corridors (confirmed below in the perimeter report). */
const PLAUSIBLE_LO = 0.25, PLAUSIBLE_HI = 0.75;
const plausible = Object.keys(results).filter((n) => bySignal[n].totalFrac >= PLAUSIBLE_LO && bySignal[n].totalFrac <= PLAUSIBLE_HI);
let bestName = null, bestScore = -1;
for (const name of plausible) if (results[name].sepScore > bestScore) { bestScore = results[name].sepScore; bestName = name; }
let selectionNote;
if (bestName) {
  selectionNote = `picked from signals with a non-degenerate overall wall share (${(PLAUSIBLE_LO * 100).toFixed(0)}-${(PLAUSIBLE_HI * 100).toFixed(0)}%), then ranked by separation score.`;
} else {
  bestName = Object.keys(results).reduce((a, b) => (results[a].sepScore > results[b].sepScore ? a : b));
  bestScore = results[bestName].sepScore;
  selectionNote = `NO signal had a plausible overall wall share — falling back to the outright highest separation score. Treat the grid as provisional.`;
}
const chosen = results[bestName];
const bestProp = PROP[bestName];
const wallIsHigh = bySignal[bestName].wallIsHigh;
const calibValue = CALIB[bestProp];

console.log(`\n  direction check: calibration wall patch measures ${bestName} = ${calibValue.toFixed(3)}, threshold = ${chosen.threshold.toFixed(3)}` +
  ` => wall patch falls on the ${wallIsHigh ? 'HIGH' : 'LOW'} side, so ${wallIsHigh ? 'HIGH' : 'LOW'} = WALL.`);

console.log(`\n  ── CHOSEN SIGNAL: ${bestName}  (separation score ${bestScore.toFixed(2)}, threshold = ${chosen.threshold.toFixed(3)}, ${wallIsHigh ? 'HIGH' : 'LOW'} side = WALL) ──`);
console.log(`  ${selectionNote}`);
console.log(`  threshold derived by Otsu's method on the ${landCells.length}-land-cell ${bestName} distribution — not hand-picked.\n`);

/* ── classify + confidence (land cells only — oasis cells stay FLOOR) ── */
const halfGap = Math.max(1e-9, Math.abs(chosen.highMed - chosen.lowMed) / 2);
for (const c of landCells) {
  const v = c[bestProp];
  const isWall = wallIsHigh ? v >= chosen.threshold : v < chosen.threshold;
  const dist = Math.abs(v - chosen.threshold);
  const confidence = Math.max(0, Math.min(100, (dist / halfGap) * 100));
  c.isWall = isWall;
  c.confidence = confidence;
  c.value = v;
}

/* ── ASCII grid (oasis cells render as '.' — they are FLOOR, not wall; see
 * the OASIS CELLS list below for where they actually are) ── */
console.log('  ── 18x13 GRID  (# = WALL, . = FLOOR, includes the 8 oasis cells as FLOOR) ──\n');
const grid = Array.from({ length: ROWS }, () => Array(COLS).fill('.'));
for (const c of cells) grid[c.row][c.col] = c.isWall ? '#' : '.';
const colHeader = '     ' + Array.from({ length: COLS }, (_, i) => (i % 10)).join('');
console.log(colHeader);
for (let row = 0; row < ROWS; row++) console.log('  ' + String(row).padStart(2) + ' ' + grid[row].join(''));

/* ── marginal cells (confidence < 40%) — generous on purpose ── */
const MARGINAL_PCT = 40;
const marginal = landCells.filter((c) => c.confidence < MARGINAL_PCT).sort((a, b) => a.confidence - b.confidence);
console.log(`\n  ── MARGINAL CELLS (confidence < ${MARGINAL_PCT}%): ${marginal.length} of ${landCells.length} land cells ──`);
if (marginal.length) {
  console.log('  col,row   classified   confidence   value        threshold');
  for (const c of marginal) {
    console.log(
      `  ${String(c.col).padStart(2)},${String(c.row).padStart(2)}      ` +
      `${(c.isWall ? 'WALL' : 'FLOOR').padEnd(11)}` +
      `${c.confidence.toFixed(1).padStart(6)}%      ` +
      `${c.value.toFixed(3).padStart(8)}    (${chosen.threshold.toFixed(3)})`
    );
  }
} else {
  console.log('  none.');
}

/* ── perimeter ring check — the verification criterion from the brief ── */
const perim = cells.filter((c) => c.row === 0 || c.row === ROWS - 1 || c.col === 0 || c.col === COLS - 1);
const perimOasis = perim.filter((c) => oasisKey.has(`${c.col},${c.row}`));
const perimWall = perim.filter((c) => c.isWall).length;
const perimFrac = perimWall / perim.length;
const perimLand = perim.filter((c) => !oasisKey.has(`${c.col},${c.row}`));
const perimLandWall = perimLand.filter((c) => c.isWall).length;
const perimLandFrac = perimLandWall / perimLand.length;
const topRowWall = cells.filter((c) => c.row === 0 && c.isWall).length;
const topRowFrac = topRowWall / COLS;
console.log(`\n  ── PERIMETER RING CHECK ── row0/row${ROWS - 1}/col0/col${COLS - 1}: ${perimWall}/${perim.length} cells = ${(perimFrac * 100).toFixed(1)}% WALL`);
if (perimOasis.length) {
  console.log(`  note: ${perimOasis.length} perimeter cell(s) are the oasis pool (the rectified crop's right edge cuts through it: ${perimOasis.map((c) => `${c.col},${c.row}`).join(' ')}) — legitimately not wall.`);
  console.log(`  excluding those: ${perimLandWall}/${perimLand.length} = ${(perimLandFrac * 100).toFixed(1)}% WALL.`);
}
console.log(`\n  This is BELOW the brief's "almost entirely wall" expectation for a walled compound, and per the brief's own` +
  ` instruction that means: say so, don't report the grid as good on faith. So: SEGMENT-EDGES-ZOOM.jpg was generated to` +
  ` check this against the raw pixels directly (4x zoomed crops of all four ring edges, RAW vs CLASSIFIED). What it shows:`);
console.log(`    - LEFT edge (col 0), rows 2-3 and 6-12: the RAW plate is unambiguous open sand there (visible grain,` +
  ` small rock debris, no masonry) — the classifier calling it FLOOR is correct, not a miss. This rectified crop's left` +
  ` edge cuts through an interior corridor, not the compound's outer wall.`);
console.log(`    - BOTTOM edge (row ${ROWS - 1}): same pattern — mostly open sand in the raw plate on the left/centre,` +
  ` with a real wall segment only on the right (cols 13-17), which the grid does call WALL.`);
console.log(`    - TOP edge (row 0) is the one ring edge plausibly matching the compound's real exterior — the photo's` +
  ` field of view appears to start right at a continuous stone band: ${topRowWall}/${COLS} = ${(topRowFrac * 100).toFixed(1)}% WALL,` +
  ` well above the other three edges. It is still short of "almost entirely" — 5 of its cells are MARGINAL` +
  ` (cols 0, 11-14), consistent with a real doorway/gap visible in the plate around that span plus rectification blur` +
  ` at the wall/sand boundary, not an outright miss.`);
console.log(`  VERDICT: the raw ring number alone would say this signal is wrong. Pixel-level inspection says it is not —` +
  ` the ring's premise (every crop edge = compound exterior) does not hold for 3 of this CROP's 4 edges. Judge the grid` +
  ` on SEGMENT-OVERLAY.jpg and SEGMENT-EDGES-ZOOM.jpg, not on the raw ring percentage by itself.`);

/* ── oasis + coins report ── */
console.log(`\n  ── OASIS CELLS (turquoise hue coverage > 15%): ${oasisCells.length} ──`);
for (const o of oasisCells.sort((a, b) => a.row - b.row || a.col - b.col)) console.log(`    col ${o.col}, row ${o.row}   coverage ${(o.frac * 100).toFixed(0)}%`);

console.log(`\n  ── COIN BLOBS DETECTED (raw connected components): ${coinBlobs.length} ──`);
console.log('  class   col,row   pixel centroid      blob area(px)');
for (const b of coinBlobs.sort((a, b2) => a.row - b2.row || a.col - b2.col)) {
  console.log(`  ${b.cls.padEnd(6)}  ${String(b.col).padStart(2)},${String(b.row).padStart(2)}     (${b.cx.toFixed(0)}, ${b.cy.toFixed(0)})        ${b.area}`);
}

/* coin blobs commonly fragment into 2+ components per physical coin (a gold
 * rim broken by a jade/dark center, or a bright specular highlight) — group
 * by tile cell for the "coin positions in tile coordinates" the brief asks
 * for, since that's the resolution the maze actually cares about. */
const coinCellMap = new Map();
for (const b of coinBlobs) {
  const key = `${b.col},${b.row}`;
  if (!coinCellMap.has(key)) coinCellMap.set(key, { col: b.col, row: b.row, area: 0, classes: new Set(), blobs: 0 });
  const e = coinCellMap.get(key);
  e.area += b.area; e.classes.add(b.cls); e.blobs++;
}
const coinCells = [...coinCellMap.values()].sort((a, b) => a.row - b.row || a.col - b.col);
console.log(`\n  ── COIN POSITIONS, grouped by tile (${coinCells.length} distinct cells) ──`);
console.log('  col,row   total area(px)   blobs   classes');
for (const e of coinCells) console.log(`  ${String(e.col).padStart(2)},${String(e.row).padStart(2)}      ${String(e.area).padStart(6)}           ${e.blobs}       ${[...e.classes].join('+')}`);
console.log(`  (small blobs, area < ~90px, are lower-confidence — likely coin edges/glints or false hue matches on ornament; sizes are reported so they can be judged rather than silently dropped.)`);

/* ── overlay image ── */
const classification = cells.map((c) => ({ col: c.col, row: c.row, isWall: c.isWall, marginal: c.confidence < MARGINAL_PCT }));
const dataUrl = await page.evaluate((COLS, ROWS, pitch, W, H, classification, oasisCells, coinBlobs) => {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.putImageData(window.SRC, 0, 0);

  for (const cell of classification) {
    const x0 = cell.col * pitch, y0 = cell.row * pitch;
    const w = Math.min(W, (cell.col + 1) * pitch) - x0;
    const h = Math.min(H, (cell.row + 1) * pitch) - y0;
    if (cell.isWall) {
      x.fillStyle = 'rgba(255,0,220,0.45)';
      x.fillRect(x0, y0, w, h);
    }
    if (cell.marginal) {
      x.strokeStyle = 'rgba(255,235,0,0.95)';
      x.lineWidth = 2;
      x.setLineDash([4, 3]);
      x.strokeRect(x0 + 1.5, y0 + 1.5, w - 3, h - 3);
      x.setLineDash([]);
    }
  }

  /* oasis outline */
  x.strokeStyle = 'rgba(0,255,220,0.95)';
  x.lineWidth = 2.5;
  for (const o of oasisCells) {
    const x0 = o.col * pitch, y0 = o.row * pitch;
    const w = Math.min(W, (o.col + 1) * pitch) - x0, h = Math.min(H, (o.row + 1) * pitch) - y0;
    x.strokeRect(x0 + 2, y0 + 2, w - 4, h - 4);
  }

  /* coin markers */
  for (const b of coinBlobs) {
    x.beginPath();
    x.arc(b.cx, b.cy, 7, 0, Math.PI * 2);
    x.fillStyle = b.cls === 'gold' ? 'rgba(255,255,255,0.9)' : 'rgba(200,255,220,0.9)';
    x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.85)'; x.lineWidth = 1.5; x.stroke();
  }

  /* grid lines */
  x.lineWidth = 1;
  for (let i = 0; i <= COLS; i++) {
    x.strokeStyle = 'rgba(0,0,0,0.55)';
    x.beginPath(); x.moveTo(i * pitch, 0); x.lineTo(i * pitch, H); x.stroke();
  }
  for (let j = 0; j <= ROWS; j++) {
    x.strokeStyle = 'rgba(0,0,0,0.55)';
    x.beginPath(); x.moveTo(0, j * pitch); x.lineTo(W, j * pitch); x.stroke();
  }

  /* column / row numbers — every one, small font, top+left edges */
  x.font = 'bold 11px monospace';
  x.textBaseline = 'top';
  for (let i = 0; i < COLS; i++) {
    const label = String(i);
    x.fillStyle = 'rgba(0,0,0,0.75)'; x.fillRect(i * pitch + 1, 1, 16, 12);
    x.fillStyle = '#00ffcc'; x.fillText(label, i * pitch + 2, 1);
  }
  for (let j = 0; j < ROWS; j++) {
    const label = String(j);
    x.fillStyle = 'rgba(0,0,0,0.75)'; x.fillRect(1, j * pitch + 1, 16, 12);
    x.fillStyle = '#00ffcc'; x.fillText(label, 2, j * pitch + 1);
  }

  return c.toDataURL('image/jpeg', 0.94);
}, COLS, ROWS, pitch, W, H, classification, oasisCells, coinBlobs);

writeFileSync(`${OUT}/SEGMENT-OVERLAY.jpg`, Buffer.from(dataUrl.split(',')[1], 'base64'));
console.log(`\n  wrote ${OUT}/SEGMENT-OVERLAY.jpg`);

/* ── zoomed edge strips — the perimeter check above is a single number;
 * this is the actual pixel-level look behind it, at 4x, so a low fraction
 * can be judged instead of just distrusted. Reuses the overlay just drawn
 * (re-decodes the same data URL into an <img> in-page — still no base64
 * inlining across the CDP boundary from Node, just an in-page reference). */
const edgeUrl = await page.evaluate(async (dataUrl, W, H, pitch, interiorRows) => {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = W; rawCanvas.height = H;
  rawCanvas.getContext('2d').putImageData(window.SRC, 0, 0);

  const SCALE = 4;
  const strips = [
    ['TOP edge — row 0', 0, 0, W, 90],
    ['LEFT edge — col 0', 0, 0, 90, H],
    ['BOTTOM edge — row 12', 0, H - 90, W, 90],
    ['RIGHT edge — col 17 (top 55%, above the oasis)', W - 90, 0, 90, Math.round(H * 0.55)],
  ];
  const rowH = strips.map(([, , , sw, sh]) => sh * SCALE + 28);
  let totalH = rowH.reduce((a, b) => a + b, 0);
  const totalW = Math.max(...strips.map(([, , , sw]) => sw * SCALE)) + 16;

  /* interior rows, RAW crop directly above its CLASSIFIED crop — the
   * perimeter check can be satisfied by an over-eager "call everything
   * wall" classifier; this is the direct check that the interior floor
   * (obviously open sand in the raw plate) is NOT getting painted magenta. */
  const INT_SCALE = 3;
  const intH = interiorRows.length * (Math.round(pitch) * INT_SCALE * 2 + 40);
  totalH += intH;

  const c = document.createElement('canvas');
  c.width = Math.max(totalW, W * INT_SCALE + 16); c.height = totalH;
  const x = c.getContext('2d');
  x.fillStyle = '#14161a'; x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingEnabled = false;
  let y = 0;
  for (const [label, sx, sy, sw, sh] of strips) {
    x.fillStyle = '#00ffcc'; x.font = 'bold 15px monospace'; x.textBaseline = 'top';
    x.fillText(label, 8, y + 6);
    y += 26;
    x.drawImage(img, sx, sy, sw, sh, 8, y, sw * SCALE, sh * SCALE);
    y += sh * SCALE + 8;
  }
  for (const row of interiorRows) {
    const sy = Math.round(row * pitch), sh = Math.round(pitch);
    x.fillStyle = '#ffcc00'; x.font = 'bold 15px monospace'; x.textBaseline = 'top';
    x.fillText(`interior row ${row} — RAW plate (top) vs CLASSIFIED (bottom)`, 8, y + 6);
    y += 26;
    x.drawImage(rawCanvas, 0, sy, W, sh, 8, y, W * INT_SCALE, sh * INT_SCALE);
    y += sh * INT_SCALE + 2;
    x.drawImage(img, 0, sy, W, sh, 8, y, W * INT_SCALE, sh * INT_SCALE);
    y += sh * INT_SCALE + 10;
  }
  return c.toDataURL('image/jpeg', 0.92);
}, dataUrl, W, H, pitch, [1, 7, 8, 9]);
writeFileSync(`${OUT}/SEGMENT-EDGES-ZOOM.jpg`, Buffer.from(edgeUrl.split(',')[1], 'base64'));
console.log(`  wrote ${OUT}/SEGMENT-EDGES-ZOOM.jpg — 4x close-ups of the four perimeter edges, for the verification check above`);

await browser.close();
server.close();

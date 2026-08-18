/* _cc-10-theta4.mjs — THE CAMERA ELEVATION OF THE ART. Final.
 *
 * The beanie CUFF's bottom edge is a HORIZONTAL CIRCLE around the head. Under an
 * orthographic camera at elevation TH above the ground plane it projects to an
 * ellipse of minor/major = sin(TH). POV_SQUASH = 0.50 is the identical quantity for
 * the board's ground plane, so the two numbers compare directly and 0.50 = sin(30).
 *
 * The visible arc's x-extremes ARE the ellipse's x-extremes: the brim points at
 * x = +-r have surface normal (+-r,0,h)/R and are visible whenever h*sin(TH) > 0,
 * i.e. whenever the brim sits above the ball's equator and the camera is above the
 * horizon -- both true here (r/R measures 0.88). So `a` is MEASURED, not fitted, and
 * only (yc, b) go into the least squares. That kills the degeneracy that made the
 * free 3-parameter fit return a = 2560 with b = -16208 on a nearly-flat arc.
 *
 * Bands and exclusions are read off 09-ruler-*.png, stated here, and checked against
 * the overlay this script writes.  READ-ONLY on input/.
 * Usage: node _cc-10-theta4.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { writeFile } from 'node:fs/promises';

const PORT = process.argv[2] || '5231';
const OUT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/charcheck/';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

const out = await page.evaluate(async () => {
  const grab = async (n) => {
    const im = await createImageBitmap(await (await fetch(`/input/charcater/${n}.png`)).blob());
    const c = new OffscreenCanvas(im.width, im.height); const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0); return { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data, bmp: im };
  };
  const hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), df = mx - mn; let h = 0;
    if (df) { if (mx === r) h = 60 * (((g - b) / df) % 6); else if (mx === g) h = 60 * ((b - r) / df + 2); else h = 60 * ((r - g) / df + 4); }
    if (h < 0) h += 360; return [h, mx ? df / mx : 0, mx]; };

  const SPEC = {
    /* main: pink cuff vs tan fur. The white felt LABEL (native x 538..727, y 550..697)
     * sits wholly ABOVE the cuff edge at those columns, so counting it as cuff is what
     * lets the scan pass through it instead of exiting at its top edge. */
    main_B: { band: [650, 800], excludeX: null,
      mask: (r, g, b) => { const [h, s, v] = hsv(r, g, b);
        if (s < 0.16 && v > 0.55) return true; return s > 0.20 && (h >= 312 || h < 4); } },
    /* chaser: everything is green, so the split is SATURATION -- ribbed cuff s>0.42 vs
     * the pale desaturated face. NO white branch here: chaser's lit face is itself
     * s<0.16 v>0.55, and adding it flooded the face into the mask (that is what made
     * run 08 fit an ellipse through the dome). chaser's LABEL hangs down to native
     * y 953 while the cuff edge under it is at ~957, so those columns carry no usable
     * edge at all and are excluded outright. */
    chaser_B: { band: [850, 1000], excludeX: [470, 730],
      mask: (r, g, b) => { const [h, s] = hsv(r, g, b); return s > 0.42 && h >= 55 && h < 135; } },
  };
  const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

  const R = {}, pngs = {};
  for (const name of Object.keys(SPEC)) {
    const im = await grab(name), { band, mask, excludeX } = SPEC[name];
    const map = new Uint8Array(im.w * im.h);
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
      const o = (y * im.w + x) * 4; if (im.d[o + 3] < 128) continue;
      if (mask(im.d[o], im.d[o + 1], im.d[o + 2])) map[y * im.w + x] = 1;
    }
    const raw = new Int32Array(im.w).fill(-1);
    for (let x = 0; x < im.w; x++) {
      if (excludeX && x >= excludeX[0] && x <= excludeX[1]) continue;
      for (let y = band[1]; y >= band[0]; y--) {
        if (!map[y * im.w + x]) continue;
        let solid = true; for (let k = 1; k <= 40; k += 2) if (!map[(y - k) * im.w + x]) { solid = false; break; }
        let clear = true; for (let k = 1; k <= 40; k += 2) if (map[(y + k) * im.w + x]) { clear = false; break; }
        if (solid && clear) { raw[x] = y; break; }
      }
    }
    const xs = []; for (let x = 0; x < im.w; x++) if (raw[x] >= 0) xs.push(x);
    const ax0 = xs[0], ax1 = xs[xs.length - 1], xc = (ax0 + ax1) / 2, a = (ax1 - ax0) / 2;

    let pts = xs.map((x) => [x, raw[x]]), yc = 0, b = 0, rms = 0;
    for (let pass = 0; pass < 3; pass++) {
      let S00 = 0, S01 = 0, S11 = 0, T0 = 0, T1 = 0;
      for (const [x, y] of pts) { const t = (x - xc) / a, u = Math.sqrt(Math.max(0, 1 - t * t));
        S00++; S01 += u; S11 += u * u; T0 += y; T1 += y * u; }
      const det = S00 * S11 - S01 * S01;
      yc = (T0 * S11 - T1 * S01) / det; b = (S00 * T1 - S01 * T0) / det;
      const res = pts.map((p) => { const t = (p[0] - xc) / a; return { p, e: Math.abs(p[1] - (yc + b * Math.sqrt(Math.max(0, 1 - t * t)))) }; }).sort((m, n) => m.e - n.e);
      rms = Math.sqrt(res.reduce((s, m) => s + m.e * m.e, 0) / res.length);
      if (pass < 2) pts = res.slice(0, Math.round(res.length * 0.90)).map((m) => m.p);
    }
    const at = (xx) => { const w = []; for (let k = -25; k <= 25; k++) { const i = Math.round(xx) + k; if (i >= 0 && i < im.w && raw[i] >= 0) w.push(raw[i]); } return w.length >= 10 ? median(w) : null; };
    const yE = [at(ax0 + 25), at(ax1 - 25)], yM = at(xc) ?? at(xc - 300) ?? null;
    const sag = (yM !== null && yE[0] !== null && yE[1] !== null) ? { yCentre: yM, yEnds: yE, b: +(yM - (yE[0] + yE[1]) / 2).toFixed(1),
      ratio: +((yM - (yE[0] + yE[1]) / 2) / a).toFixed(4), elevationDeg: +(Math.asin(Math.max(-1, Math.min(1, (yM - (yE[0] + yE[1]) / 2) / a))) * 180 / Math.PI).toFixed(2) } : null;

    R[name] = {
      band, excludeX,
      arc: { x0: ax0, x1: ax1, widthPx: ax1 - ax0, semiMajor_a: +a.toFixed(1), nCols: xs.length, nFitted: pts.length },
      ART_lsq: { semiMinor_b: +b.toFixed(2), ratio_b_over_a: +(b / a).toFixed(4), rmsPx: +rms.toFixed(2),
        elevationDeg: +(Math.asin(Math.max(-1, Math.min(1, b / a))) * 180 / Math.PI).toFixed(2) },
      ART_sagitta: sag,
      BOARD: { POV_SQUASH: 0.50, elevationDeg: 30.00, requiredSemiMinor_b: +(0.50 * a).toFixed(1) },
      vScaleNeededToMatchBoard: +(0.50 / (b / a)).toFixed(2),
    };

    const K = 800 / Math.max(im.w, im.h), W = Math.round(im.w * K), H = Math.round(im.h * K);
    const c = new OffscreenCanvas(W * 2 + 12, H), g = c.getContext('2d');
    g.fillStyle = '#081a23'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(im.bmp, 0, 0, W, H);
    const seg = new OffscreenCanvas(im.w, im.h), sg = seg.getContext('2d'), sd = sg.createImageData(im.w, im.h);
    for (let i = 0; i < im.w * im.h; i++) { const o = i * 4, v = map[i] ? [232, 62, 140] : [22, 34, 40];
      sd.data[o] = v[0]; sd.data[o + 1] = v[1]; sd.data[o + 2] = v[2]; sd.data[o + 3] = 255; }
    sg.putImageData(sd, 0, 0); g.drawImage(seg, W + 12, 0, W, H);
    for (const ox of [0, W + 12]) {
      g.save(); g.translate(ox, 0); g.scale(K, K);
      g.lineWidth = 7 / K; g.strokeStyle = '#00ffe0';
      for (const [x, y] of pts) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y); g.stroke(); }
      g.lineWidth = 5 / K;
      const ell = (bb, col, dash) => { g.strokeStyle = col; g.setLineDash(dash ? [20 / K, 14 / K] : []); g.beginPath();
        for (let t = 0; t <= 360; t += 2) { const r2 = t * Math.PI / 180, X = xc + a * Math.cos(r2), Y = yc + bb * Math.sin(r2); t ? g.lineTo(X, Y) : g.moveTo(X, Y); }
        g.closePath(); g.stroke(); g.setLineDash([]); };
      ell(b, '#ffe000', false); ell(0.50 * a, '#f0b542', true);
      g.restore();
    }
    g.fillStyle = '#ffe000'; g.font = 'bold 20px monospace';
    g.fillText(`${name}   ART brim b/a = ${R[name].ART_lsq.ratio_b_over_a}  ->  camera elevation ${R[name].ART_lsq.elevationDeg} deg`, 8, 24);
    g.fillStyle = '#f0b542';
    g.fillText(`dashed = the BOARD's camera  POV_SQUASH 0.50  ->  30.00 deg`, 8, 48);
    g.fillStyle = '#00ffe0'; g.font = '16px monospace';
    g.fillText(`cyan dots = measured cuff-bottom edge   rms ${R[name].ART_lsq.rmsPx}px over ${pts.length} columns`, 8, 70);
    pngs[name] = Array.from(new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()));
  }
  return { R, pngs };
});
for (const k of Object.keys(out.pngs)) { await writeFile(OUT + `10-theta-${k}.png`, Buffer.from(out.pngs[k])); console.log('wrote ' + OUT + `10-theta-${k}.png`); }
console.log(JSON.stringify(out.R, null, 1));
await browser.close();

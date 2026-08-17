/* compare.mjs — the mock measured with the SAME instruments as the reference.
 *
 * The mock is rendered at 143 px per tile and the reference is 50 px per tile,
 * so before anything is compared the mock is box-downsampled IN LINEAR LIGHT to
 * the reference's scale. Comparing a 143 px/tile render against a 50 px/tile
 * photograph would flatter the mock on every texture statistic for free.
 *
 * Products:
 *   MOCK-REFSCALE.png     the mock at the reference's own 50 px/tile
 *   COMPARE-STONE.png     reference crop | mock crop, same material, 6x
 *   COMPARE-LAVA.png
 *   COMPARE-DOT.png
 *   stdout / COMPARE.txt  decile tables side by side, the lip profile re-run on
 *                         the mock, and the dot's radial profile re-run
 *
 *   node output/tilemock/compare.mjs
 */
import { openPage, asDataURI, writeDataURL, lum, hsv, deciles, l2s, mean } from './lib.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REF = 'C:/Users/Erstr/OneDrive/Bureaublad/characterpacman/map new.jpg';
const REF_CELL = 50;                       // measured, REF-SCALE.txt

/* the mock's geometry, mirrored from mock.mjs */
const G = { COLS: 25, ROWS: 50, TILE: 8, POV_KX: 1.3125, POV_CX: 101,
            BOARD_H: 344, C0: 9, U0: 23, NC: 6, NU: 6, W6: 900, H6: 858,
            TRUE_TILE: 24, MAG: 6 };
G.ROW_H = G.BOARD_H / G.ROWS;
const povS0 = (u) => 1 / (1 + (G.POV_KX - 1) * (1 - u / G.ROWS));
const K = (G.MAG * G.TRUE_TILE) / (G.TILE * povS0(G.U0 + G.NU / 2));
const X_MID = G.POV_CX + (G.C0 + G.NC / 2 - G.COLS / 2) * G.TILE * povS0(G.U0 + G.NU / 2);
/* tile coords (gx, gy) -> plate px in MOCK-6X.png */
const toPlate = (gx, gy) => {
  const u = G.U0 + gy;
  const y = gy * G.ROW_H * K;
  const xLog = G.POV_CX + (gx + G.C0 - G.COLS / 2) * G.TILE * povS0(u);
  return [(xLog - X_MID) * K + G.W6 / 2, y];
};
const SCALE = (K * G.TILE * povS0(G.U0 + G.NU / 2)) / REF_CELL;   // 143.2 / 50

/* crops, in TILE coordinates, chosen to be ONE material each */
const CROPS = {
  stone: { mock: [0.20, 1.25, 0.88, 0.88], ref: [478, 478, 44, 44] },
  /* the lava crop MUST clear the crust islands — the reference's own lava_body
   * crop was chosen to avoid the centre pool's big raft, so a mock crop that
   * includes one is not the same measurement. Round 1 included two and the
   * mock's bottom four deciles were reporting crust, not lava. */
  lava:  { mock: [3.80, 2.25, 1.12, 0.68], ref: [600, 300, 56, 34] },
  dot:   { mock: [2.50, 1.50], ref: [389, 402] },
};

const { browser, page } = await openPage();
const R = await page.evaluate(async (refURI, mockURI, args) => {
  const load = (u) => new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u;
  });
  const grab = (img, x, y, w, h) => {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    return { d: Array.from(g.getImageData(0, 0, img.width, img.height).data),
             w: img.width, h: img.height };
  };
  const ref = grab(await load(refURI));
  const mockBig = grab(await load(mockURI));

  /* linear-light box downsample of the mock to the reference's px/tile */
  const s2l = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const l2sf = (v) => { v = v < 0 ? 0 : v > 1 ? 1 : v; return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };
  const f = args.SCALE;
  const W = Math.floor(mockBig.w / f), H = Math.floor(mockBig.h / f);
  const small = { w: W, h: H, d: new Array(W * H * 4) };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.floor(x * f), x1 = Math.max(x0 + 1, Math.floor((x + 1) * f));
    const y0 = Math.floor(y * f), y1 = Math.max(y0 + 1, Math.floor((y + 1) * f));
    let ar = 0, ag = 0, ab = 0, n = 0;
    for (let j = y0; j < y1 && j < mockBig.h; j++) for (let i = x0; i < x1 && i < mockBig.w; i++) {
      const o = (j * mockBig.w + i) * 4;
      ar += s2l(mockBig.d[o]); ag += s2l(mockBig.d[o + 1]); ab += s2l(mockBig.d[o + 2]); n++;
    }
    const o = (y * W + x) * 4;
    small.d[o] = Math.round(l2sf(ar / n) * 255);
    small.d[o + 1] = Math.round(l2sf(ag / n) * 255);
    small.d[o + 2] = Math.round(l2sf(ab / n) * 255);
    small.d[o + 3] = 255;
  }
  const sc = document.createElement('canvas');
  sc.width = W; sc.height = H;
  const sg = sc.getContext('2d');
  const sim = sg.createImageData(W, H);
  for (let i = 0; i < small.d.length; i++) sim.data[i] = small.d[i];
  sg.putImageData(sim, 0, 0);

  return { ref, small, W, H, smallURL: sc.toDataURL('image/png') };
}, asDataURI(REF), asDataURI(`${HERE}/MOCK-6X.png`), { SCALE });
await browser.close();

writeDataURL(`${HERE}/MOCK-REFSCALE.png`, R.smallURL);

const px = (img) => (x, y) => {
  const o = (y * img.w + x) * 4; return [img.d[o], img.d[o + 1], img.d[o + 2]];
};
const refAt = px(R.ref), mkAt = px(R.small);

/* mock tile coords -> MOCK-REFSCALE px */
const mkRect = (gx, gy, gw, gh) => {
  const [x0, y0] = toPlate(gx, gy), [x1, y1] = toPlate(gx + gw, gy + gh);
  return [Math.round(x0 / SCALE), Math.round(y0 / SCALE),
          Math.round((x1 - x0) / SCALE), Math.round((y1 - y0) / SCALE)];
};

const out = [];
const say = (s) => { out.push(s); console.log(s); };
say(`mock 6x plate ${G.W6}x${G.H6} at ${(K * G.TILE * povS0(G.U0 + G.NU / 2)).toFixed(1)} px/tile`);
say(`downsampled by ${SCALE.toFixed(3)} to ${R.W}x${R.H} = ${REF_CELL} px/tile, the reference's own scale`);
say('');

function stats(at, x, y, w, h) {
  const arr = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) arr.push(at(x + i, y + j));
  const Y = arr.map(([r, g, b]) => lum(r, g, b));
  const d = deciles(Y);
  const idx = Y.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  const n = Math.max(1, Math.floor(idx.length / 10));
  const pick = (list) => {
    const rgb = [0, 0, 0], hs = [], ss = [];
    for (const i of list) {
      const c = arr[i]; rgb[0] += c[0]; rgb[1] += c[1]; rgb[2] += c[2];
      const t = hsv(c[0], c[1], c[2]); hs.push(t.h > 300 ? t.h - 360 : t.h); ss.push(t.s);
    }
    return { rgb: rgb.map(v => Math.round(v / list.length)), h: mean(hs), s: mean(ss) };
  };
  return { d, meanY: mean(Y), lo: pick(idx.slice(0, n)), hi: pick(idx.slice(-n)),
           min: d.P[0], max: d.P[10] };
}
const hex = (c) => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');

say('DECILE TABLE — linear luminance, printed as the sRGB byte encoding it.');
say('Both measured at 50 px/tile. Darkest tenth first.');
say('');
say('material / source'.padEnd(24) + ['D1','D2','D3','D4','D5','D6','D7','D8','D9','D10']
  .map(s => s.padStart(5)).join('') + '    meanY    min  max');
const rows = [];
for (const key of ['stone', 'lava']) {
  const rr = CROPS[key].ref;
  const sr = stats(refAt, rr[0], rr[1], rr[2], rr[3]);
  const mr0 = mkRect(...CROPS[key].mock);
  const sm = stats(mkAt, mr0[0], mr0[1], mr0[2], mr0[3]);
  rows.push([key, sr, sm]);
  const fmt = (tag, s) => (`${key} ${tag}`).padEnd(24)
    + s.d.bucket.map(y => String(l2s(y)).padStart(5)).join('')
    + '    ' + s.meanY.toFixed(4) + '  ' + String(l2s(s.min)).padStart(4)
    + ' ' + String(l2s(s.max)).padStart(4);
  say(fmt('REFERENCE', sr));
  say(fmt('MOCK     ', sm));
  say('');
}
say('darkest / brightest DECILE colour:');
say('material'.padEnd(24) + 'D1 rgb    D1 hue  D1 sat     D10 rgb   D10 hue D10 sat');
for (const [key, sr, sm] of rows) {
  for (const [tag, s] of [['REFERENCE', sr], ['MOCK     ', sm]]) {
    say(`${key} ${tag}`.padEnd(24) + hex(s.lo.rgb) + '  ' + s.lo.h.toFixed(0).padStart(5)
      + '  ' + s.lo.s.toFixed(3) + '     ' + hex(s.hi.rgb) + '  '
      + s.hi.h.toFixed(0).padStart(5) + '  ' + s.hi.s.toFixed(3));
  }
}
for (const [key, sr, sm] of rows) {
  const spanR = sr.d.bucket[9] / sr.d.bucket[0], spanM = sm.d.bucket[9] / sm.d.bucket[0];
  say('');
  say(`${key}: linear D10/D1 span — reference ${spanR.toFixed(2)}x, mock ${spanM.toFixed(2)}x`
    + `   meanY ratio mock/ref ${(sm.meanY / sr.meanY).toFixed(3)}`);
}

/* ── the dot, same radial instrument ─────────────────────────────────────── */
say('');
say('DOT RADIAL PROFILE, both at 50 px/tile (ring mean at each radius):');
say('   r     REFERENCE            MOCK');
const [dgx, dgy] = CROPS.dot.mock;
const [dpx, dpy] = toPlate(dgx, dgy);
const mc = [Math.round(dpx / SCALE), Math.round(dpy / SCALE)];
const rc = CROPS.dot.ref;
const ring = (at, cx, cy, r) => {
  const acc = [0, 0, 0]; let n = 0;
  const steps = Math.max(1, Math.round(2 * Math.PI * r));
  for (let s = 0; s < steps; s++) {
    const a = 2 * Math.PI * s / steps;
    const p = at(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a)));
    if (p[0] === undefined) continue;
    acc[0] += p[0]; acc[1] += p[1]; acc[2] += p[2]; n++;
  }
  return acc.map(v => v / n);
};
for (let r = 0; r <= 12; r++) {
  const a = ring(refAt, rc[0], rc[1], r), b = ring(mkAt, mc[0], mc[1], r);
  say(`  ${String(r).padStart(2)}     ${hex(a.map(Math.round))}  ${lum(...a).toFixed(4)}`
    + `      ${hex(b.map(Math.round))}  ${lum(...b).toFixed(4)}`);
}

/* ── the lip, same averaging instrument, run on the mock ─────────────────── */
say('');
say('LIP PROFILE on the MOCK, averaged over every boundary crossing, same');
say('classifier and same 14px continuity rule as REF-PROFILE.txt:');
const isLava = (at, x, y) => {
  const p = at(x, y);
  if (p[0] === undefined) return false;
  const Y = lum(p[0], p[1], p[2]), t = hsv(p[0], p[1], p[2]);
  return Y > 0.09 && t.h >= 0 && t.h <= 60 && t.s > 0.35;
};
const REACH = 14;
const DIRS = { FAR: [0, 1], NEAR: [0, -1], LEFT: [1, 0], RIGHT: [-1, 0] };
const cls = new Uint8Array(R.W * R.H);
for (let y = 0; y < R.H; y++) for (let x = 0; x < R.W; x++) cls[y * R.W + x] = isLava(mkAt, x, y) ? 1 : 0;
for (const k in DIRS) {
  const [dx, dy] = DIRS[k];
  const sum = Array.from({ length: 2 * REACH + 1 }, () => [0, 0, 0]);
  let n = 0;
  for (let y = REACH + 1; y < R.H - REACH - 1; y++) for (let x = REACH + 1; x < R.W - REACH - 1; x++) {
    if (cls[y * R.W + x] !== 0 || cls[(y + dy) * R.W + (x + dx)] !== 1) continue;
    let ok = true;
    for (let s = 2; s <= REACH && ok; s++) {
      if (s <= 4 && cls[(y - dy * s) * R.W + (x - dx * s)] !== 0) ok = false;
      if (cls[(y + dy * s) * R.W + (x + dx * s)] !== 1) ok = false;
    }
    if (!ok) continue;
    for (let t = -REACH; t <= REACH; t++) {
      const p = mkAt(x + dx * t, y + dy * t);
      sum[t + REACH][0] += p[0]; sum[t + REACH][1] += p[1]; sum[t + REACH][2] += p[2];
    }
    n++;
  }
  if (!n) { say(`  ${k}: no crossings`); continue; }
  const base = lum(...sum[0].map(v => v / n));
  const line = [];
  for (let t = -6; t <= 6; t++) {
    const c = sum[t + REACH].map(v => v / n);
    line.push(`${t}:${(lum(...c) / base).toFixed(2)}`);
  }
  say(`  ${k.padEnd(6)} n=${String(n).padStart(5)}  ` + line.join(' '));
}
say('  (reference, same instrument:');
say('     FAR    -4:1.08 -3:1.20 -2:1.41 -1:1.70 0:2.29 1:4.01 2:5.34 3:5.55');
say('     NEAR   -4:0.74 -3:0.76 -2:0.83 -1:0.91 0:1.60 1:3.86 2:4.64 3:4.75');
say('     LEFT   -4:0.88 -3:0.94 -2:1.06 -1:1.27 0:1.94 1:3.79 2:5.04 3:5.32 )');

/* ── side-by-side plates ─────────────────────────────────────────────────── */
const { browser: b2, page: p2 } = await openPage();
for (const key of ['stone', 'lava']) {
  const rr = CROPS[key].ref, mr0 = mkRect(...CROPS[key].mock);
  const url = await p2.evaluate(async (refURI, mockURI, rr, mr, label) => {
    const load = (u) => new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u;
    });
    const a = await load(refURI), b = await load(mockURI);
    const Z = 6, W = rr[2], H = rr[3];
    const cv = document.createElement('canvas');
    cv.width = W * Z * 2 + 24; cv.height = H * Z + 32;
    const c = cv.getContext('2d');
    c.fillStyle = '#101014'; c.fillRect(0, 0, cv.width, cv.height);
    c.imageSmoothingEnabled = false;
    c.drawImage(a, rr[0], rr[1], W, H, 8, 8, W * Z, H * Z);
    c.drawImage(b, mr[0], mr[1], W, H, 16 + W * Z, 8, W * Z, H * Z);
    c.font = '14px monospace'; c.fillStyle = '#cfcfd6'; c.textBaseline = 'top';
    c.fillText('REFERENCE ' + label, 9, H * Z + 12);
    c.fillText('MOCK ' + label, 17 + W * Z, H * Z + 12);
    return cv.toDataURL('image/png');
  }, asDataURI(REF), asDataURI(`${HERE}/MOCK-REFSCALE.png`), rr, mr0, key);
  writeDataURL(`${HERE}/COMPARE-${key.toUpperCase()}.png`, url);
}
await b2.close();

writeFileSync(`${HERE}/COMPARE.txt`, out.join('\n') + '\n');
console.log('\nwrote MOCK-REFSCALE.png, COMPARE-STONE.png, COMPARE-LAVA.png, COMPARE.txt');

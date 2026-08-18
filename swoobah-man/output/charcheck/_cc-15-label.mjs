/* _cc-15-label.mjs — the LABEL PATCH, isolated as its largest connected component.
 * (_cc-13's bbox for it was contaminated: the same near-white class also catches the
 * glasses studs and the fur highlights, which blew the bbox out to 92% of the sprite.
 * The MEAN COLOUR there was still sound -- the label is 90% of those pixels -- but
 * the SIZE was not, and size is half of the coin-confusion question.)
 * READ-ONLY on input/.  Usage: node _cc-15-label.mjs [port]
 */
import puppeteer from 'puppeteer-core';
const PORT = process.argv[2] || '5231';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
const out = await page.evaluate(async () => {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const relL = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), df = mx - mn; let h = 0;
    if (df) { if (mx === r) h = 60 * (((g - b) / df) % 6); else if (mx === g) h = 60 * ((b - r) / df + 2); else h = 60 * ((r - g) / df + 4); }
    if (h < 0) h += 360; return [h, mx ? df / mx : 0, mx]; };
  const R = {};
  for (const n of ['main_B', 'chaser_B']) {
    const im0 = await createImageBitmap(await (await fetch(`/input/charcater/${n}.png`)).blob());
    const c = new OffscreenCanvas(im0.width, im0.height), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im0, 0, 0);
    const W = im0.width, H = im0.height, d = x.getImageData(0, 0, W, H).data;
    const m = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) { const o = i * 4; if (d[o + 3] < 200) continue;
      const [h, s, v] = hsv(d[o], d[o + 1], d[o + 2]); if (s < 0.13 && v > 0.72) m[i] = 1; }
    /* largest 4-connected component */
    const lab = new Int32Array(W * H).fill(-1); let best = null, id = 0;
    const st = new Int32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (!m[i] || lab[i] >= 0) continue;
      let sp = 0; st[sp++] = i; lab[i] = id;
      let n2 = 0, minX = W, maxX = -1, minY = H, maxY = -1, rr = 0, gg = 0, bb = 0;
      while (sp) { const p = st[--sp], px = p % W, py = (p / W) | 0; n2++;
        if (px < minX) minX = px; if (px > maxX) maxX = px; if (py < minY) minY = py; if (py > maxY) maxY = py;
        const o = p * 4; rr += d[o]; gg += d[o + 1]; bb += d[o + 2];
        for (const q of [px > 0 ? p - 1 : -1, px < W - 1 ? p + 1 : -1, py > 0 ? p - W : -1, py < H - 1 ? p + W : -1])
          if (q >= 0 && m[q] && lab[q] < 0) { lab[q] = id; st[sp++] = q; } }
      if (!best || n2 > best.n) best = { n: n2, minX, maxX, minY, maxY, r: rr / n2, g: gg / n2, b: bb / n2 };
      id++;
    }
    const sprite = Math.max(W, H), L = relL(best.r, best.g, best.b);
    R[n] = {
      labelPx: best.n, bboxNative: [best.maxX - best.minX + 1, best.maxY - best.minY + 1],
      fracOfSprite: [+((best.maxX - best.minX + 1) / sprite).toFixed(4), +((best.maxY - best.minY + 1) / sprite).toFixed(4)],
      sizeAt43devPx: [+((best.maxX - best.minX + 1) / sprite * 43).toFixed(1), +((best.maxY - best.minY + 1) / sprite * 43).toFixed(1)],
      sizeAt33devPx: [+((best.maxX - best.minX + 1) / sprite * 33).toFixed(1), +((best.maxY - best.minY + 1) / sprite * 33).toFixed(1)],
      hex: '#' + [best.r, best.g, best.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''),
      relLum: +L.toFixed(4),
      contrastVsOrb_f0b542: +contrast(L, relL(0xf0, 0xb5, 0x42)).toFixed(2),
      contrastVsPower_f5d98a: +contrast(L, relL(0xf5, 0xd9, 0x8a)).toFixed(2),
      contrastVsFloor_081a23: +contrast(L, relL(0x08, 0x1a, 0x23)).toFixed(2),
    };
  }
  const V = window.SwoobahGame.VIEW;
  R.coin = { COIN_R_logical: V.COIN_R, nearRowDevW: +(V.COIN_R * 2 * 5.1485).toFixed(2),
    nearRowDevH: +(V.COIN_R * 2 * 5.1485 * 0.5).toFixed(2), note: 'coin is drawn squashed by POV_SQUASH' };
  return R;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();

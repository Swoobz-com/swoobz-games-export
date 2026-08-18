/* _cc-13-contrast.mjs — the LEGIBILITY numbers, and the FACING verdict.
 *
 *  A. FACING: where the face sits inside each of the 8 tiles, so the _F/_B/_L/_R
 *     convention can be settled by pixels rather than by reading the filename.
 *  B. THE LABEL PATCH vs THE COIN: the white felt tag is the brightest mark on the
 *     sprite and the board's money is gold dots. Measures both and the WCAG
 *     contrast between them -- a ratio near 1:1 means "same brightness", i.e. a
 *     confusion risk, which is the opposite of the usual reading of that number.
 *  C. SILHOUETTE EDGE vs THREE GROUNDS: dark corridor floor #081a23, sandbrick
 *     (input/sandbrick/floor.jfif) and white Carrara (input/carrara-marble/).
 *     Both grounds are MEASURED here, not quoted.
 * READ-ONLY on input/.  Usage: node _cc-13-contrast.mjs [port]
 */
import puppeteer from 'puppeteer-core';
const PORT = process.argv[2] || '5231';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const NAMES = ['main_F', 'main_B', 'main_L', 'main_R', 'chaser_F', 'chaser_B', 'chaser_L', 'chaser_R'];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

const out = await page.evaluate(async (NAMES) => {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const relL = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const contrast = (L1, L2) => { const a = Math.max(L1, L2), b = Math.min(L1, L2); return (a + 0.05) / (b + 0.05); };
  const hex = (r, g, b) => '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('');
  const hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), df = mx - mn; let h = 0;
    if (df) { if (mx === r) h = 60 * (((g - b) / df) % 6); else if (mx === g) h = 60 * ((b - r) / df + 2); else h = 60 * ((r - g) / df + 4); }
    if (h < 0) h += 360; return [h, mx ? df / mx : 0, mx]; };
  const load = async (p, type) => {
    const bl = await (await fetch(p)).blob();
    const b2 = type ? new Blob([await bl.arrayBuffer()], { type }) : bl;
    const im = await createImageBitmap(b2);
    const c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0); return { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data };
  };
  const R = {};

  /* ---------- GROUNDS ---------- */
  const grounds = {};
  {
    const f = 0x08, l = 0x1a, o = 0x23;                          // PAL.floor #081a23
    grounds.corridorFloor = { hex: '#081a23', relLum: +relL(f, l, o).toFixed(4) };
  }
  { const im = await load('/input/sandbrick/floor.jfif', 'image/jpeg');
    const Ls = []; let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < im.w * im.h; i++) { const o = i * 4; if (im.d[o + 3] < 200) continue;
      Ls.push(relL(im.d[o], im.d[o + 1], im.d[o + 2])); r += im.d[o]; g += im.d[o + 1]; b += im.d[o + 2]; n++; }
    Ls.sort((a, c) => a - c);
    grounds.sandbrickFloor = { file: 'input/sandbrick/floor.jfif', px: n, meanHex: hex(r / n, g / n, b / n),
      medianRelLum: +Ls[Ls.length >> 1].toFixed(4), meanRelLum: +(Ls.reduce((s, v) => s + v, 0) / n).toFixed(4) }; }
  { /* Carrara wall TOP = the crown. Sampled off the straight modules' brightest half. */
    const files = ['/input/carrara-marble/straight-long-horizontal.png', '/input/carrara-marble/straight-long-vertical.png', '/input/carrara-marble/plus.png'];
    const Ls = []; let r = 0, g = 0, b = 0, n = 0;
    for (const f of files) { const im = await load(f);
      for (let i = 0; i < im.w * im.h; i++) { const o = i * 4; if (im.d[o + 3] < 200) continue;
        Ls.push(relL(im.d[o], im.d[o + 1], im.d[o + 2])); r += im.d[o]; g += im.d[o + 1]; b += im.d[o + 2]; n++; } }
    Ls.sort((a, c) => a - c);
    const topHalf = Ls.slice(Ls.length >> 1);
    grounds.carraraAll = { files, px: n, meanHex: hex(r / n, g / n, b / n), medianRelLum: +Ls[Ls.length >> 1].toFixed(4) };
    grounds.carraraWallTop = { note: 'brightest half of the opaque marble px = the lit crown',
      meanRelLum: +(topHalf.reduce((s, v) => s + v, 0) / topHalf.length).toFixed(4) }; }
  grounds.boardWallFace  = { hex: '#17727d', relLum: +relL(0x17, 0x72, 0x7d).toFixed(4) };
  grounds.boardWallLitRim = { hex: '#42a8b0', relLum: +relL(0x42, 0xa8, 0xb0).toFixed(4) };
  R.grounds = grounds;

  /* ---------- MONEY ---------- */
  R.money = {
    orb:   { hex: '#f0b542', relLum: +relL(0xf0, 0xb5, 0x42).toFixed(4) },
    power: { hex: '#f5d98a', relLum: +relL(0xf5, 0xd9, 0x8a).toFixed(4) },
    orbVsFloor: +contrast(relL(0xf0, 0xb5, 0x42), relL(0x08, 0x1a, 0x23)).toFixed(2),
  };

  /* ---------- PER SPRITE ---------- */
  R.sprites = {};
  for (const n of NAMES) {
    const im = await load(`/input/charcater/${n}.png`);
    const A = (x, y) => im.d[(y * im.w + x) * 4 + 3];
    let sx = 0, sy = 0, cnt = 0;
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (A(x, y) >= 128) { sx += x; sy += y; cnt++; }
    const cx = sx / cnt, cy = sy / cnt;

    /* edge ring: opaque, with a transparent pixel within 5px */
    let er = 0, eg = 0, eb = 0, en = 0, eMin = 1, eMax = 0;
    /* label: near-white, low sat, high value  |  face mark */
    let lr = 0, lg = 0, lb = 0, ln = 0, lminX = 1e9, lmaxX = -1, lminY = 1e9, lmaxY = -1;
    let fx = 0, fy = 0, fn = 0;                                   // face-mark centroid
    let br = 0, bg = 0, bb = 0, bn = 0;                           // whole-body mean
    const isMain = n.startsWith('main');
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
      const o = (y * im.w + x) * 4; if (im.d[o + 3] < 200) continue;
      const r = im.d[o], g = im.d[o + 1], b = im.d[o + 2];
      br += r; bg += g; bb += b; bn++;
      let edge = false;
      for (let k = 1; k <= 5 && !edge; k++)
        if (x - k < 0 || x + k >= im.w || y - k < 0 || y + k >= im.h ||
            A(x - k, y) < 128 || A(x + k, y) < 128 || A(x, y - k) < 128 || A(x, y + k) < 128) edge = true;
      if (edge) { er += r; eg += g; eb += b; en++; const L = relL(r, g, b); if (L < eMin) eMin = L; if (L > eMax) eMax = L; }
      const [h, s, v] = hsv(r, g, b);
      if (s < 0.13 && v > 0.72) { lr += r; lg += g; lb += b; ln++;
        if (x < lminX) lminX = x; if (x > lmaxX) lmaxX = x; if (y < lminY) lminY = y; if (y > lmaxY) lmaxY = y; }
      /* face mark: main -> the purple glasses; chaser -> the pale desaturated face */
      if (isMain ? (h >= 235 && h < 315 && s > 0.25) : (s <= 0.42 && s > 0.05 && h >= 55 && h < 160)) { fx += x; fy += y; fn++; }
    }
    const edgeHex = hex(er / en, eg / en, eb / en), edgeL = relL(er / en, eg / en, eb / en);
    const bodyHex = hex(br / bn, bg / bn, bb / bn), bodyL = relL(br / bn, bg / bn, bb / bn);
    const labHex = ln ? hex(lr / ln, lg / ln, lb / ln) : null, labL = ln ? relL(lr / ln, lg / ln, lb / ln) : null;
    const sprite = Math.max(im.w, im.h);
    R.sprites[n] = {
      sizePx: [im.w, im.h],
      facing: { faceMarkOffsetFromCentre: [+((fx / fn - cx) / sprite).toFixed(3), +((fy / fn - cy) / sprite).toFixed(3)],
        readsAs: (() => { const dx = fx / fn - cx, dy = fy / fn - cy;
          return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'face points RIGHT / east' : 'face points LEFT / west')
                                             : (dy > 0 ? 'face points DOWN / south (toward camera)' : 'face points UP / north (away)'); })() },
      edgeRing: { hex: edgeHex, relLum: +edgeL.toFixed(4), darkestRelLum: +eMin.toFixed(4), brightestRelLum: +eMax.toFixed(4),
        vsCorridorFloor: +contrast(edgeL, grounds.corridorFloor.relLum).toFixed(2),
        vsSandbrick: +contrast(edgeL, grounds.sandbrickFloor.medianRelLum).toFixed(2),
        vsCarraraWallTop: +contrast(edgeL, grounds.carraraWallTop.meanRelLum).toFixed(2),
        vsBoardWallFace: +contrast(edgeL, grounds.boardWallFace.relLum).toFixed(2),
        vsBoardWallLitRim: +contrast(edgeL, grounds.boardWallLitRim.relLum).toFixed(2) },
      body: { hex: bodyHex, relLum: +bodyL.toFixed(4),
        vsCorridorFloor: +contrast(bodyL, grounds.corridorFloor.relLum).toFixed(2),
        vsSandbrick: +contrast(bodyL, grounds.sandbrickFloor.medianRelLum).toFixed(2),
        vsCarraraWallTop: +contrast(bodyL, grounds.carraraWallTop.meanRelLum).toFixed(2) },
      labelPatch: ln < 500 ? null : { hex: labHex, relLum: +labL.toFixed(4), px: ln,
        bboxFracOfSprite: [+((lmaxX - lminX) / sprite).toFixed(3), +((lmaxY - lminY) / sprite).toFixed(3)],
        widthAt43px: +((lmaxX - lminX) / sprite * 43).toFixed(1), heightAt43px: +((lmaxY - lminY) / sprite * 43).toFixed(1),
        contrastVsOrb: +contrast(labL, relL(0xf0, 0xb5, 0x42)).toFixed(2),
        contrastVsPowerPellet: +contrast(labL, relL(0xf5, 0xd9, 0x8a)).toFixed(2),
        contrastVsCorridorFloor: +contrast(labL, grounds.corridorFloor.relLum).toFixed(2) },
    };
  }
  /* coin size on screen, from the game itself */
  const V = window.SwoobahGame.VIEW;
  R.coinOnScreen = { COIN_R_logical: V.COIN_R, nearTileDevW: 41.19,
    coinDevW: +(V.COIN_R * 2 * 5.1485).toFixed(2) };
  return R;
}, NAMES);
console.log(JSON.stringify(out, null, 1));
await browser.close();

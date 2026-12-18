// S9 r10 gate V45 + V54 (HIT-RULES-D14 S8 rev 2 V45, rev 3 V54) on a standalone preview, headless Chrome, DPR 2.
//  V45 · numeral contrast: per tile, the median relative luminance of the numeral FILL (glyph + stroke, found by repainting the
//        fill magenta, eroded 1 device px) vs the median of the pixels 1.5-3.5 CSS px beside it (the halo ring the player
//        reads against). PASS = worst tile >= 4.5:1. Rest pose (idle loops cancelled).
//  V54 · labels uncovered: worst-case boards (boats in alternate rows x2, boats everywhere, chests with the lid at the cap's
//        rest frame in alternate rows x2 and everywhere), boats sampled at 8 phases of their bob. 0 boat/rig/chest pixels
//        (alpha >= 0.1) of another row inside any numeral ink box (fill + stroke, no shadow) or badge box, both + 2 CSS px.
//        Same-row neighbours are not checked (8 / 4 px column gap, the rig box lies inside the tile's width).
// Also reports the numeral scale: --tfs, the font px (176 tile px x --tfs) and the median ink height of "8" .. "40".
// Usage (from swoob-keno/):  node _s9-legibility-check.mjs [html]   default preview-s8/keno-s8-motions.html
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const CONTROL = process.argv.includes('--control'), FILE = process.argv.slice(2).filter(a => a !== '--control')[0] || 'preview-s8/keno-s8-motions.html';
// --control (V54 must-fail): count the objects of the SAME row parity (a tile's own boat under its own badge) -> must be > 0, on phone 360 only
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-leg-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 600000, args: ['--no-sandbox'] });
const URL0 = pathToFileURL(process.cwd() + '/' + FILE).href;
const PH = { deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const LAYOUTS = [['desktop 40 @1.00', { width: 1440, height: 900, deviceScaleFactor: 2 }, '?scale=100'], ['desktop 40 @1.15', { width: 1440, height: 900, deviceScaleFactor: 2 }, ''],
  ['desktop 24 @1.15', { width: 1440, height: 900, deviceScaleFactor: 2 }, '?board=24'], ['phone 360', { width: 360, height: 780, ...PH }, ''], ['phone 393', { width: 393, height: 852, ...PH }, ''], ['phone 412', { width: 412, height: 915, ...PH }, '']];
const SAMPLES = 8, PERIOD = 3400;
let fails = 0; const out = [];
const HELPERS = () => {
  window.__dec = async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data }; };
  window.__Y = (d, i) => { const L = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * L(d[i]) + 0.7152 * L(d[i + 1]) + 0.0722 * L(d[i + 2]); };
  window.__iso = css => { let s = document.getElementById('iso'); if (!s) { s = document.createElement('style'); s.id = 'iso'; document.head.appendChild(s); } s.textContent = css; };
};
const shot = page => page.screenshot({ encoding: 'base64', omitBackground: true });
async function isoShot(page, sel, extra = '') {
  await page.evaluate((sel, extra) => window.__iso('html,body{background:transparent!important} body *{visibility:hidden!important} ' + sel + '{visibility:visible!important} ' + extra), sel, extra);
  const b = await shot(page); await page.evaluate(() => window.__iso('')); return b;
}
async function layout(name, vp, q) {
  const page = await browser.newPage(); await page.setViewport(vp);
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.goto(URL0 + q, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1800)); await page.evaluate(HELPERS);
  // ---- scale + V45 (rest pose) ----
  await page.evaluate(() => document.getAnimations().forEach(a => a.cancel()));
  const s1 = await shot(page);
  await page.evaluate(() => window.__iso('.num{color:#ff00ff!important;-webkit-text-stroke-color:#ff00ff!important}'));
  const s2 = await shot(page); await page.evaluate(() => window.__iso(''));
  const v45 = await page.evaluate(async (s1, s2) => {
    const A = await window.__dec(s1), B = await window.__dec(s2), k = A.w / innerWidth, res = [], inks = [];
    const tfs = parseFloat(document.getElementById('board').style.getPropertyValue('--tfs'));
    window.S8.cells.forEach(c => {
      if (!c) return; const r = c.querySelector('.num').getBoundingClientRect();
      const x0 = Math.max(0, Math.floor((r.left - 6) * k)), y0 = Math.max(0, Math.floor((r.top - 6) * k)), x1 = Math.min(A.w, Math.ceil((r.right + 6) * k)), y1 = Math.min(A.h, Math.ceil((r.bottom + 6) * k));
      const W = x1 - x0, H = y1 - y0, m = new Uint8Array(W * H); let top = 1e9, bot = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((y0 + y) * A.w + x0 + x) * 4; if (B.d[i] > 180 && B.d[i + 1] < 90 && B.d[i + 2] > 180) { m[y * W + x] = 1; top = Math.min(top, y); bot = Math.max(bot, y); } }
      inks.push((bot - top + 1) / k);
      const dist = new Float32Array(W * H).fill(1e9);                     // chamfer distance to the fill mask (device px)
      for (let i = 0; i < W * H; i++) if (m[i]) dist[i] = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (x) dist[i] = Math.min(dist[i], dist[i - 1] + 1); if (y) dist[i] = Math.min(dist[i], dist[i - W] + 1); if (x && y) dist[i] = Math.min(dist[i], dist[i - W - 1] + 1.414); if (y && x < W - 1) dist[i] = Math.min(dist[i], dist[i - W + 1] + 1.414); }
      for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (x < W - 1) dist[i] = Math.min(dist[i], dist[i + 1] + 1); if (y < H - 1) dist[i] = Math.min(dist[i], dist[i + W] + 1); if (x < W - 1 && y < H - 1) dist[i] = Math.min(dist[i], dist[i + W + 1] + 1.414); if (y < H - 1 && x) dist[i] = Math.min(dist[i], dist[i + W - 1] + 1.414); }
      const fill = [], ring = [];
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const j = y * W + x, i = ((y0 + y) * A.w + x0 + x) * 4;
        if (m[j] && m[j - 1] && m[j + 1] && m[j - W] && m[j + W]) fill.push(window.__Y(A.d, i));
        else if (!m[j] && dist[j] >= 1.5 * k && dist[j] <= 3.5 * k) ring.push(window.__Y(A.d, i)); }
      const med = a => { a.sort((p, q) => p - q); return a[a.length >> 1]; };
      if (fill.length && ring.length) { const f = med(fill), g = med(ring); res.push({ n: +c.dataset.n, cr: (Math.max(f, g) + 0.05) / (Math.min(f, g) + 0.05) }); }
    });
    res.sort((a, b) => a.cr - b.cr); const med = res[res.length >> 1].cr; inks.sort((a, b) => a - b);
    return { tfs, fontPx: +(176 * tfs).toFixed(2), inkH: +inks[inks.length >> 1].toFixed(2), n: res.length, worst: res[0], median: med };
  }, s1, s2);
  // ---- V54 ----
  const configs = ['boats rows 1,3,5', 'boats rows 2,4', 'boats everywhere', 'chests rows 1,3,5', 'chests rows 2,4', 'chests everywhere'];
  const v54 = [];
  for (const cfg of configs) {
    await page.reload({ waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1800)); await page.evaluate(HELPERS);
    await page.evaluate(cfg => {
      const cols = getComputedStyle(document.getElementById('board')).gridTemplateColumns.split(' ').length;
      window.S8.cells.forEach(c => { if (!c) return; const row = Math.floor((+c.dataset.n - 1) / cols);
        const on = cfg.includes('everywhere') || (cfg.includes('1,3,5') ? row % 2 === 0 : row % 2 === 1);
        if (!on) return; window.__s8.placeBoat(+c.dataset.n); if (cfg.startsWith('chests')) window.S8draw.probeChest(+c.dataset.n, true); });
      document.documentElement.dataset.cols = cols;
    }, cfg);
    await new Promise(r => setTimeout(r, 1200));
    await page.evaluate(() => { window.__an = document.getAnimations(); window.__an.forEach(a => a.pause()); window.__base = window.__an.map(a => a.currentTime); });
    let worst = 0, where = null;
    const n = cfg.startsWith('chests') ? 1 : SAMPLES;
    for (let s = 0; s < n; s++) {
      await page.evaluate(dt => window.__an.forEach((a, i) => { a.currentTime = (window.__base[i] || 0) + dt; }), s * PERIOD / SAMPLES);
      const lab = await isoShot(page, '.cell .num, .cell .badge', '.num{text-shadow:none!important}');
      await page.evaluate(() => { const cols = +document.documentElement.dataset.cols; window.S8.cells.forEach(c => { if (!c) return; const row = Math.floor((+c.dataset.n - 1) / cols); c.classList.toggle('row-even', row % 2 === 0); c.classList.toggle('row-odd', row % 2 === 1); }); });
      const ev = await isoShot(page, '.cell.row-even .bB, .cell.row-even .bB *, .cell.row-even .chB, .cell.row-even .chB *');
      const od = await isoShot(page, '.cell.row-odd .bB, .cell.row-odd .bB *, .cell.row-odd .chB, .cell.row-odd .chB *');
      const r = await page.evaluate(async (lab, ev, od, CONTROL) => {
        const L = await window.__dec(lab), E = await window.__dec(ev), O = await window.__dec(od), k = L.w / innerWidth, cols = +document.documentElement.dataset.cols;
        let worst = 0, where = null;
        window.S8.cells.forEach(c => {
          if (!c) return; const row = Math.floor((+c.dataset.n - 1) / cols), obj = (row % 2 === 0) !== CONTROL ? O : E;   // objects of the OTHER row parity
          const boxes = [];
          const num = c.querySelector('.num'), nr = num.getBoundingClientRect();
          if (+getComputedStyle(num).opacity > 0.01) {                      // numeral ink box = the alpha bbox of the fill inside the numeral's rect
            let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
            for (let y = Math.max(0, Math.floor(nr.top * k)); y < Math.min(L.h, Math.ceil(nr.bottom * k)); y++) for (let x = Math.max(0, Math.floor(nr.left * k)); x < Math.min(L.w, Math.ceil(nr.right * k)); x++)
              if (L.d[(y * L.w + x) * 4 + 3] >= 26) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
            if (x1 >= 0) boxes.push({ what: 'numeral', b: [x0 / k, y0 / k, (x1 + 1) / k, (y1 + 1) / k] });
          }
          const bd = c.querySelector('.badge'); if (+getComputedStyle(bd).opacity > 0.01) { const b = bd.getBoundingClientRect(); boxes.push({ what: 'badge', b: [b.left, b.top, b.right, b.bottom] }); }
          boxes.forEach(bx => { let cnt = 0; const b = bx.b;
            for (let y = Math.max(0, Math.floor((b[1] - 2) * k)); y < Math.min(obj.h, Math.ceil((b[3] + 2) * k)); y++) for (let x = Math.max(0, Math.floor((b[0] - 2) * k)); x < Math.min(obj.w, Math.ceil((b[2] + 2) * k)); x++)
              if (obj.d[(y * obj.w + x) * 4 + 3] >= 26) cnt++;
            if (cnt > worst) { worst = cnt; where = bx.what + '#' + c.dataset.n; } });
        });
        return { worst, where };
      }, lab, ev, od, CONTROL);
      if (r.worst > worst) { worst = r.worst; where = r.where + ' @phase ' + s; }
    }
    v54.push({ cfg, worst, where });
  }
  await page.close();
  return { v45, v54, errs };
}
try {
  for (const [name, vp, q] of (CONTROL ? [LAYOUTS[3]] : LAYOUTS)) {
    const r = await layout(name, vp, q);
    const ok45 = r.v45.worst.cr >= 4.5, px54 = r.v54.reduce((a, c) => a + c.worst, 0), ok54 = px54 === 0;
    if (!ok45 || !ok54 || r.errs.length) fails++;
    out.push(`${name.padEnd(17)} numeral --tfs ${r.v45.tfs.toFixed(5)} font ${r.v45.fontPx} px ink ${r.v45.inkH} px | V45 ${ok45 ? 'PASS' : 'FAIL'} worst ${r.v45.worst.cr.toFixed(2)}:1 (#${r.v45.worst.n}) median ${r.v45.median.toFixed(2)} (${r.v45.n} tiles) | V54 ${ok54 ? 'PASS' : 'FAIL'} ${px54} px` +
      (ok54 ? '' : ' ' + JSON.stringify(r.v54.filter(c => c.worst))) + (r.errs.length ? ' errs ' + r.errs : ''));
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
console.log('file: ' + FILE); out.forEach(l => console.log(l));
console.log((CONTROL ? '[V54 must-fail control: same-row objects] ' : '') + (fails ? `RESULT FAIL (${fails} layouts)` : 'RESULT PASS'));
process.exit(fails ? 1 : 0);

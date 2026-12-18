// Blind re-verify of the codotty paint-order + nowrap fixes (0831c).
// (1) desktop panel: glyphs uncut, key faces even, label contrast (median-of-box,
//     viewport-relative rects AFTER scrollIntoView, clip integers).
// (2) portrait 390x844 no-gold settled: "no gold" token one line, no overflow;
//     spot 360x740.
// (3) stacking: help modal above panel; settled overlay above rail.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import zlib from 'node:zlib';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'http://localhost:5297';
const SHOTS = 'shots-brand-0831c';
fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });

// ---------- minimal PNG decode (truecolor 8-bit, no interlace) ----------
function decodePng(buf) {
  let pos = 8; const idat = [];
  let w = 0, h = 0, bitDepth = 0, colorType = 0;
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos); const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bitDepth = data[8]; colorType = data[9]; }
    if (type === 'IDAT') idat.push(data);
    pos += 12 + len;
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) throw new Error(`unsupported png ct=${colorType} bd=${bitDepth}`);
  const bpp = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp; const out = Buffer.alloc(h * stride);
  let rp = 0;
  for (let y = 0; y < h; y += 1) {
    const filt = raw[rp]; rp += 1;
    for (let x = 0; x < stride; x += 1) {
      const rb = raw[rp + x];
      const a = x >= bpp ? out[y * stride + x - bpp] : 0;
      const b = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = (x >= bpp && y > 0) ? out[(y - 1) * stride + x - bpp] : 0;
      let v;
      if (filt === 0) v = rb;
      else if (filt === 1) v = rb + a;
      else if (filt === 2) v = rb + b;
      else if (filt === 3) v = rb + ((a + b) >> 1);
      else { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = rb + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      out[y * stride + x] = v & 0xff;
    }
    rp += stride;
  }
  return { w, h, bpp, px: out };
}
const relLum = (r, g, b) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

function boxStats(png, x0, y0, x1, y1) {
  const lums = [];
  for (let y = Math.max(0, y0); y < Math.min(png.h, y1); y += 1)
    for (let x = Math.max(0, x0); x < Math.min(png.w, x1); x += 1) {
      const i = (y * png.w + x) * png.bpp;
      lums.push(relLum(png.px[i], png.px[i + 1], png.px[i + 2]));
    }
  return lums;
}

// ---------- (1) desktop panel ----------
const pg = await browser.newPage();
await pg.setViewport({ width: 1280, height: 800, deviceScaleFactor: 2 });
await pg.goto(URL, { waitUntil: 'networkidle2' });
await sleep(2500);
await pg.evaluate(() => document.querySelector('.vend-codepanel').scrollIntoView({ block: 'center' }));
await sleep(500);
const geom = await pg.evaluate(() => {
  const rect = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  return {
    panel: rect(document.querySelector('.vend-codepanel')),
    label: rect(document.querySelector('.vend-codepanel-label')),
    keys: [...document.querySelectorAll('.vend-codepanel .vend-key')].map((e) => ({ t: e.textContent.trim(), ...rect(e), disabled: e.disabled })),
    panelZ: getComputedStyle(document.querySelector('.vend-codepanel')).zIndex,
    panelPos: getComputedStyle(document.querySelector('.vend-codepanel')).position,
  };
});
console.log('panel z/pos:', geom.panelZ, geom.panelPos);
const clip = { x: Math.floor(geom.panel.x - 4), y: Math.floor(geom.panel.y - 4), width: Math.ceil(geom.panel.w + 8), height: Math.ceil(geom.panel.h + 8) };
await pg.screenshot({ path: `${SHOTS}/desktop-codepanel-fixed.png`, clip });
// contrast: sample the LABEL box (viewport-relative, dsf=2 so scale coords x2, minus clip origin)
const png = decodePng(fs.readFileSync(`${SHOTS}/desktop-codepanel-fixed.png`));
const sc = 2;
const lx0 = Math.round((geom.label.x - clip.x) * sc), ly0 = Math.round((geom.label.y - clip.y) * sc);
const lx1 = lx0 + Math.round(geom.label.w * sc), ly1 = ly0 + Math.round(geom.label.h * sc);
const labelLums = boxStats(png, lx0, ly0, lx1, ly1);
// text = brightest decile median (gold glyphs), bg = darkest decile median
const sorted = [...labelLums].sort((a, b) => a - b);
const dark = median(sorted.slice(0, Math.floor(sorted.length * 0.3)));
const bright = median(sorted.slice(Math.floor(sorted.length * 0.9)));
console.log('label contrast (bright-decile vs dark-30pct, median-of-box):', contrast(bright, dark).toFixed(2) + ':1');
// key-face evenness: median luminance of the CENTER 40% box of each ENABLED key
const faces = [];
for (const k of geom.keys) {
  const cx0 = Math.round((k.x - clip.x + k.w * 0.3) * sc), cy0 = Math.round((k.y - clip.y + k.h * 0.55) * sc);
  const cx1 = Math.round((k.x - clip.x + k.w * 0.7) * sc), cy1 = Math.round((k.y - clip.y + k.h * 0.85) * sc);
  const m = median(boxStats(png, cx0, cy0, cx1, cy1));
  faces.push({ key: k.t, disabled: k.disabled, lum: +m.toFixed(5) });
}
console.log('key faces (lower-face median lum):', JSON.stringify(faces));
const enabled = faces.filter((f) => !f.disabled).map((f) => f.lum);
const dis = faces.filter((f) => f.disabled).map((f) => f.lum);
const spread = (a) => a.length ? (Math.max(...a) - Math.min(...a)).toFixed(5) : 'n/a';
console.log(`enabled-key lum spread: ${spread(enabled)} | disabled-key lum spread: ${spread(dis)}`);

// ---------- (3a) help modal stacks above panel ----------
await pg.evaluate(() => {
  const el = document.querySelector('[aria-label="How it works"]')
    || [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === '?');
  el?.click();
});
await sleep(600);
const helpCheck = await pg.evaluate(() => {
  // is the help modal topmost at the panel label's location?
  const label = document.querySelector('.vend-codepanel-label');
  const r = label.getBoundingClientRect();
  const midX = r.left + r.width / 2;
  const midY = r.top + r.height / 2;
  const top = document.elementFromPoint(midX, midY);
  const helpVisible = !![...document.querySelectorAll('[role="dialog"],.vend-help,[aria-modal="true"]')].find((e) => e.getBoundingClientRect().height > 0);
  return { helpVisible, topAtLabel: top ? top.tagName + '.' + (typeof top.className === 'string' ? top.className.split(' ')[0] : '') : 'offscreen' };
});
console.log('help stacking:', JSON.stringify(helpCheck));
await pg.screenshot({ path: `${SHOTS}/desktop-help-over-panel.png` });
await pg.keyboard.press('Escape');
await sleep(400);

// ---------- (3b) settled overlay above rail ----------
await pg.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => /CUTSCENE\s*·\s*ON/.test(e.textContent)); b?.click(); });
await sleep(300);
await pg.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => /^VEND\b/.test(e.textContent.trim())); b?.click(); });
for (let i = 0; i < 14; i += 1) { await sleep(500); if (await pg.evaluate(() => /NET\s/.test(document.body.textContent))) break; }
await sleep(500);
const settledCheck = await pg.evaluate(() => {
  const collect = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'COLLECT');
  if (!collect) return { settled: false };
  const r = collect.getBoundingClientRect();
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { settled: true, collectTopmost: top === collect || collect.contains(top) };
});
console.log('settled stacking (COLLECT hittable over rail):', JSON.stringify(settledCheck));
await pg.screenshot({ path: `${SHOTS}/desktop-settled-over-rail.png` });
await pg.close();

// ---------- (2) portrait no-gold settled ----------
async function portraitRun(w, h, name) {
  const p = await browser.newPage();
  await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true });
  await p.goto(URL, { waitUntil: 'networkidle2' });
  await sleep(2500);
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => /CUTSCENE\s*·\s*ON/.test(e.textContent)); b?.click(); });
  await sleep(300);
  let res = null;
  for (let round = 0; round < 12 && !res; round += 1) {
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => /^VEND\b/.test(e.textContent.trim())); b?.click(); });
    for (let i = 0; i < 14; i += 1) { await sleep(500); if (await p.evaluate(() => /NET\s/.test(document.body.textContent))) break; }
    await sleep(400);
    res = await p.evaluate(() => {
      if (!/no gold/.test(document.body.textContent)) return null; // need a NO-GOLD round
      // find the span wrapping the token
      const span = [...document.querySelectorAll('span')].find((e) => e.textContent.trim() === 'no gold' && e.childElementCount === 0);
      if (!span) return { found: false };
      const rects = span.getClientRects();
      const r = span.getBoundingClientRect();
      const card = span.closest('div[style*="position"]') || span.parentElement;
      let overflow = false;
      let el = span;
      while (el && el !== document.body) { if (el.scrollWidth > el.clientWidth + 1) { overflow = true; break; } el = el.parentElement; }
      return {
        found: true, lineCount: rects.length, tokenW: Math.round(r.width),
        whiteSpace: getComputedStyle(span).whiteSpace,
        overflowAncestor: overflow ? (el.className || el.tagName) : null,
        docOverflowX: document.documentElement.scrollWidth > innerWidth,
      };
    });
    if (!res) { await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'COLLECT'); b?.click(); }); await sleep(700); }
  }
  console.log(`portrait ${name} no-gold token:`, JSON.stringify(res));
  await p.screenshot({ path: `${SHOTS}/portrait-${name}-settled-nogold.png` });
  await p.close();
}
await portraitRun(390, 844, '390x844');
await portraitRun(360, 740, '360x740');

await browser.close();
console.log('DONE');

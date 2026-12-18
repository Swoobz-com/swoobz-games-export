/* node vstrip.mjs <after|before> <desktop|phone> <def|env> <spec.json> <outdir> */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const HERE = dirname(fileURLToPath(import.meta.url));
const LIB = readFileSync(join(HERE, 'vlib.js'), 'utf8');
const SLIB = readFileSync(join(HERE, 'vstrip-lib.js'), 'utf8');
const PORTS = { after: 5474, before: 5475, pre: 5476 };
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const [, , build, vp, envS, specFile, outDir] = process.argv;
const specs = JSON.parse(readFileSync(specFile, 'utf8'));
mkdirSync(outDir, { recursive: true });
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 1800000, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const page = await browser.newPage();
await page.evaluateOnNewDocument(LIB);
await page.setViewport(VP[vp]);
await page.goto('http://127.0.0.1:' + PORTS[build] + '/boardxl.html' + (envS === 'env' ? '?env=new' : ''), { waitUntil: 'networkidle0' });
await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 90000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
if (envS === 'env') await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
await page.evaluate(() => window.__V.install());
await page.evaluate(SLIB);
const bySeed = new Map();
for (const s of specs) { if (!bySeed.has(s.seed)) bySeed.set(s.seed, []); bySeed.get(s.seed).push(s); }
const sheetPage = await browser.newPage();
async function sheet(fr, labels, cols, pw, ph, rows) {
  return sheetPage.evaluate(async (fr, labels, cols, pw, ph, rows) => {
    const c = document.createElement('canvas'); c.width = cols * pw; c.height = rows * (ph + 14);
    const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < fr.length; i++) {
      const im = new Image(); await new Promise((r) => { im.onload = r; im.src = fr[i].url; });
      const cx = (i % cols) * pw, cy = Math.floor(i / cols) * (ph + 14);
      x.drawImage(im, cx, cy + 14); x.strokeStyle = '#444'; x.strokeRect(cx + 0.5, cy + 14.5, pw - 1, ph - 1);
      x.fillStyle = '#fff'; x.font = '11px monospace'; x.fillText(labels[i], cx + 3, cy + 11);
    }
    return c.toDataURL('image/png');
  }, fr, labels, cols, pw, ph, rows);
}
for (const [seed, ss] of bySeed) {
  const out = await page.evaluate((seed, ss) => window.__V.runStrip(seed, 16.667, ss), seed, ss);
  for (let j = 0; j < ss.length; j++) {
    const s = ss[j], fr = out[j], cols = s.cols || 6, pw = Math.round(s.w * (s.sc || 1)), ph = Math.round(s.h * (s.sc || 1)), rows = Math.ceil(fr.length / cols);
    const labels = fr.map((t) => 'k' + t.k + ' ' + (t.clk - fr[0].clk).toFixed(0) + 'ms' + (t.tik && t.tik.sk !== null ? ' S' : t.tik ? ' C' : '') + (t.H ? ' ' + t.H.stage + ' t' + Math.round(t.H.t) : ''));
    const png = await sheet(fr, labels, cols, pw, ph, rows);
    writeFileSync(join(outDir, s.name + '.png'), Buffer.from(png.split(',')[1], 'base64'));
    writeFileSync(join(outDir, s.name + '.json'), JSON.stringify({ spec: s, frames: fr.map((t) => ({ k: t.k, clk: t.clk, ph: t.ph, tik: t.tik, H: t.H })) }));
    console.log(s.name, fr.length, 'frames', (pw * cols) + 'x' + (rows * (ph + 14)));
  }
}
await browser.close();

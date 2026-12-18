import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const LIB = readFileSync(new URL('./vlib.js', import.meta.url), 'utf8');
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.evaluateOnNewDocument(LIB);
await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
await page.goto('http://127.0.0.1:5851/boardxl.html', { waitUntil: 'networkidle0' });
await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
await page.evaluate(() => window.__V.install());
const r = await page.evaluate(async () => { const V = window.__V; await V.runSynthetic(11, 16.667, 400, 0); const pl = V.P.__play(); const o = {};
  for (const k of Object.keys(pl)) { const v = pl[k]; o[k] = v === null ? 'null' : Array.isArray(v) ? 'arr' + v.length : (v && v.constructor ? v.constructor.name : typeof v) + (typeof v === 'number' || typeof v === 'boolean' ? '=' + v : ''); }
  const st = V.P.roundState(); const so = {}; for (const k of Object.keys(st)) so[k] = typeof st[k] === 'object' ? 'obj' : typeof st[k] + ':' + String(st[k]).slice(0, 14);
  return { play: o, st: so, em: V.P.eatenMask().constructor.name + V.P.eatenMask().length }; });
console.log(JSON.stringify(r, null, 0));
await browser.close();

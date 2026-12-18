// r3d: canvas pixels at rest, with vs without the warm-up. node pix.mjs <port> <env0|1> <pinAfterMs> <tag>
// Pins every clock (play, drift, env) at fixed values, then forces K repaints (each runs one warm slice
// while the warm is active) and hashes the full canvas after each. Writes ../data/pix_<tag>.json.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const [port, env, after, tag] = process.argv.slice(2);
const K = +(process.env.K || 12);
const OUT = new URL('../data/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const p = await b.newPage();
await p.evaluateOnNewDocument(() => { window.__wd = 0; const C = CanvasRenderingContext2D.prototype;
  for (const op of ['fill', 'drawImage', 'stroke', 'fillRect']) { const f = C[op]; C[op] = function () { if ((new Error().stack || '').indexOf('warmSlice') >= 0) window.__wd++; return f.apply(this, arguments); }; } });
await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
await p.goto(`http://127.0.0.1:${port}/boardxl.html${env === '1' ? '?env=new' : ''}`, { waitUntil: 'networkidle0' });
await p.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000, polling: 50 });
const tA = await p.evaluate(() => performance.now());
if (after === 'warm') await p.waitForFunction('window.__wd > 0', { timeout: 60000, polling: 'raf' });
else await p.waitForFunction((t) => performance.now() > t, { timeout: 60000, polling: 50 }, tA + +after);
const raf2 = () => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
await p.evaluate(() => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__pinClock(5000); window.pinDrift(0); if (window.__envPin) window.__envPin(0); });
const hashes = [];
for (let k = 0; k < K; k++) {
  await p.evaluate(() => { window.SwoobahXLPlay.__pinClock(5000); window.pinDrift(0); });
  await raf2();
  const px = await p.evaluate((last) => { const c = document.querySelector('canvas'); const g = c.getContext('2d');
    const u = new Uint32Array(g.getImageData(0, 0, c.width, c.height).data.buffer); let h = 2166136261;
    for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0;
    return { h: c.width + 'x' + c.height + ':' + h.toString(16), png: last ? c.toDataURL('image/png') : null }; }, k === K - 1);
  hashes.push(px.h + ' w' + (await p.evaluate(() => { const n = window.__wd; window.__wd = 0; return n; })));
  if (px.png) fs.writeFileSync(OUT + `pix_${tag}.png`, Buffer.from(px.png.split(',')[1], 'base64'));
}
fs.writeFileSync(OUT + `pix_${tag}.json`, JSON.stringify({ tag, port, env, after: +after, hashes }));
console.log(tag, JSON.stringify(hashes));
await b.close();

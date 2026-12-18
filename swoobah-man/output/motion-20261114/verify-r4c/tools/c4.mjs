/* c4.mjs: board scale and box, CA (5494) vs BASE (5496), 1280x720 and 1920x1080, default and ?env=new.
 * Real timers, drift pinned to 0, one repaint; reads B.view (x, y, scale, w, h), canvas size, the canvas rect and the rect of every element with an id. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const X = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const b = await puppeteer.launch({ executablePath: X, headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const res = {};
async function one(port, pg, w, h) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await p.goto('http://127.0.0.1:' + port + '/boardxl.html' + (pg === 'env' ? '?env=new' : ''), { waitUntil: 'networkidle0' });
  const wf = (q) => p.waitForFunction(q, { timeout: 90000, polling: 100 });
  await wf('window.BOARD_XL_READY===true&&window.SwoobahXLPlay.__artReady().all===true');
  if (pg === 'env') await wf('window.__envReady&&window.__envReady()');
  await new Promise((r) => setTimeout(r, 1800));
  const r = await p.evaluate(() => { window.pinDrift(0); window.SwoobahXLPlay.repaint(); window.SwoobahXLPlay.repaint();
    const B = window.SwoobahBoardXL, v = B.view, c = document.getElementById('screen'), q = c.getBoundingClientRect(), boxes = {};
    document.querySelectorAll('[id]').forEach((e) => { const k = e.getBoundingClientRect(); boxes[e.id] = [k.x, k.y, k.width, k.height].map((n) => Math.round(n * 100) / 100); });
    return { view: [v.x, v.y, v.scale, v.w, v.h], canvas: [c.width, c.height], rect: [q.x, q.y, q.width, q.height], boxes, vp: [innerWidth, innerHeight] }; });
  await p.close(); return r;
}
for (const [w, h] of [[1280, 720], [1920, 1080]]) for (const pg of ['def', 'env']) {
  const a = await one(5494, pg, w, h), bb = await one(5496, pg, w, h), key = `${pg}-${w}x${h}`;
  const eq = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const diffBoxes = Object.keys({ ...a.boxes, ...bb.boxes }).filter((k) => !eq(a.boxes[k], bb.boxes[k]));
  res[key] = { ca: a, base: bb };
  console.log(key, 'view CA', JSON.stringify(a.view), 'BASE', JSON.stringify(bb.view), 'view equal', eq(a.view, bb.view), '| canvas', JSON.stringify(a.canvas), JSON.stringify(bb.canvas), eq(a.canvas, bb.canvas), '| rect equal', eq(a.rect, bb.rect), JSON.stringify(a.rect),
    '| element boxes differing (id: CA vs BASE):', diffBoxes.map((k) => k + ' ' + JSON.stringify(a.boxes[k]) + ' vs ' + JSON.stringify(bb.boxes[k])).join(' ; ') || 'none');
}
fs.writeFileSync(new URL('../data/c4.json', import.meta.url), JSON.stringify(res));
await b.close();

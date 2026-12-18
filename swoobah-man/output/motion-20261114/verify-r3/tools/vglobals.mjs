/* node vglobals.mjs : window-global keys, before vs after, both pages; all request URLs; eval/Function use in the three changed files */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
const PORTS = { after: 5881, before: 5883 };
const res = {};
for (const build of ['before', 'after']) for (const env of ['def', 'env']) {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage(); const urls = []; const errs = [];
  page.on('request', (r) => urls.push(r.url())); page.on('pageerror', (e) => errs.push(String(e)));
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:' + PORTS[build] + '/boardxl.html' + (env === 'env' ? '?env=new' : ''), { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 90000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
  const keys = await page.evaluate(() => Object.getOwnPropertyNames(window).filter((k) => { try { return !(k in Object.getPrototypeOf(window)) || true; } catch (e) { return true; } }));
  const ns = await page.evaluate(() => ({ play: Object.keys(window.SwoobahXLPlay), board: Object.keys(window.SwoobahBoardXL), round: Object.keys(window.SwoobahXLRound || {}) }));
  res[build + '-' + env] = { ns, keys: keys.sort(), nreq: urls.length, nonlocal: urls.filter((u) => u.indexOf('http://127.0.0.1:' + PORTS[build]) !== 0 && u.indexOf('data:') !== 0 && u.indexOf('blob:') !== 0), errs };
  await browser.close();
}
for (const env of ['def', 'env']) {
  const b = new Set(res['before-' + env].keys), a = new Set(res['after-' + env].keys);
  console.log(env, 'keys before', b.size, 'after', a.size, 'added', [...a].filter((k) => !b.has(k)), 'removed', [...b].filter((k) => !a.has(k)),
    'requests before/after', res['before-' + env].nreq, res['after-' + env].nreq, 'nonlocal', res['after-' + env].nonlocal, 'errs', res['after-' + env].errs);
}
for (const n of ['play', 'board', 'round']) console.log('namespace', n, 'added', res['after-def'].ns[n].filter((k) => !res['before-def'].ns[n].includes(k)), 'removed', res['before-def'].ns[n].filter((k) => !res['after-def'].ns[n].includes(k)));
writeFileSync(process.argv[2] || '../data/globals.json', JSON.stringify(res));

/* r4e E3 layout probe. node probe_layout.mjs <port> <tag>
 * Per page (def, env) x viewport: board view (drift pinned to 0), canvas size, HUD boxes, SOUND switch state
 * at DOMContentLoaded and after load, keyboard reach (Tab order) and hit box. Writes ../data/layout_<tag>.json */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const HERE = dirname(fileURLToPath(import.meta.url));
const [, , PORT, TAG] = process.argv;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const VPS = {
  d1280: { width: 1280, height: 720, deviceScaleFactor: 1 },
  d1920: { width: 1920, height: 1080, deviceScaleFactor: 1 },
  p390: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  p360: { width: 360, height: 640, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};
const SEL = ['header', 'footer', '.hud', '#grp-money', '#grp-legend', '.bet', '.bet .legend', '#bet-down', '#bet-amt', '#bet-up',
  '#go', '#helpbtn', '#sfxbtn', '#stage', '#screen', '#pad', '#banner'];
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const out = {};
for (const pg of ['def', 'env']) for (const vk of Object.keys(VPS)) {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.evaluateOnNewDocument(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const b = document.getElementById('sfxbtn'); if (!b) { window.__dcl = null; return; }
      const cs = getComputedStyle(b); b.focus();
      window.__dcl = { hidden: b.hidden, vis: cs.visibility, focus: document.activeElement === b };
      b.blur();
    });
  });
  await page.setViewport(VPS[vk]);
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html' + (pg === 'env' ? '?env=new' : ''), { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 90000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
  if (pg === 'env') await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
  const hasBtn = await page.evaluate(() => !!document.getElementById('sfxbtn'));
  if (hasBtn) await page.waitForFunction('!document.getElementById("sfxbtn").hidden', { timeout: 30000 }).catch(() => {});
  await page.evaluate(() => { window.pinDrift(0); });
  await new Promise((r) => setTimeout(r, 300));
  const r = await page.evaluate((SEL) => {
    const B = window.SwoobahBoardXL, v = B.view, c = document.getElementById('screen');
    const box = (e) => { const q = e.getBoundingClientRect(); return [q.x, q.y, q.width, q.height].map((n) => Math.round(n * 100) / 100); };
    const boxes = {};
    for (const s of SEL) { const e = document.querySelector(s); boxes[s] = e ? box(e) : null; }
    document.querySelectorAll('.hud .cell').forEach((e, i) => { boxes['cell' + i] = box(e); });
    const b = document.getElementById('sfxbtn');
    let sfx = null;
    if (b) { const cs = getComputedStyle(b); b.focus(); sfx = { hidden: b.hidden, vis: cs.visibility, disp: cs.display, pos: cs.position, focus: document.activeElement === b, h: b.getBoundingClientRect().height, w: b.getBoundingClientRect().width }; b.blur(); }
    return { view: { x: v.x, y: v.y, scale: v.scale, w: v.w, h: v.h }, canvas: [c.width, c.height], boxes, sfx, portrait: window.SwoobahXLMobile.active() };
  }, SEL);
  /* keyboard reach: focus PLAY, Tab up to 12 times, record the ids reached */
  if (hasBtn) {
    await page.focus('#go');
    const seen = [];
    for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); seen.push(await page.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.tagName))); if (seen[seen.length - 1] === 'sfxbtn') break; }
    r.tabFromGo = seen;
  }
  r.dcl = await page.evaluate(() => window.__dcl);
  r.errs = errs;
  out[pg + '-' + vk] = r;
  console.log(pg, vk, 'scale', r.view.scale, 'x', r.view.x, 'y', r.view.y, 'canvas', r.canvas.join('x'), 'sfx', JSON.stringify(r.sfx), 'dcl', JSON.stringify(r.dcl), 'tab', JSON.stringify(r.tabFromGo || null), 'legend', JSON.stringify(r.boxes['.bet .legend']), 'bet', JSON.stringify(r.boxes['.bet']), 'errs', errs.length);
  await page.close();
}
writeFileSync(join(HERE, '..', 'data', 'layout_' + TAG + '.json'), JSON.stringify(out, null, 1));
await browser.close();

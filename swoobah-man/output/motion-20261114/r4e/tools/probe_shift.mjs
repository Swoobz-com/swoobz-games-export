/* r4e E3: layout shift when the SOUND switch appears. node probe_shift.mjs <port>
 * Per page x viewport: every HUD box + the board view with the switch shown, then hidden (as before load), then shown. */
import puppeteer from 'puppeteer-core';
const [, , PORT] = process.argv;
const VPS = { d1280: { width: 1280, height: 720 }, d1920: { width: 1920, height: 1080 }, p390: { width: 390, height: 844, isMobile: true, hasTouch: true }, p360: { width: 360, height: 640, isMobile: true, hasTouch: true } };
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
for (const pg of ['def', 'env']) for (const vk of Object.keys(VPS)) {
  const p = await b.newPage(); await p.setViewport({ deviceScaleFactor: 1, ...VPS[vk] });
  await p.goto('http://127.0.0.1:' + PORT + '/boardxl.html' + (pg === 'env' ? '?env=new' : ''), { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_XL_READY===true && !document.getElementById("sfxbtn").hidden', { timeout: 90000 });
  const r = await p.evaluate(() => {
    window.pinDrift(0);
    const sel = [...document.querySelectorAll('header, footer, .hud, .grp, .bet, .bet > *, .hud .cell, #stage, #screen, #pad, #pad .k, #banner')];
    const snap = () => JSON.stringify(sel.map((e) => { const q = e.getBoundingClientRect(); return [q.x, q.y, q.width, q.height]; })) + JSON.stringify([window.SwoobahBoardXL.view.scale, window.SwoobahBoardXL.view.x]);
    const btn = document.getElementById('sfxbtn');
    const a = snap(); btn.hidden = true; const h = snap(); const vis = getComputedStyle(btn).visibility; btn.hidden = false; const c = snap();
    return { boxes: sel.length, shownVsHidden: a === h, shownAgain: a === c, hiddenVisibility: vis };
  });
  console.log(pg, vk, JSON.stringify(r));
  await p.close();
}
await b.close();

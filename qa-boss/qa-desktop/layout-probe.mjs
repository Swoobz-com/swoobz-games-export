// IN-FIGHT layout audit during the 'picking' phase (the state the earlier sweep could not measure,
// because it sampled after the receipt overlay was up). Measures every visible fixed UI box, reports
// non-nesting overlaps, off-viewport boxes and document overflow. READ-ONLY.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const BASE = 'http://localhost:5362';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function clickText(page, sel, txt) {
  const h = await page.evaluateHandle((sel, txt) => [...document.querySelectorAll(sel)]
    .find((e) => (e.textContent || '').toUpperCase().includes(txt.toUpperCase())) || null, sel, txt);
  const el = h.asElement(); if (!el) throw new Error('no ' + txt);
  const b = await el.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
async function clickAria(page, aria) {
  const h = await page.evaluateHandle((a) => document.querySelector('button.fr-select-tile[aria-label="' + a + '"]'), aria);
  const el = h.asElement(); if (!el) throw new Error('no tile ' + aria);
  const b = await el.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
const AUDIT = () => {
  const sels = ['.fr-stage', '.fr-hud', '.fr-nameplate-p1', '.fr-nameplate-p2', '.fr-pickbar', '.fr-picks',
    '.fr-legend', '.fr-portrait', '.fr-fighter', '.fr-banner', '.fr-shotclock', '.fr-fx-layer'];
  const boxes = [];
  for (const s of sels) for (const e of document.querySelectorAll(s)) {
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    if (getComputedStyle(e).visibility === 'hidden' || Number(getComputedStyle(e).opacity) === 0) continue;
    boxes.push({ s, e, x: r.x, y: r.y, w: r.width, h: r.height });
  }
  const ov = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ix > 2 && iy > 2) ov.push({ a: a.s, b: b.s, ix: Math.round(ix), iy: Math.round(iy) });
  }
  return {
    boxes: boxes.map((b) => ({ s: b.s, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) })),
    overlaps: ov,
    offViewport: boxes.filter((b) => b.x < -1 || b.y < -1 || b.x + b.w > innerWidth + 1 || b.y + b.h > innerHeight + 1)
      .map((b) => ({ s: b.s, x: Math.round(b.x), y: Math.round(b.y), r: Math.round(b.x + b.w), bot: Math.round(b.y + b.h) })),
    docOverflowX: document.documentElement.scrollWidth > innerWidth,
    docOverflowY: document.documentElement.scrollHeight > innerHeight,
    scroll: { w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight },
  };
};
(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false,
    args: ['--window-size=1980,1140', '--mute-audio', '--autoplay-policy=no-user-gesture-required'], defaultViewport: null,
  });
  for (const vp of [{ w: 1440, h: 900, tag: '1440x900' }, { w: 1920, h: 1080, tag: '1920x1080' }]) {
    for (const f of ['GARGOYLE SPEAR', 'LICH SCYTHE', 'ONI TETSUBO']) {
      const page = await browser.newPage();
      await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1 });
      await page.goto(BASE + '/?dev=1', { waitUntil: 'networkidle2' });
      await page.evaluate(() => localStorage.clear());
      await page.goto(BASE + '/?dev=1', { waitUntil: 'networkidle2' });
      await sleep(1100);
      await clickText(page, 'button', 'PRESS TO BEGIN'); await sleep(900);
      await clickText(page, 'button.fr-plaque', 'BRUTE'); await sleep(1300);
      await clickAria(page, f); await sleep(900);
      await clickText(page, 'button.fr-select-confirm', 'CONFIRM'); await sleep(900);
      await clickText(page, 'button', '+ FIGHT');
      // wait for the pickbar (the 'picking' phase)
      let ok = false;
      for (let i = 0; i < 40; i++) { if (await page.$('.fr-pickbar')) { ok = true; break; } await sleep(500); }
      await sleep(400);
      const a = ok ? await page.evaluate(AUDIT) : { note: 'pickbar never appeared' };
      console.log('=== ' + f + ' @' + vp.tag + '  (phase=picking, reached=' + ok + ')');
      console.log('  docOverflowX=' + a.docOverflowX + ' docOverflowY=' + a.docOverflowY + ' ' + JSON.stringify(a.scroll));
      console.log('  offViewport: ' + JSON.stringify(a.offViewport));
      console.log('  overlaps   : ' + JSON.stringify(a.overlaps));
      console.log('  boxes      : ' + JSON.stringify(a.boxes));
      await page.screenshot({ path: join(HERE, `layout-${f.split(' ')[0].toLowerCase()}-${vp.tag}-picking.png`) });
      await page.close();
    }
  }
  await browser.close();
})();

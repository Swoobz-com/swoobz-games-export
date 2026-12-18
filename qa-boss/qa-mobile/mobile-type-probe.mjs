// Supplementary mobile probe #3: COMPUTED FONT SIZE per screen. Every type size in this build is
// calc(var(--sh) * N) and --sh is stage-height/100. At mobile portrait the fixed-aspect .fr-stage
// collapses to ~215-225 CSS px tall, so --sh ~ 2.1-2.2px and every label shrinks with it.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'http://localhost:5361/?dev=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DEVICES = [{ key: 'pixel7', w: 412, h: 915, dsf: 2.625 }, { key: 'iphone14pro', w: 393, h: 852, dsf: 3 }];

const typeProbe = (page, name) => page.evaluate((name) => {
  const rows = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('.fr-stage *')) {
    const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!t || t.length > 40) continue;
    if (el.children.length > 0) continue; // leaf text nodes only
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : el.tagName;
    const key = cls + '|' + t.slice(0, 14);
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ sel: cls, text: t.slice(0, 24), fontPx: +parseFloat(cs.fontSize).toFixed(2) });
  }
  rows.sort((a, b) => a.fontPx - b.fontPx);
  const sh = getComputedStyle(document.querySelector('.fr-stage')).getPropertyValue('--sh').trim();
  return { screen: name, sh, under9px: rows.filter((r) => r.fontPx < 9).length, total: rows.length, rows };
}, name);

const tapText = async (page, sel, text) => {
  const i = await page.evaluate((sel, text) => {
    const el = [...document.querySelectorAll(sel)].find((e) => (e.textContent || '').toUpperCase().includes(text.toUpperCase()));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, sel, text);
  if (!i) throw new Error('no ' + sel + '/' + text);
  await page.touchscreen.tap(i.x, i.y);
};

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  for (const d of DEVICES) {
    const page = await browser.newPage();
    await page.setViewport({ width: d.w, height: d.h, deviceScaleFactor: d.dsf, isMobile: true, hasTouch: true });
    await page.goto(URL, { waitUntil: 'networkidle2' });
    await page.evaluate(() => localStorage.clear());
    await page.goto(URL, { waitUntil: 'networkidle2' });
    await sleep(1500);
    console.log(`\n#### ${d.key} ${d.w}x${d.h}`);
    console.log('TITLE ' + JSON.stringify(await typeProbe(page, 'title')));
    await tapText(page, '.fr-overlay', 'PRESS TO BEGIN'); await sleep(900);
    console.log('MODE ' + JSON.stringify(await typeProbe(page, 'mode')));
    await tapText(page, 'button.fr-plaque', 'BRUTE'); await sleep(1600);
    console.log('SELECT ' + JSON.stringify(await typeProbe(page, 'charSelect')));
    await tapText(page, 'button.fr-select-confirm', 'CONFIRM'); await sleep(1300);
    await tapText(page, 'button', '+ FIGHT'); await sleep(7000);
    console.log('FIGHT ' + JSON.stringify(await typeProbe(page, 'fight')));
    await page.close();
  }
  await browser.close();
})();

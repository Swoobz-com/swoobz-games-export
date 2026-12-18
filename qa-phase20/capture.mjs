// autisk phase-20 silhouette-tease capture. Judge-only; server already on :5340 (do NOT start/kill).
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, resolve, join } from 'path';
import { mkdirSync } from 'fs';

const HERE = dirname(fileURLToPath(import.meta.url));
// puppeteer-core resolves from the PARENT export dir's node_modules (memory L-env).
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = 'http://localhost:5340/?dev=1';
const OUT = join(HERE, 'shots');
mkdirSync(OUT, { recursive: true });

const PASSES = [
  { tag: 'a', w: 1600, h: 900, dsf: 1.25 },
  { tag: 'b', w: 1280, h: 720, dsf: 1 },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickByText(page, sel, text) {
  const handle = await page.evaluateHandle((sel, text) => {
    const els = [...document.querySelectorAll(sel)];
    return els.find((e) => (e.textContent || '').toUpperCase().includes(text.toUpperCase())) || null;
  }, sel, text);
  const el = handle.asElement();
  if (!el) throw new Error(`no ${sel} containing "${text}"`);
  await el.click();
  return el;
}

async function run() {
  for (const p of PASSES) {
    for (let s = 0; s <= 9; s++) {
      // fresh browser per state => clean localStorage, no reset needed.
      const browser = await puppeteer.launch({
        executablePath: CHROME,
        headless: 'new',
        args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox', `--window-size=${p.w},${p.h}`],
        defaultViewport: { width: p.w, height: p.h, deviceScaleFactor: p.dsf },
      });
      try {
        const page = await browser.newPage();
        await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 });
        await sleep(400);
        // title screen -> mode select
        await clickByText(page, '.fr-overlay', 'STANDOFF').catch(async () => {
          // fallback: click the overlay itself
          await page.click('.fr-overlay');
        });
        await sleep(400);
        // mode -> conquest map
        await clickByText(page, 'button', 'CONQUEST');
        await page.waitForSelector('.fr-map-node', { timeout: 10000 });
        await sleep(500);
        // conquer s nodes
        for (let i = 0; i < s; i++) {
          await clickByText(page, 'button', 'CONQUER NEXT');
          await sleep(150);
        }
        await sleep(800);
        await page.waitForSelector('.fr-map-frontier', { timeout: 8000 }).catch(() => {});
        const base = `s${s}-${p.tag}-${p.w}x${p.h}`;
        // full map
        await page.screenshot({ path: join(OUT, `${base}-full.png`) });
        // crop around frontier node + its silhouette (union rects, padded, clamped)
        const clip = await page.evaluate(() => {
          const fr = document.querySelector('.fr-map-frontier');
          if (!fr) return null;
          const rects = [fr.getBoundingClientRect()];
          const sil = fr.querySelector('.fr-map-sil');
          if (sil) rects.push(sil.getBoundingClientRect());
          let l = Math.min(...rects.map(r => r.left));
          let t = Math.min(...rects.map(r => r.top));
          let rt = Math.max(...rects.map(r => r.right));
          let b = Math.max(...rects.map(r => r.bottom));
          const cx = (l + rt) / 2, cy = (t + b) / 2;
          const W = Math.max(560, rt - l + 120), H = Math.max(460, b - t + 100);
          let x = Math.round(cx - W / 2), y = Math.round(cy - H / 2);
          let w = Math.round(W), h = Math.round(H);
          x = Math.max(0, x); y = Math.max(0, y);
          w = Math.min(w, window.innerWidth - x); h = Math.min(h, window.innerHeight - y);
          return { x, y, width: w, height: h };
        });
        if (clip && clip.width > 10 && clip.height > 10) {
          await page.screenshot({ path: join(OUT, `${base}-crop.png`), clip });
        }
        // dump frontier enemy id + rects for the report
        const meta = await page.evaluate(() => {
          const fr = document.querySelector('.fr-map-frontier');
          if (!fr) return null;
          const sil = fr.querySelector('.fr-map-sil');
          const lbl = fr.querySelector('.fr-map-label');
          return {
            aria: fr.getAttribute('aria-label'),
            silSrc: sil ? sil.getAttribute('src') : null,
            silRect: sil ? sil.getBoundingClientRect() : null,
            label: lbl ? (lbl.textContent || '').trim() : null,
            discRect: fr.getBoundingClientRect(),
          };
        });
        console.log(JSON.stringify({ pass: p.tag, state: s, meta }));
      } catch (e) {
        console.log(JSON.stringify({ pass: p.tag, state: s, error: String(e) }));
      } finally {
        await browser.close();
      }
    }
  }
  console.log('DONE');
}
run().catch((e) => { console.error(e); process.exit(1); });

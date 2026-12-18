// verotty N3 probe lib (own code; shared knowledge only: puppeteer-core via the export root, local Chrome).
import { createRequire } from 'node:module';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
export const here = dirname(fileURLToPath(import.meta.url));
export const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
export const BASE = process.env.BASE || 'http://127.0.0.1:5437/';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const VPS = {
  iphone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ins: { top: 59, bottom: 34, left: 0, right: 0 } },
  'iphone-764': { width: 390, height: 764, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ins: { top: 59, bottom: 34, left: 0, right: 0 } },
  'iphone-375x664': { width: 375, height: 664, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  pixel7: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  d1440: { width: 1440, height: 900, deviceScaleFactor: 1 },
  d1920: { width: 1920, height: 1080, deviceScaleFactor: 1 },
};
export async function launch() {
  return puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 600000,
    userDataDir: await mkdtemp(join(tmpdir(), 'vn3-')), args: ['--no-sandbox'] });
}
export async function open(browser, vp, q = '', { rm = false, errors = [] } = {}) {
  const page = await browser.newPage(); const v = VPS[vp];
  await page.setViewport({ width: v.width, height: v.height, deviceScaleFactor: v.deviceScaleFactor, isMobile: !!v.isMobile, hasTouch: !!v.hasTouch });
  if (v.ins) { const cdp = await page.createCDPSession(); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: v.ins }); }
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: rm ? 'reduce' : 'no-preference' }]);
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch { /* none */ } });
  page.on('pageerror', e => errors.push('pageerror ' + String(e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') errors.push('console ' + m.text().slice(0, 200)); });
  page.on('requestfailed', r => errors.push('reqfail ' + r.url().slice(0, 100)));
  const qs = new URLSearchParams(q.replace(/^[?]/, '')); if (!qs.has('look')) qs.set('look', 'n');
  await page.goto(BASE + '?' + qs.toString(), { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__v2 && window.__lkn && document.fonts.status === 'loaded', { timeout: 30000 }); await sleep(1600);
  return page;
}
export const R = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height, cx: (b.left + b.right) / 2, cy: (b.top + b.bottom) / 2 }; }, sel);
export async function press(page, sel) { const b = await R(page, sel); if (!b) throw new Error('no ' + sel); const v = page.viewport(); if (v.hasTouch) await page.touchscreen.tap(b.cx, b.cy); else await page.mouse.click(b.cx, b.cy); await sleep(140); }
export async function pick(page, ns) { for (const n of ns) { await press(page, '#board .cell[data-n="' + n + '"]'); await sleep(80); } }
export const out = async (name, obj) => { await mkdir(join(here, 'json'), { recursive: true }); await writeFile(join(here, 'json', name), JSON.stringify(obj, null, 1)); };
export const shot = async (page, name) => { await mkdir(join(here, 'shots'), { recursive: true }); await page.screenshot({ path: join(here, 'shots', name) }); };
export const rnd = x => Math.round(x * 10) / 10;

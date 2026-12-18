/* verify-r4d shared helpers. READ-ONLY on the game. One browser per case (fresh profile = empty localStorage). */
import pp from 'puppeteer-core';
import fs from 'node:fs';
import { INSTALL } from '../../alive/lib.mjs';
export { INSTALL };
export const T = new URL('.', import.meta.url);
export const rd = (f) => fs.readFileSync(new URL(f, T), 'utf8');
export const DATA = new URL('../data/' + (process.env.TAG ? process.env.TAG + '/' : ''), T).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(DATA, { recursive: true });
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const VPS = {
  p390: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  p360: { width: 360, height: 640, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  p320: { width: 320, height: 568, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  p375: { width: 375, height: 667, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  d1024: { width: 1024, height: 600, deviceScaleFactor: 1 },
  d1280: { width: 1280, height: 720, deviceScaleFactor: 1 },
  d1920: { width: 1920, height: 1080, deviceScaleFactor: 1 },
};
export async function launch() {
  return pp.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 900000,
    args: ['--no-sandbox', '--force-device-scale-factor=1', '--autoplay-policy=user-gesture-required'] });
}
/* o: port(5494 CA|5496 BASE) pre('' or '/blk') env vp virtual stored(null|'0'|'1') block(null|'methods'|'accessor') rm freeze noWait */
export async function open(b, o = {}) {
  if (o.pre === undefined && process.env.PRE) o.pre = process.env.PRE;
  if (!o.mut && process.env.MUTFILE) o.mut = fs.readFileSync(process.env.MUTFILE, 'utf8');
  const p = await b.newPage();
  p.__errs = []; p.__msgs = []; p.__fail = [];
  p.on('pageerror', (e) => p.__errs.push('pageerror: ' + String(e && e.stack || e).slice(0, 300)));
  p.on('console', (m) => p.__msgs.push([m.type(), m.text().slice(0, 240), (m.location() || {}).url || '']));
  p.on('requestfailed', (r) => p.__fail.push(r.url()));
  if (o.stored !== undefined && o.stored !== null) await p.evaluateOnNewDocument((s) => { try { localStorage.setItem('swoobah.sfx', s); } catch (e) {} }, o.stored);
  if (o.block === 'methods') await p.evaluateOnNewDocument(() => { const f = function () { throw new DOMException('blocked', 'SecurityError'); }; Storage.prototype.getItem = f; Storage.prototype.setItem = f; Storage.prototype.removeItem = f; });
  if (o.block === 'accessor') await p.evaluateOnNewDocument(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); }, configurable: true }); });
  if (o.virtual) await p.evaluateOnNewDocument(rd('vc.js'));
  if (o.seed) await p.evaluateOnNewDocument(rd('seed.js'));
  await p.evaluateOnNewDocument(rd('p2.js'));
  if (o.init) await p.evaluateOnNewDocument(o.init);
  if (o.mut) { await p.setRequestInterception(true); p.on('request', (r) => { if (/\/js\/xlsfx\.js/.test(r.url())) r.respond({ status: 200, contentType: 'text/javascript', body: o.mut }); else r.continue(); }); }
  if (o.freeze) await p.evaluateOnNewDocument(() => document.addEventListener('DOMContentLoaded', () => window.__freeze()));
  if (o.rm) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.setViewport(VPS[o.vp || 'd1280']);
  await p.goto(`http://127.0.0.1:${o.port || 5494}${o.pre || ''}/boardxl.html${o.env ? '?env=new' : ''}`, { waitUntil: 'networkidle0' });
  if (o.noWait) return p;
  const w = (s) => p.waitForFunction(s, { timeout: 90000, polling: 100 });
  await w('window.BOARD_XL_READY===true&&SwoobahXLPlay.__artReady().all===true');
  if (o.env) await w('__envReady()');
  if (o.port !== 5496 && !(o.pre === '/blk')) await w('window.SwoobahXLSfx&&SwoobahXLSfx.poll');
  if (o.virtual) {
    await p.evaluate(INSTALL);
    await p.evaluate(() => { __wrapSfx(); __bot.mode = 'x'; __bon = 1; });
    await p.evaluate(async () => { for (let i = 0; i < 30; i++) await __st(); });
  }
  return p;
}
/* page-side compact frame loop; stops when stopSrc(row) is true. rows: [f,st,ph,cuesArray,eat,ac,osc,buf,pl,banner,hid] */
export const LOOP = async (n, stopSrc) => {
  const stop = stopSrc ? new Function('r', 'return (' + stopSrc + ')') : null, rows = [];
  for (let i = 0; i < n; i++) {
    const r = await window.__st();
    rows.push([r.f, r.st, r.ph, Object.values(r.cu).join(','), r.eat, r.ac, r.osc, r.buf, r.pl, r.ba, r.hid]);
    if (stop && stop(r)) break;
  }
  return rows;
};
export const CUEK = ['commit', 'dot', 'power', 'rope', 'ropeLive', 'cashout', 'strike', 'step', 'search', 'lunge', 'caught', 'withdraw'];
export async function realClick(p, sel) { const h = await p.$(sel); const bb = await h.boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }
export function save(name, obj) { fs.writeFileSync(DATA + name, JSON.stringify(obj)); }
export const nonFav = (msgs) => msgs.filter((m) => !/favicon/.test(m[2]) && !/favicon/.test(m[1]));

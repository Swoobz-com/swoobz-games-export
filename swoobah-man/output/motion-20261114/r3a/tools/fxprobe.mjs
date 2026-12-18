// r3a fx probe (manual fake-rAF clock): breath / pickup / power flare / hunterBusy, frame captures.
// node fxprobe.mjs <label> <env0|1> <seed> <dt> [w h dpr mobile] [port] [rm0|1]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { INSTALL } from '../../alive/lib.mjs';
const [, , label, env, seed, dtS, w = '1600', h = '900', dpr = '1', mobile = '0', port = '5475', rm = '0'] = process.argv;
const OUT = new URL('../data/fx_' + label + '/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(OUT, { recursive: true });
const dt = +dtS;
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 600000, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const p = await b.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push('pageerror: ' + e));
p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
if (rm === '1') await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await p.evaluateOnNewDocument((sd) => {
  window.__fakeRaf = true; const q = []; let id = 0; window.__ts = 1000;
  window.requestAnimationFrame = (cb) => { q.push([++id, cb]); return id; };
  window.cancelAnimationFrame = (i) => { const k = q.findIndex((e) => e[0] === i); if (k >= 0) q.splice(k, 1); };
  window.__runRaf = (d) => { window.__ts += d; const cur = q.splice(0, q.length); for (const e of cur) e[1](window.__ts); return cur.length; };
  window.performance.now = () => window.__ts;        // the page loop's sync() reads it
  try { localStorage.setItem('xlSeed', String(sd)); } catch (e) {}
}, +seed);
await p.setViewport({ width: +w, height: +h, deviceScaleFactor: +dpr, isMobile: mobile === '1', hasTouch: mobile === '1' });
const url = `http://127.0.0.1:${port}/boardxl.html?seed=${seed}${env === '1' ? '&env=new' : ''}`;
await p.goto(url, { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true', { timeout: 60000 });
await p.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
if (env === '1') await p.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
await p.evaluate(INSTALL);
const step = (n) => p.evaluate((n, d) => { const r = []; for (let k = 0; k < n; k++) { window.__bot.decide(); window.__runRaf(d);
  const P = window.SwoobahXLPlay, pl = P.__play(); r.push({ clk: pl.clockMs, br: P.breathBusy(), hb: P.hunterBusy(), hun: !!pl.hunter, eat: pl.eatCalls, ph: P.roundState().phase.kind, col: pl.col, row: pl.row, pos: P.__pos() }); } return r; }, n, dt);
const grab = (name) => p.evaluate(() => document.querySelector('canvas').toDataURL('image/png')).then((u) => fs.writeFileSync(OUT + name + '.png', Buffer.from(u.split(',')[1], 'base64')));
const res = { label, url, dt, warm: null, frames: [] };
res.idle = await step(12);
res.warm = await p.evaluate(() => window.SwoobahXLPlay.__play().clockMs);
// round 1: play until settled, capture the commit breath of round 2
await p.evaluate(() => { window.__bot.mode = 'cash'; window.__bot.cashAfterDots = 30; });
await p.evaluate(() => document.getElementById('go').click());
await p.evaluate(() => new Promise((r) => setTimeout(r, 50)));
// commit breath: capture frames 0..16 after commit
const cap = async (tag, n) => { const fr = []; for (let k = 0; k < n; k++) { const s = await step(1); fr.push(s[0]); await grab(tag + '_' + String(k).padStart(2, '0')); } return fr; };
res.breath1 = await cap('b1', 16);
// run: find the first pickup and capture 10 frames
let f = [], guard = 0;
while (guard++ < 400) { const s = await step(1); f.push(s[0]); if (s[0].eat >= 3) break; }
const ev = await p.evaluate(() => { const pl = window.SwoobahXLPlay.__play(); return { eat: pl.eatCalls, col: pl.col, row: pl.row }; });
res.pickAt = ev;
res.pick = await cap('pk', 10);
// run on until settled, logging hunterBusy
let all = [];
guard = 0;
while (guard++ < 6000) { const s = await step(20); all = all.concat(s); if (s[s.length - 1].ph === 'settled' && !s[s.length - 1].hun) break; if (s[s.length - 1].ph === 'settled') { const t = await step(60); all = all.concat(t); break; } }
res.run1 = { frames: all.length, hunterFrames: all.filter((x) => x.hb).length, hunMismatch: all.filter((x) => x.hb !== x.hun).length, breathFrames: all.filter((x) => x.br).length, last: all[all.length - 1] };
await grab('settled');
// round 2 commit: the breath out of a settled board
await p.evaluate(() => document.getElementById('go').click());
await p.evaluate(() => new Promise((r) => setTimeout(r, 50)));
res.breath2 = await cap('b2', 16);
res.errs = errs;
fs.writeFileSync(OUT + 'fx.json', JSON.stringify(res, null, 1));
console.log(JSON.stringify({ warm: res.warm, breath1: res.breath1.map((x) => [Math.round(x.clk), x.br ? 1 : 0, x.ph]), pickAt: ev, run1: res.run1, breath2: res.breath2.map((x) => [Math.round(x.clk), x.br ? 1 : 0, x.ph]), errs }));
await b.close();

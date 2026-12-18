// r4c copy of r4b/lib.mjs: PORT 5491, REAL_RISE (real P.cues() rises, no stand-in), waits for the injected sound module, saves to ../data/.
// r4b probes. Driving method of ../r3b/lib.mjs and ../alive/lib.mjs (fake rAF queue, BFS bot).
// Adds: an instrumented AudioContext (counts constructions, logs every node + automation call),
// seeded crypto (so a round replays identically at any bet), and a TEST-ONLY stand-in for P.cues()
// derived from P.__play() after each P.update. The stand-in lives here, never in the shipped files.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { INSTALL } from '../../alive/lib.mjs';
export const PORT = process.env.PORT || 5491;
export const OUT = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
export const PRE = fs.readFileSync(OUT + 'boardxl.pre-r4b.html', 'utf8');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function launch(extra = []) {
  return puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    protocolTimeout: 900000, args: ['--no-sandbox', '--force-device-scale-factor=1', '--autoplay-policy=user-gesture-required', ...extra] });
}
// runs before any page script
export const AUDIO_SPY = () => {
  const A = window.__AC = { made: 0, ctx: null, frame: 0, rec: true, log: [] };
  const Base = window.AudioContext;
  if (!Base) return;
  window.AudioContext = class extends Base { constructor(...a) { const t0 = performance.now(); super(...a); A.ctorMs = performance.now() - t0; A.made++; A.ctx = this; } };
  const rel = (t) => (A.ctx ? Math.round((t - A.ctx.currentTime) * 1e6) / 1e6 : t);
  const push = (e) => { if (A.rec) A.log.push([A.frame, ...e]); };
  for (const m of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime']) {
    const f = AudioParam.prototype[m];
    AudioParam.prototype[m] = function (v, t) { push([m, +v.toFixed(6), rel(t)]); return f.call(this, v, t); };
  }
  const d = Object.getOwnPropertyDescriptor(AudioParam.prototype, 'value');
  Object.defineProperty(AudioParam.prototype, 'value', { get: d.get, set(v) { push(['value=', v]); d.set.call(this, v); }, configurable: true });
  for (const [C, p] of [[OscillatorNode, 'type'], [BiquadFilterNode, 'type']]) {
    const dd = Object.getOwnPropertyDescriptor(C.prototype, p);
    Object.defineProperty(C.prototype, p, { get: dd.get, set(v) { push([C.name + '.type', v]); dd.set.call(this, v); }, configurable: true });
  }
  for (const C of [AudioScheduledSourceNode, AudioBufferSourceNode]) {
    const st = C.prototype.start;   // AudioBufferSourceNode has its own start(when, offset, duration)
    C.prototype.start = function (t, o) { push(['start', this.constructor.name, rel(t || 0), o === undefined ? null : +o.toFixed(6)]); return st.apply(this, arguments); };
  }
  const sp = AudioScheduledSourceNode.prototype.stop;
  AudioScheduledSourceNode.prototype.stop = function (t) { push(['stop', this.constructor.name, rel(t || 0)]); return sp.apply(this, arguments); };
};
// seeded crypto.getRandomValues (mulberry32), the same stream on every page load
export const SEED_CRYPTO = (seed) => {
  let a = seed >>> 0;
  const r = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0); };
  crypto.getRandomValues = function (arr) { const u = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); for (let i = 0; i < u.length; i++) u[i] = r() & 255; return arr; };
};
// TEST-ONLY stand-in for the contract P.cues(): integer counters that only go up, raised after P.update
export const CUE_STANDIN = () => {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
  const C = { commit: 0, dot: 0, power: 0, rope: 0, ropeLive: 0, cashout: 0, strike: 0, step: 0, search: 0, lunge: 0, caught: 0, withdraw: 0 };
  const RISE = window.__RISE = [];
  let ph = P.roundState().phase.kind, eat = P.__play().eatCalls, drop = false, live = false, lb = '', tk = false, hs = '', acc = 0, pw = '';
  const rise = (k) => { C[k]++; RISE.push([window.__AC ? window.__AC.frame : 0, k]); };
  P.cues = () => C;
  const U = P.update;
  P.update = function (dt) {
    const r = U.apply(this, arguments);
    const pl = P.__play(), k = P.roundState().phase.kind;
    if (k === 'runup' && ph !== 'runup') rise('commit');
    ph = k;
    if (pl.eatCalls > eat) rise('dot');
    eat = pl.eatCalls;
    const pk = pl.col + ',' + pl.row + ':' + pl.boardGen + ':' + C.commit;   // a power pellet does not count as an eatCall
    if (B.pelletAt(pl.col, pl.row) === 'O' && pl.eaten[pl.row * B.MOVE.cols + pl.col] && pk !== pw) { pw = pk; rise('power'); }
    const d = P.ropeDropped(); if (d && !drop) rise('rope'); drop = d;
    const l = !!P.hud().ropeLive; if (l && !live) rise('ropeLive'); live = l;
    const b = P.banner() || '', cb = /CASHED|CAP/.test(b); if (cb && !/CASHED|CAP/.test(lb)) rise('cashout'); lb = b;
    const t = !!pl.tik; if (t && !tk) rise('strike'); tk = t;
    const s = pl.hunter ? pl.hunter.stage : '';
    if (s !== hs) { if (!hs) acc = 0; if (s === 'search' || s === 'lunge' || s === 'withdraw') rise(s); if (s === 'caught') rise('caught'); }
    hs = s;
    if (s === 'approach' || s === 'approach2' || s === 'withdraw') { acc += dt; while (acc >= 248) { acc -= 248; rise('step'); } }
    return r;
  };
};
// r4c: the REAL counters. After each fake rAF (the page tick: update, paint, S.poll) diff P.cues() against the last frame.
export const REAL_RISE = () => {
  const P = window.SwoobahXLPlay, RISE = window.__RISE = [], HT = window.__HT = [];
  let prev = Object.assign({}, P.cues());
  window.__realRise = () => {
    const c = P.cues(), f = window.__AC ? window.__AC.frame : 0;
    for (const k in c) if (c[k] > prev[k]) RISE.push([f, k, c[k] - prev[k]]);
    prev = Object.assign({}, c);
    const h = P.__play().hunter; if (h) HT.push([f, h.stage, h.t, !!h.fake]);
  };
};
export async function open(browser, { w = 1600, h = 900, dpr = 1, mobile = false, manual = true, env = true, pre = false, spy = true, seed = 0, standin = true, init = null, wait = true, sfxWait = true } = {}) {
  const page = await browser.newPage();
  page.__errs = []; page.__warns = [];
  if (pre) {
    await page.setRequestInterception(true);
    page.on('request', (r) => { if (/\/boardxl\.html/.test(r.url())) r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: PRE }); else r.continue(); });
  }
  if (spy) await page.evaluateOnNewDocument(AUDIO_SPY);
  if (seed) await page.evaluateOnNewDocument(SEED_CRYPTO, seed);
  if (init) await page.evaluateOnNewDocument(init);
  if (manual) await page.evaluateOnNewDocument(() => {
    window.__fakeRaf = true; let q = [], id = 0; window.__rafQ = q; window.__ts = 1000;
    window.requestAnimationFrame = (cb) => { q.push([++id, cb]); return id; };
    window.cancelAnimationFrame = (i) => { const k = q.findIndex((e) => e[0] === i); if (k >= 0) q.splice(k, 1); };
    window.__runRaf = (dt) => { window.__ts += dt; const cur = q.splice(0, q.length); for (const e of cur) e[1](window.__ts); return cur.length; };
  });
  page.on('pageerror', (e) => page.__errs.push('pageerror: ' + e));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon/.test(m.location().url || '')) page.__errs.push('console: ' + m.text());
    if (m.type() === 'warning') page.__warns.push(m.text());
  });
  await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html${env ? '?env=new' : ''}`, { waitUntil: 'networkidle0' });
  if (!wait) return page;
  await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  if (env) await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
  await page.evaluate(INSTALL);
  if (sfxWait) await page.waitForFunction('window.SwoobahXLSfx && window.SwoobahXLSfx.poll', { timeout: 60000 });
  if (standin) await page.evaluate(CUE_STANDIN); else await page.evaluate(REAL_RISE);
  return page;
}
// page-side: step frames (bot + one fake rAF of 16.667 ms) until `until` holds or max frames; yields for promises
export const RUN = async (max, untilSrc) => {
  const until = new Function('P', 'f', untilSrc), P = window.SwoobahXLPlay;
  let f = 0;
  for (; f < max; f++) {
    if (P.__play().stalled || f % 40 === 0) await new Promise((r) => setTimeout(r, 4));
    window.__bot.decide();
    if (window.__AC) window.__AC.frame++;
    window.__runRaf(16.667);
    if (window.__realRise) window.__realRise();
    if (until(P, f)) break;
  }
  return f;
};
export async function click(page, sel) { const bb = await (await page.$(sel)).boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }
export function save(name, obj) { fs.writeFileSync(OUT + '../data/' + name, JSON.stringify(obj, null, 1)); }

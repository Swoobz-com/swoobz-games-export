/* node vperf.mjs <after|before> <desktop|phone> <def|env> <cpu> <seed> <frames> <tag>  : real-time round on a 60 Hz grid, NO per-frame instrumentation
 * (P.draw only timed). Records rAF callback ms, paint ms, dropped grid slots. */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const HERE = dirname(fileURLToPath(import.meta.url));
const LIB = readFileSync(join(HERE, 'vlib.js'), 'utf8');
const PORTS = { after: 5861, before: 5862, pre: 5863 };
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } };
const [, , build, vp, envS, cpuS, seedS, framesS, tag] = process.argv;
const OUT = join(HERE, '..', 'data'); mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 900000, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await page.evaluateOnNewDocument('window.__VPERF = 1;');
await page.evaluateOnNewDocument(LIB);
await page.setViewport(VP[vp]);
await page.goto('http://127.0.0.1:' + PORTS[build] + '/boardxl.html' + (envS === 'env' ? '?env=new' : ''), { waitUntil: 'networkidle0' });
await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 90000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
if (envS === 'env') await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 90000 });
await page.evaluate(() => window.__V.install());
await new Promise((r) => setTimeout(r, 1500));
if (Number(cpuS) > 1) { const cdp = await page.createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(cpuS) }); }
await page.evaluate(async (seed) => { const V = window.__V; V.P.__setManual(false); window.unpinDrift(); V.setVirtual(false); V.vsync = true; V.cbs = []; V.pms.length = 0; V.perf = true; await V.fresh(seed, true); }, Number(seedS));
const t0 = Date.now(); let n = 0;
while (Date.now() - t0 < 120000) { await new Promise((r) => setTimeout(r, 1000)); n = await page.evaluate(() => window.__V.cbs.length); if (n >= Number(framesS)) break; }
const res = await page.evaluate(() => ({ cbs: window.__V.cbs, pms: window.__V.pms, vstat: window.__V.vstat, errs: window.__V.errs }));
await page.evaluate(() => { window.__V.perf = false; });
const cb = res.cbs.map((c) => c[1]).slice(5), ts = res.cbs.map((c) => c[0]);
const iv = []; for (let i = 6; i < ts.length; i++) iv.push(ts[i] - ts[i - 1]);
const pc = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(p * (b.length - 1) + 0.5))] : null; };
const r2 = (v) => v === null ? null : Math.round(v * 100) / 100;
const spanS = (ts[ts.length - 1] - ts[5]) / 1000;
const out = { tag, build, vp, env: envS, cpu: Number(cpuS), seed: Number(seedS), frames: cb.length, spanS: r2(spanS), fps: r2(cb.length / spanS),
  cb_ms: { p50: r2(pc(cb, .5)), p95: r2(pc(cb, .95)), p99: r2(pc(cb, .99)), max: r2(Math.max(...cb)), mean: r2(cb.reduce((a, b) => a + b, 0) / cb.length) },
  paint_ms: { p50: r2(pc(res.pms.slice(5), .5)), p95: r2(pc(res.pms.slice(5), .95)), max: r2(Math.max(...res.pms.slice(5))) },
  interval_ms: { p50: r2(pc(iv, .5)), p95: r2(pc(iv, .95)), p99: r2(pc(iv, .99)), max: r2(Math.max(...iv)), over_25: iv.filter((v) => v > 25).length, over_34: iv.filter((v) => v > 34).length },
  dropped_slots: res.vstat.dropped, delivered: res.vstat.frames, errs: errs.concat(res.errs).slice(0, 5) };
writeFileSync(join(OUT, tag + '.json'), JSON.stringify(out));
console.log(JSON.stringify(out));
await browser.close();

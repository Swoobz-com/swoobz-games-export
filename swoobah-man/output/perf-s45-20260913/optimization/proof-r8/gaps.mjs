/* S45 round 6 · item 3 — per-sheet RESIDENCY REVISIT GAPS at desktop-4x, in BOTH clocks.
 * Serves the WORKING TREE (cell 111) on its own port, throttles the renderer 4x through CDP
 * BEFORE navigation, plays for PLAY_MS while steering the thief, and intercepts every
 * destination-over drawImage (that composite op is used by touchResident and nothing else on
 * this canvas) recording (label, performance.now(), play.clockMs). Reports per label: count,
 * median + max gap in wall ms and in game ms, and how many gaps exceed TOUCH_REVISIT_MS 64.
 * Read-only: no game file is written, the page is never edited.  node gaps.mjs [cast] [rate]  */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r8';
const CAST = process.argv[2] || 's38', RATE = Number(process.argv[3] || 4), PORT = 5282, PLAY_MS = 9000;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const srv = spawn(process.execPath, [G + '/serve.mjs', String(PORT)], { cwd: G, stdio: 'ignore' });
let browser;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/boardxl.html`)).ok) break; } catch (e) {} await new Promise(r => setTimeout(r, 100)); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
    args: ['--window-size=1620,980', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'] });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  const cdp = await page.target().createCDPSession();
  if (RATE > 1) { await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE }); console.log(`cpu throttle rate ${RATE} applied before navigation`); }
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=${CAST}`, { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all', { timeout: 180000 });
  await page.waitForFunction('SwoobahXLPlay.__warmReady().ghosts>0', { timeout: 120000 });
  if (CAST === 's41') await page.waitForFunction('SwoobahXLPlay.__castS41().ready', { timeout: 180000 });
  const res = await page.evaluate(async (PLAY_MS) => {
    const P = window.SwoobahXLPlay, g = document.getElementById('screen').getContext('2d'), orig = g.drawImage;
    const rows = [];            /* [label, wallMs, gameMs] per residency draw */
    const frames = [];          /* [wallMs, gameMs] per touched paint, for the clock-rate picture */
    g.drawImage = function (im, ...a) {
      if (this.globalCompositeOperation === 'destination-over') {
        rows.push([im.__s45TouchLabel || '(unlabelled)', performance.now(), P.__play().clockMs]);
      }
      return orig.call(this, im, ...a);
    };
    P.startRound();
    const t0 = performance.now(), c0 = P.__play().clockMs;
    let k = 0;
    const steer = setInterval(() => {
      if (!P.roundRunning()) P.startRound();
      const pl = P.__play();
      frames.push([performance.now(), pl.clockMs]);
      if (pl.stalled || !pl.dir) P.setWant(['right', 'down', 'left', 'up'][k++ % 4]);
    }, 20);
    await new Promise(r => setTimeout(r, PLAY_MS));
    clearInterval(steer);
    g.drawImage = orig;
    return { rows, frames, t0, c0, t1: performance.now(), c1: P.__play().clockMs, touch: P.__artReady().touch, set: P.__artReady().touch.set };
  }, PLAY_MS);
  const by = {};
  for (const [lab, w, c] of res.rows) { (by[lab] = by[lab] || { wall: [], game: [] }); by[lab].wall.push(w); by[lab].game.push(c); }
  const med = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
  const gaps = (a) => a.slice(1).map((t, i) => t - a[i]);
  const r1 = (x) => x === null ? null : Math.round(x * 10) / 10;
  const table = Object.keys(by).sort().map((lab) => {
    const gw = gaps(by[lab].wall), gg = gaps(by[lab].game);
    return { label: lab, draws: by[lab].wall.length,
      gameMedian: r1(med(gg)), gameMax: r1(gg.length ? Math.max(...gg) : null), gameOver64: gg.filter(x => x > 64).length,
      wallMedian: r1(med(gw)), wallMax: r1(gw.length ? Math.max(...gw) : null), wallOver64: gw.filter(x => x > 64).length };
  });
  const wallSpan = res.t1 - res.t0, gameSpan = res.c1 - res.c0;
  const out = { cast: CAST, throttle: RATE, playMs: PLAY_MS, pageerrors: errs, touchAfter: res.touch,
    sheetsSeen: table.length, setSize: res.set, wallSpanMs: r1(wallSpan), gameSpanMs: r1(gameSpan),
    gameClockPerWallMs: Math.round(gameSpan / wallSpan * 1000) / 1000, table,
    worst: { gameMax: r1(Math.max(...table.map(t => t.gameMax || 0))), wallMax: r1(Math.max(...table.map(t => t.wallMax || 0))) },
    gapsOver64: { game: table.reduce((n, t) => n + t.gameOver64, 0), wall: table.reduce((n, t) => n + t.wallOver64, 0) } };
  writeFileSync(`${O}/gaps-${CAST}-${RATE}x.json`, JSON.stringify({ ...out, rows: res.rows, frames: res.frames }, null, 1));
  console.log(JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close(); srv.kill(); }

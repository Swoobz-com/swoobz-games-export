import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
export const BASE = 'http://127.0.0.1:5472/boardxl.html?env=new';
export const OUT = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
export async function launch() {
  return puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    protocolTimeout: 600000, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
}
export async function open(browser, { w = 1600, h = 900, dpr = 1, mobile = false, manual = false } = {}) {
  const page = await browser.newPage();
  page.__errs = [];
  if (manual) await page.evaluateOnNewDocument(() => {
    /* a fake rAF queue so the page's OWN tick() can be driven at exact timestamps (deterministic frame stepping) */
    window.__fakeRaf = true; let q = [], id = 0; window.__rafQ = q; window.__ts = 1000;
    window.requestAnimationFrame = (cb) => { q.push([++id, cb]); return id; };
    window.cancelAnimationFrame = (i) => { const k = q.findIndex((e) => e[0] === i); if (k >= 0) q.splice(k, 1); };
    window.__runRaf = (dt) => { window.__ts += dt; const cur = q.splice(0, q.length); for (const e of cur) e[1](window.__ts); return cur.length; };
  });
  page.on('pageerror', (e) => page.__errs.push('pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error') page.__errs.push('console: ' + m.text()); });
  await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
  await page.evaluate(INSTALL);
  return page;
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const INSTALL = () => {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
  const COLS = B.MOVE.cols, ROWS = B.MOVE.rows;
  const DIRN = { '-1,0': 'left', '1,0': 'right', '0,-1': 'up', '0,1': 'down' };
  const walk = (c, r) => B.isWalkable(c, r);
  function bfs(from, goalFn, skipStart) {
    const prev = new Map(); const k = (c, r) => c + ',' + r;
    const q = [from]; prev.set(k(from[0], from[1]), null);
    while (q.length) {
      const cur = q.shift();
      if (goalFn(cur[0], cur[1]) && !(skipStart && cur[0] === from[0] && cur[1] === from[1])) {
        let p = cur, first = cur;
        while (prev.get(k(p[0], p[1]))) { first = p; p = prev.get(k(p[0], p[1])); }
        return { goal: cur, first };
      }
      for (const d of [[0, -1], [-1, 0], [0, 1], [1, 0]]) {
        const nc = cur[0] + d[0], nr = cur[1] + d[1];
        if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
        if (prev.has(k(nc, nr))) continue;
        let ok = walk(nc, nr);
        const rc = P.ropeCell();
        if (!ok && rc && nc === rc[0] && nr === rc[1] && P.roundState().phase.kind !== 'x') ok = true; // appendix; refused by engine when closed
        if (!ok) continue;
        prev.set(k(nc, nr), cur); q.push([nc, nr]);
      }
    }
    return null;
  }
  const bot = window.__bot = { mode: 'cash', cashAfterDots: 0, dots: 0, seed: 1 };
  bot.decide = () => {
    const p = P.__play();
    const rs = P.roundState();
    if (!P.roundRunning() || p.hunter) return;
    const hud = P.hud();
    bot.dots = p.eatCalls;
    let from = [p.col, p.row];
    if (p.dir && p.prog > 0) from = [p.col + p.dir[0], p.row + p.dir[1]];
    const eaten = p.eaten;
    let goal;
    const rc = P.ropeCell();
    const wantRope = bot.mode === 'cash' && rc && hud.ropeLive && bot.dots >= bot.cashAfterDots;
    if (wantRope) goal = (c, r) => c === rc[0] && r === rc[1];
    else goal = (c, r) => { const g = B.pelletAt(c, r); return (g === 'o' || g === 'O') && !eaten[r * COLS + c]; };
    const res = bfs(from, goal, !(p.dir && p.prog > 0));
    if (!res) return;
    // direction from `from` to res.first when from != first, else from cell -> first
    let a = from, b = res.first;
    if (a[0] === b[0] && a[1] === b[1]) return;
    const dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]);
    const name = DIRN[dx + ',' + dy];
    if (name) P.setWant(name);
  };
  // one simulated step of dt ms in manual mode (what the page's tick does)
  window.__prevTrace = null;
  window.__snap = () => {
    const pl = P.__play(); const h = P.hud();
    const g = (id) => document.getElementById(id).textContent;
    let hp = null; try { const hh = P.__hunter(); hp = hh ? { stage: hh.stage, t: Math.round(hh.t), x: Math.round(hh.x), y: Math.round(hh.y) } : null; } catch (e) {}
    const pos = P.__pos();
    return { clock: Math.round(pl.clockMs), col: pl.col, row: pl.row, dir: pl.dir ? pl.dir.join(',') : '', prog: +pl.prog.toFixed(3),
      px: Math.round(pos[0]), py: Math.round(pos[1]), phase: P.roundState().phase.kind,
      meter: g('hud-meter'), value: g('hud-value'), bal: g('hud-balance'), dots: g('hud-dots'), rope: document.getElementById('hud-rope').textContent,
      banner: g('banner'), go: g('go'), goDis: document.getElementById('go').disabled,
      hunter: pl.hunter ? pl.hunter.stage : '', hunterT: pl.hunter ? Math.round(pl.hunter.t) : 0, hx: hp ? hp.x : null, hy: hp ? hp.y : null,
      tik: pl.tik ? 1 : 0, hitAt: Math.round(pl.hitAtMs), celeb: Math.round(pl.celebrateAtMs), boardGen: pl.boardGen, eat: pl.eatCalls,
      stalled: pl.stalled ? 1 : 0, ropeLive: h.ropeLive ? 1 : 0, whole: h.whole ? 1 : 0, ropeCell: P.ropeCell() ? 1 : 0, hudHold: pl.hudHold ? 1 : 0 };
  };
  window.__step = (dt) => {
    bot.decide();
    return window.__runRaf(dt);
  };
  window.__stepA = async (dt) => {
    const pl = P.__play();
    if (pl.stalled) await new Promise((r) => setTimeout(r, 4));
    window.__step(dt);
    return window.__snap();
  };
}

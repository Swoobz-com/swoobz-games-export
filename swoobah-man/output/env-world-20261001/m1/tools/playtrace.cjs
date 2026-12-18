/* copy of verotty's vplay.cjs (port 5475): deterministic gameplay trace, env on vs off vs on-then-off */
/* verotty AC3: deterministic gameplay trace, env on vs off. Seeded Math.random + crypto.getRandomValues in BOTH pages, fixed dt, real keyboard events. */
const puppeteer = require('puppeteer-core'); const fs = require('fs'); const crypto = require('crypto');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.argv[2]; const N = +(process.argv[3] || 1500);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEYS = { 0: 'ArrowLeft', 90: 'ArrowUp', 200: 'ArrowRight', 330: 'ArrowUp', 450: 'ArrowLeft', 560: 'ArrowDown', 700: 'ArrowRight', 820: 'ArrowUp', 950: 'ArrowLeft', 1100: 'ArrowDown', 1250: 'ArrowRight', 1380: 'ArrowUp' };
async function run(browser, query) {
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|status of 404/.test(m.text())) errs.push(m.text()); });
  await page.evaluateOnNewDocument(() => {
    let s = 0x9e3779b9; const r = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    Math.random = r; const orig = crypto.getRandomValues.bind(crypto); window.__rvCalls = 0;
    crypto.getRandomValues = function (arr) { window.__rvCalls++; for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(r() * 256); return arr; };
  });
  await page.goto('http://127.0.0.1:' + (process.env.ENVPORT || 5475) + '/boardxl.html' + query, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  if (query) await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
  await sleep(1500);
  const walk = await page.evaluate(() => { const B = window.SwoobahBoardXL; let s = ''; for (let r = 0; r < B.MOVE.rows; r++) for (let c = 0; c < B.MOVE.cols; c++) s += B.laneAt(c, r) ? '1' : '0'; return { cells: s, counts: B.counts, move: [B.MOVE.cols, B.MOVE.rows], mode: window.__envMode ? window.__envMode() : 'default' }; });
  await page.evaluate(() => { window.SwoobahXLPlay.__setManual(true); window.pinDrift(1234); });
  await sleep(300);
  await page.keyboard.press('Space');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 20000 });
  const trace = [];
  for (let i = 0; i < N; i++) {
    if (KEYS[i]) await page.keyboard.press(KEYS[i]);
    const st = await page.evaluate((i, env) => {
      const P = window.SwoobahXLPlay; P.update(1000 / 60);
      if (i % 3 === 0) { if (env) window.__envPin(i * 1000 / 60); window.pinDrift(1234); }
      const p = P.__play(), h = P.__hunter(), rs = P.roundState(); let eaten = 0; const em = P.eatenMask(); if (em) for (let k = 0; k < em.length; k++) eaten += em[k] ? 1 : 0;
      return [p.col, p.row, Math.round(p.prog * 1e6), p.dir ? p.dir.join(',') : '-', h ? h.stage + '@' + h.col + ',' + h.row + ':' + Math.round(h.prog * 1e4) : '-', rs.phase.kind, eaten, P.banner() || ''];
    }, i, !!query);
    trace.push(st);
    if (i % 20 === 0) await sleep(5);   /* let async digests settle the same way in both pages */
  }
  const fin = await page.evaluate(() => { const rs = window.SwoobahXLPlay.roundState(); return { phase: rs.phase.kind, rv: window.__rvCalls, mode: window.__envMode ? window.__envMode() : 'default' }; });
  await page.close();
  return { walk, trace, fin, errs };
}
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run', '--disable-background-timer-throttling'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  try {
    const off = await run(browser, ''), on = await run(browser, '?env=new'), off2 = await run(browser, '');
    const cmp = (a, b) => { let first = -1, n = 0; for (let i = 0; i < Math.min(a.trace.length, b.trace.length); i++) if (JSON.stringify(a.trace[i]) !== JSON.stringify(b.trace[i])) { n++; if (first < 0) first = i; } return { diffSteps: n, firstDiff: first, a: first >= 0 ? a.trace[first] : null, b: first >= 0 ? b.trace[first] : null }; };
    const cells = (t) => { const s = new Set(); t.trace.forEach((x) => s.add(x[0] + ',' + x[1])); return s.size; };
    const res = { N, walkEqual: off.walk.cells === on.walk.cells && JSON.stringify(off.walk.counts) === JSON.stringify(on.walk.counts), modes: [off.walk.mode, on.walk.mode], offVsOff2: cmp(off, off2), offVsOn: cmp(off, on), distinctCellsVisited: [cells(off), cells(on)], hunterSeen: [off.trace.some((x) => x[4] !== '-'), on.trace.some((x) => x[4] !== '-')], eatenEnd: [off.trace[N - 1][6], on.trace[N - 1][6]], phases: [off.fin, on.fin, off2.fin], errors: [off.errs, on.errs, off2.errs], lastOff: off.trace[N - 1], lastOn: on.trace[N - 1] };
    fs.writeFileSync(OUT + '.json', JSON.stringify(res, null, 1)); fs.writeFileSync(OUT + '-traces.json', JSON.stringify({ off: off.trace, on: on.trace, off2: off2.trace }));
    console.log(JSON.stringify(res));
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });

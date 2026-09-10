/* S45 round 2 — CANVAS CALL COUNTS PER DISPLAY FRAME on the play route (read-only; no game file edited).
 *
 *   node tools/s45/_probe-calls.mjs [s38|s41] [seconds=10]
 *
 * Wraps CanvasRenderingContext2D.prototype.{drawImage,save,restore,clip,fill,beginPath,createRadialGradient}
 * from the page and counts them per rAF callback, split into "inside SwoobahBoardXL.draw" (board) and
 * "inside SwoobahXLPlay.draw" (cast). On ?cast=s38 clip() has ONE caller — drawLavaBounce (js/xlplay.js
 * 3986) — so cast.clip per frame == lava-bounce band blits per frame. Also per frame: how many of the
 * six figures (thief, four ghosts, warden if present) stand on a square whose lavaBounceAt().s > 0
 * (via the __lavaBounce export), so the real bounce-call count is known before anything is claimed.
 * Same seeded steering policy as tools/s45/histogram.mjs (SEED 20260910, 150 ms), real round,
 * headed Chrome, desktop 1600x900, no throttle (counts do not depend on CPU speed).
 * Starts its own serve.mjs on 5188 and kills it in finally; refuses a foreign holder of the port.
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const GAME = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = resolve(GAME, 'output', 'perf-s45');
const SET = process.argv[2] || 's38';
const SECONDS = Number(process.argv[3] || 10);
const SEED = 20260910;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

function listeningPids(port) {
  let out = '';
  try { out = execSync('netstat -ano', { encoding: 'utf8' }); } catch (e) { return []; }
  const pids = new Set();
  for (const line of out.split(/\r?\n/)) {
    if (!/LISTENING/.test(line)) continue;
    const m = /:(\d+)\s+\S+\s+LISTENING\s+(\d+)/.exec(line);
    if (m && Number(m[1]) === port) pids.add(Number(m[2]));
  }
  return [...pids];
}
async function startServer() {
  for (const pid of listeningPids(PORT)) {
    let cl = '';
    try { cl = execSync(`powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CommandLine"`, { encoding: 'utf8' }).trim(); } catch (e) { /* gone */ }
    const folder = GAME.replace(/\\/g, '/').toLowerCase().split('/').pop();
    if (/serve\.mjs/.test(cl) && cl.toLowerCase().includes(folder)) { console.log(`hygiene: killing stale serve.mjs pid ${pid}`); try { process.kill(pid); } catch (e) { /* gone */ } await sleep(400); }
    else throw new Error(`port ${PORT} is held by pid ${pid} which is NOT this folder's serve.mjs (${cl}); refusing to kill it`);
  }
  const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: GAME, stdio: ['ignore', 'pipe', 'pipe'] });
  for (let i = 0; i < 50; i++) {
    await sleep(100);
    try { const r = await fetch(`http://127.0.0.1:${PORT}/boardxl.html`); if (r.ok) return srv; } catch (e) { /* not yet */ }
  }
  throw new Error('serve.mjs did not come up on ' + PORT);
}

function installCounter(cap) {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
  const NAMES = ['drawImage', 'save', 'restore', 'clip', 'fill', 'beginPath', 'createRadialGradient'];
  const proto = CanvasRenderingContext2D.prototype;
  let where = 0;                 // 0 = elsewhere, 1 = board draw, 2 = cast draw
  const cur = [new Int32Array(NAMES.length), new Int32Array(NAMES.length), new Int32Array(NAMES.length)];
  NAMES.forEach((nm, k) => {
    const o = proto[nm];
    proto[nm] = function () { cur[where][k]++; return o.apply(this, arguments); };
  });
  const oD = P.draw, oB = B.draw;
  P.draw = function () { where = 2; try { return oD.apply(this, arguments); } finally { where = 0; } };
  B.draw = function () { where = 1; try { return oB.apply(this, arguments); } finally { where = 0; } };
  const S = window.__s45calls = { cap, n: 0, armed: false, names: NAMES, rows: [], actors: [] };
  const oRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (cb) {
    return oRAF(function (ts) {
      for (const c of cur) c.fill(0);
      cb(ts);
      if (S.armed && S.n < S.cap) {
        S.n++;
        S.rows.push([Array.from(cur[0]), Array.from(cur[1]), Array.from(cur[2])]);
        /* the figures standing on a bounce square right now */
        const p = P.__play();
        let onLava = 0, figs = 0;
        const cells = [[p.col, p.row]];
        if (p.ghosts) for (const g of p.ghosts) cells.push([g.col, g.row]);
        if (p.hunter && p.hunter.cell) cells.push(p.hunter.cell);
        for (const c of cells) { figs++; const lb = P.__lavaBounce(c[0], c[1]); if (lb && lb.s > 0) onLava++; }
        S.actors.push([figs, onLava, !!p.hunter, P.__hunterLoom ? P.__hunterLoom() : -1]);
      }
    });
  };
  S.arm = function () { S.n = 0; S.rows.length = 0; S.actors.length = 0; S.armed = true; };
  S.disarm = function () { S.armed = false; };
  return true;
}

function installPolicy(seed, intervalMs) {
  const P = window.SwoobahXLPlay;
  const NAMES = ['right', 'down', 'left', 'up'];
  const VECS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const st = window.__s45policy = { restarts: 0, wants: 0, starting: false };
  let lastCell = '';
  st.timer = setInterval(function () {
    const p = P.__play();
    if (!P.roundRunning()) {
      if (!st.starting) { st.starting = true; st.restarts++; Promise.resolve(P.startRound()).then(() => { st.starting = false; }, () => { st.starting = false; }); }
      return;
    }
    const here = p.col + ',' + p.row;
    const onSquare = p.prog === 0 || p.prog < 0.12;
    if (!p.dir || p.stalled || (onSquare && here !== lastCell)) {
      lastCell = here;
      const cur = p.dir ? VECS.findIndex((v) => v[0] === p.dir[0] && v[1] === p.dir[1]) : -1;
      let pick = NAMES[Math.floor(rnd() * 4)];
      for (let k = 0; k < 3 && cur >= 0 && !p.stalled && pick === NAMES[(cur + 2) % 4]; k++) pick = NAMES[Math.floor(rnd() * 4)];
      P.setWant(pick); st.wants++;
    }
  }, intervalMs);
  return true;
}

const stat = (arr) => { const s = arr.slice().sort((a, b) => a - b), n = s.length; const mean = s.reduce((a, b) => a + b, 0) / n; return { n, mean: Math.round(mean * 100) / 100, min: s[0], median: s[n >> 1], p95: s[Math.min(n - 1, Math.ceil(0.95 * n) - 1)], max: s[n - 1] }; };

const srv = await startServer();
let browser;
try {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=${SET}`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
  if (SET === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(600);
  await page.evaluate(installCounter, 4096);
  await page.evaluate('window.__s45calls.arm()');
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  await page.evaluate(installPolicy, SEED, 150);
  await sleep(1000 + SECONDS * 1000);
  await page.evaluate('window.__s45calls.disarm(); clearInterval(window.__s45policy.timer);');
  const S = await page.evaluate('({names: window.__s45calls.names, rows: window.__s45calls.rows, actors: window.__s45calls.actors, pol: window.__s45policy.restarts})');
  const names = S.names;
  const per = { board: {}, cast: {}, other: {} };
  const idx = { other: 0, board: 1, cast: 2 };
  for (const k of Object.keys(idx)) names.forEach((nm, i) => { per[k][nm] = stat(S.rows.map((r) => r[idx[k]][i])); });
  const onLava = stat(S.actors.map((a) => a[1]));
  const figs = stat(S.actors.map((a) => a[0]));
  const clipsPerActor = S.actors.map((a, i) => a[1] ? S.rows[i][2][3] / a[1] : null).filter((v) => v !== null);
  const framesWithHunter = S.actors.filter((a) => a[2]).length;
  const md = [];
  md.push(`# CANVAS CALLS PER FRAME — ?cast=${SET}, desktop 1600x900, ${SECONDS} s of play, ${S.rows.length} rAF frames, ${S.pol} round restarts (read-only probe tools/s45/_probe-calls.mjs)`);
  md.push('');
  md.push('Counts are per rAF callback (one paint per display frame since fix 1). board = inside SwoobahBoardXL.draw, cast = inside SwoobahXLPlay.draw. On s38 clip() has one caller (drawLavaBounce), so cast.clip = lava-bounce band blits.');
  md.push('');
  md.push('| scope | call | mean | min | median | P95 | max |');
  md.push('|---|---|---|---|---|---|---|');
  for (const k of ['board', 'cast', 'other']) for (const nm of names) { const s = per[k][nm]; if (s.max === 0) continue; md.push(`| ${k} | ${nm} | ${s.mean} | ${s.min} | ${s.median} | ${s.p95} | ${s.max} |`); }
  md.push('');
  md.push(`Figures polled per frame (thief + ghosts + warden when present): mean ${figs.mean}, max ${figs.max}; frames with a warden: ${framesWithHunter}/${S.actors.length}.`);
  md.push(`Figures on a square with lavaBounceAt().s > 0: mean ${onLava.mean}, median ${onLava.median}, P95 ${onLava.p95}, max ${onLava.max}.`);
  if (clipsPerActor.length) md.push(`cast.clip / figures-on-lava (bands actually blitted per bounce call): ${stat(clipsPerActor).mean} mean, ${stat(clipsPerActor).max} max.`);
  const text = md.join('\n');
  console.log(text);
  writeFileSync(resolve(OUT, `CALLS-desktop-${SET}.md`), text + '\n');
  writeFileSync(resolve(OUT, `CALLS-desktop-${SET}.json`), JSON.stringify({ set: SET, seconds: SECONDS, names, per, onLava, figs, framesWithHunter, frames: S.rows.length }, null, 2));
} finally {
  if (browser) await browser.close().catch(() => {});
  try { srv.kill(); } catch (e) { /* gone */ }
  console.log('server pid', srv.pid, 'killed');
}

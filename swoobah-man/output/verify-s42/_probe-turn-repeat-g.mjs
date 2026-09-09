/* VERIFIER follow-up: is the fwd/bwd turn-sweep mismatch a purity defect or a first-paint artefact?
 * Runs the same 0..200 ms sweep THREE times (fwd, bwd, fwd) after a warm-up paint, hashing the whole
 * canvas each time, and also paints the prog=0 state five times in a row. Reports every mismatch.
 *   node output/verify-s42/_probe-turn-repeat.mjs      (server on 5188)
 */
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const G = Number(process.env.G || 1);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
const page = (await browser.pages())[0];
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
await page.evaluate('window.pinDrift(0)');
await page.evaluate('window.SwoobahXLPlay.startRound()');
await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
await page.evaluate('window.requestAnimationFrame = function(){ return 0; };');
await sleep(300);
const paint = async (s) => page.evaluate((s) => {
  const G = s.G;
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(), g = p.ghosts[G];
  for (const k of ['dir', 'pdir', 'prog', 'step', 'strikeAtMs', 'spookAtMs', 'tauntAtMs']) if (s[k] !== undefined) g[k] = s[k];
  if (s.tik !== undefined) p.tik = s.tik;
  P.__pinClock(s.clockMs);
  const cv = document.getElementById('screen'), c = cv.getContext('2d');
  B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(c);
  const d = c.getImageData(0, 0, cv.width, cv.height).data;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619) >>> 0; }
  const r = P.__s41Drawn(G);
  const others = [0, 1, 2, 3].filter((x) => x !== G).map((i) => { const q = p.ghosts[i]; return [q.col, q.row, q.dir && q.dir.join(''), +q.prog.toFixed(3), q.step].join('/'); });
  return { hash: h.toString(16), clip: r && r.clip, skin: r && r.skin, frame: r && r.frame, turnMs: r && Math.round(r.turnMs * 10) / 10,
           rect: r && r.rect.map((v) => +v.toFixed(2)), others: others.join(' '), hunter: !!p.hunter, rope: p.ropeCell && p.ropeCell.join(','), hit: p.hitAtMs };
}, Object.assign({ G }, s));
const CLEAR = { dir: null, pdir: null, prog: 0, step: 0, tik: null, strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9 };
const T0 = 24000, MSPC = 1000 / 3.6;
const st = (o) => Object.assign({ clockMs: T0 }, CLEAR, o);
const turnState = (ms) => st({ dir: [1, 0], pdir: [0, 1], prog: ms / MSPC, step: 4 });
const key = (r) => [r.clip, r.skin, r.frame, r.turnMs, r.hash].join('|');
/* warm-up: two paints of an unrelated state */
await paint(st({ clockMs: T0 + 5000 })); await paint(st({ clockMs: T0 + 5000 }));
const mss = []; for (let ms = 0; ms <= 200; ms += 10) mss.push(ms);
const run = async (order) => { const rows = []; for (const ms of order) rows[mss.indexOf(ms)] = Object.assign({ ms }, await paint(turnState(ms))); return rows; };
const fwd1 = await run(mss), bwd = await run(mss.slice().reverse()), fwd2 = await run(mss);
const cmp = (a, b, label) => {
  const bad = a.map((r, i) => key(r) !== key(b[i]) ? { i, ms: r.ms, a: { clip: r.clip, frame: r.frame, turnMs: r.turnMs, hash: r.hash, others: r.others }, b: { clip: b[i].clip, frame: b[i].frame, turnMs: b[i].turnMs, hash: b[i].hash, others: b[i].others } } : null).filter(Boolean);
  console.log(label, bad.length ? 'MISMATCH at ' + bad.map((x) => x.ms + 'ms').join(',') : 'identical (21/21 records + canvas)');
  for (const x of bad) console.log('   ', JSON.stringify(x));
  return bad;
};
const out = { fwd1, bwd, fwd2, errs };
out.m1 = cmp(fwd1, bwd, 'fwd1 vs bwd :'); out.m2 = cmp(fwd1, fwd2, 'fwd1 vs fwd2:'); out.m3 = cmp(bwd, fwd2, 'bwd  vs fwd2:');
/* the same state five times in a row */
const five = []; for (let i = 0; i < 5; i++) five.push(await paint(turnState(0)));
out.five = five.map(key);
console.log('prog=0 painted 5x in a row, distinct keys:', new Set(out.five).size, '·', five.map((r) => r.hash).join(' '));
/* and the cold first paint of a page: repeat the very first paint sequence of the beats probe (prog 0 first, then prog 10 ms) after re-pinning */
writeFileSync('output/verify-s42/turn-repeat-g' + G + '.json', JSON.stringify(out, null, 1));
console.log('pageerrors:', errs.length);
await browser.close();

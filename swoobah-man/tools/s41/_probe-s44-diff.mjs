/* S44 · THE ENGINE EVIDENCE PROBE — item 4 of the "sheets in" run.
 *
 *   node serve.mjs 5188
 *   node tools/s41/_probe-s44.mjs            -> output/live-s41/s44-probe/s44-probe.json + stdout
 *
 * At a PINNED clock, on the real board, both s41 figures (cyan = ghost 0, violet = ghost 1):
 *   A  the display cache: warmed, then the census (keys, sizes, MB per figure); every shot below
 *      is drawn FROM it (drawn.disp non-null, rim present on idle/move)
 *   B  idle: 30 cells @ 30 fps picked by clock x 0.9 Hz + i x 1.7 rad over the 1.0 s loop —
 *      cell = floor(u x 30) mod 30, sampled every 10 ms over one engine period; all 30 reached
 *   C  move: 24 cells by the odometer, floor((step+prog)/2 x 24) mod 24, sampled every 0.05 tile
 *   D  power: 12 @ 30 looping over 0.4 s, floor(dt/400 x 12) mod 12, sampled every 10 ms, 2 wraps
 *   E  move_in from the WALKER: play.ghosts = null -> one update() -> ghostsInit + the first pick
 *      stamps moveInAtMs; the paint shows move_in cells 0/1/2 at +0/+33/+67 ms and move at +100
 *   F  move_out from the WALKER: a chaser arriving on the thief stamps moveOutAtMs (the record
 *      carries moveOutMs 0..100) while the paint shows `power` (strike outranks — the S40 table);
 *      and the paint's own derivation: dir null + moveOutAtMs -> move_out cells 0/1/2, then idle
 *   G  blink: the overlay's cells 0/1/2 at +0/+40/+80 ms of the figure's own blink
 *   H  purity: a list of states painted FORWARD, then REVERSED, then FORWARD again — the whole-
 *      canvas FNV-1a hash of every state identical in all three orders
 * Headed Chrome (device truth), the page's rAF stubbed, the game never stepped except in E/F.
 * Never asserts money. Exit 1 on any failure. */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = 'output/live-s41/s44-probe/diff/';
const T0 = 24000;
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
});
const page = (await browser.pages())[0];
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
await page.evaluate('window.pinDrift(0)');
await page.evaluate(`(function(){ var P = window.SwoobahXLPlay; P.startRound(); P.__pinClock(${T0}); })()`);
await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
await page.evaluate('(function(){ window.requestAnimationFrame = function () { return 0; }; })()');
await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()', { polling: 250, timeout: 120000 });
await page.waitForFunction(`(function(){ var S = window.SwoobahCastS41.__sheets(); for (var f in S) for (var c in S[f]) for (var s in S[f][c]) { var L = S[f][c][s].disp;
  if (!L || (c !== 'idle' && c !== 'move')) continue; for (var q = 0; q < L.length; q++) if (L[q].img && !L[q].rim) return false; } return true; })()`, { polling: 250, timeout: 120000 });

const results = { checks: [], errs };
let fails = 0;
const check = (name, ok, detail) => {
  results.checks.push({ name, ok: !!ok, detail });
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`);
};

/* A · the census */
const cast = await page.evaluate('window.SwoobahXLPlay.__castS41()');
const census = cast.dispCache;
results.census = census;
for (const [fig, f] of Object.entries(census.figures)) {
  console.log(`cache ${fig}: scale ${f.scale} sheets ${f.sheets} cached ${f.cached} records ${f.records} keys ${JSON.stringify(Object.keys(f.sizes))} ${f.mb} MB (2x source decoded ${f.srcMb} MB)`);
}
console.log(`cache total ${census.totalMb} MB · built ${census.built} · building ${census.building} · queued ${census.queued} · off ${census.off} · maxRatio ${census.maxRatio}`);
check('A cache: both figures cached, nothing in flight', census.figures.cyan && census.figures.violet && census.figures.cyan.records > 0 && census.figures.violet.records > 0 && census.building === 0,
      { cyanMb: census.figures.cyan && census.figures.cyan.mb, violetMb: census.figures.violet && census.figures.violet.mb });


/* the paint, with a snapshot of every state the paint could depend on, and the pixel store */
const paint = (G, state, clockMs, key) => page.evaluate((G, state, clockMs, key) => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(); if (!p.ghosts) P.update(16);
  window.__home = window.__home || p.ghosts.map((q) => [q.col, q.row]);
  p.ghosts.forEach((q, i) => Object.assign(q, { col: window.__home[i][0], row: window.__home[i][1], dir: null, pdir: null, prog: 0, step: 0,
    strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 }));
  const g = p.ghosts[G];
  Object.assign(g, state);
  p.tik = state.tik === undefined ? null : state.tik;
  P.__pinClock(clockMs);
  const snap = JSON.stringify({ clock: p.clockMs, col: p.col, row: p.row, prog: p.prog, dir: p.dir, want: p.want, facing: p.facing,
    hitAtMs: p.hitAtMs, eatAtMs: p.eatAtMs, moveEdgeMs: p.moveEdgeMs, wasMoving: p.wasMoving, tik: p.tik, ghosts: p.ghosts,
    hunter: p.hunter && { stage: p.hunter.stage, t: p.hunter.t, col: p.hunter.col, row: p.hunter.row, x: p.hunter.x, y: p.hunter.y },
    view: B.view, cam: B.camClock(), red: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches });
  const cv = document.getElementById('screen'), c = cv.getContext('2d');
  B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(c);
  const d = P.__s41Drawn(G);
  const a = c.getImageData(0, 0, cv.width, cv.height).data; let h = 0x811c9dc5;
  for (let i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 0x01000193) >>> 0; }
  window.__px = window.__px || {}; window.__snap = window.__snap || {};
  const prev = window.__px[key], prevSnap = window.__snap[key];
  let diff = null;
  if (prev) {
    let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, maxd = 0; const W = cv.width;
    for (let i = 0; i < a.length; i += 4) {
      const dd = Math.max(Math.abs(a[i] - prev[i]), Math.abs(a[i + 1] - prev[i + 1]), Math.abs(a[i + 2] - prev[i + 2]));
      if (dd) { n++; if (dd > maxd) maxd = dd; const px = (i >> 2) % W, py = ((i >> 2) / W) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
    }
    diff = { px: n, maxDelta: maxd, bbox: n ? [x0, y0, x1 - x0 + 1, y1 - y0 + 1] : null, snapSame: snap === prevSnap };
    if (n) {
      /* dump: previous, current, and a diff mask */
      const t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; const tc = t.getContext('2d');
      const id = tc.createImageData(cv.width, cv.height); id.data.set(prev); tc.putImageData(id, 0, 0); diff.prevPng = t.toDataURL('image/png');
      diff.curPng = cv.toDataURL('image/png');
      const m = tc.createImageData(cv.width, cv.height);
      for (let i = 0; i < a.length; i += 4) { const dd = Math.max(Math.abs(a[i] - prev[i]), Math.abs(a[i + 1] - prev[i + 1]), Math.abs(a[i + 2] - prev[i + 2])); m.data[i] = Math.min(255, dd * 4); m.data[i + 1] = dd ? 40 : 0; m.data[i + 2] = 0; m.data[i + 3] = 255; }
      tc.putImageData(m, 0, 0); diff.diffPng = t.toDataURL('image/png');
      diff.prevSnap = prevSnap; diff.snap = snap;
    }
  }
  window.__px[key] = new Uint8ClampedArray(a); window.__snap[key] = snap;
  return { hash: h, clip: d && d.clip, frame: d && d.frame, disp: d && d.disp && d.disp.key, diff };
}, G, state, clockMs, key);

const squares = await page.evaluate('(function(){var p=window.SwoobahXLPlay.__play();return p.ghosts.map(function(g){return [g.col,g.row];});})()');
const states = [];
for (const G of [0, 1]) {
  const home = { col: squares[G][0], row: squares[G][1] };
  for (const dt of [0, 250, 700]) states.push({ G, s: { ...home, dir: null }, t: T0 + dt, label: `${G} idle+${dt}` });
  for (const t of [0.3, 1.1, 1.9]) states.push({ G, s: { ...home, dir: [0, 1], step: Math.floor(t), prog: +(t % 1).toFixed(2) }, t: T0 + 5000, label: `${G} move ${t}` });
  for (const dt of [50, 410]) states.push({ G, s: { ...home, dir: null, spookAtMs: T0 + 8000 }, t: T0 + 8000 + dt, label: `${G} power+${dt}` });
  for (const u of [10, 50]) states.push({ G, s: { ...home, dir: [-1, 0], prog: 0.1, moveInAtMs: T0 + 9000 }, t: T0 + 9000 + u, label: `${G} move_in+${u} (left)` });
  for (const u of [10, 50]) states.push({ G, s: { ...home, dir: null, moveOutAtMs: T0 + 9500 }, t: T0 + 9500 + u, label: `${G} move_out+${u}` });
}
const passes = ['p1', 'p2', 'p3', 'p4'];
const table = states.map((s) => ({ label: s.label, hashes: [], diffs: [] }));
let dumps = 0;
for (const pass of passes) {
  const order = pass === 'p3' ? [...states.keys()].reverse() : [...states.keys()];
  for (const i of order) {
    const st = states[i];
    const r = await paint(st.G, st.s, st.t, 'S' + i);
    table[i].hashes.push(r.hash);
    if (r.diff && r.diff.px) {
      dumps++;
      const tag = `${pass}-${st.label.replace(/[^a-z0-9]+/gi, '_')}`;
      writeFileSync(`${OUT}${tag}-prev.png`, Buffer.from(r.diff.prevPng.split(',')[1], 'base64'));
      writeFileSync(`${OUT}${tag}-cur.png`, Buffer.from(r.diff.curPng.split(',')[1], 'base64'));
      writeFileSync(`${OUT}${tag}-diff.png`, Buffer.from(r.diff.diffPng.split(',')[1], 'base64'));
      const a = JSON.parse(r.diff.prevSnap), b = JSON.parse(r.diff.snap), changed = [];
      for (const k of Object.keys(b)) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) changed.push(k);
      console.log(`DIFF ${pass} "${st.label}" px ${r.diff.px} maxΔ ${r.diff.maxDelta} bbox ${JSON.stringify(r.diff.bbox)} · state same: ${r.diff.snapSame}${changed.length ? ' · changed: ' + changed.join(',') : ''} · drawn ${r.clip}#${r.frame} ${r.disp}`);
      if (changed.length) for (const k of changed) console.log(`     ${k}: ${JSON.stringify(a[k]).slice(0, 300)}\n  -> ${JSON.stringify(b[k]).slice(0, 300)}`);
      table[i].diffs.push({ pass, px: r.diff.px, bbox: r.diff.bbox, changed });
    }
  }
  console.log(`pass ${pass} done`);
}
writeFileSync(OUT + 'diff-table.json', JSON.stringify({ states: table, dumps }, null, 1));
console.log('states with any pass-to-pass difference:', table.filter((t) => t.diffs.length).map((t) => t.label + ' ' + t.diffs.map((d) => d.pass).join('/')).join(' | ') || 'none');
await browser.close();

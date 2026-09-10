/* S44 · THE RIM SIDE UNDER THE FLIP — the static check for the "sheets in" run.
 *
 *   node serve.mjs 5188                       # one server per game (hygiene law)
 *   node tools/s41/_probe-rim-flip.mjs        # ghost 0 (cyan)
 *   GHOST=1 node tools/s41/_probe-rim-flip.mjs
 *
 * WHAT IT PROVES. A ghost's lava rim is drawn inside the same transform as its body, and a
 * LEFT-facing ghost is the side skin mirrored (scale(-1,1)). Before S44 the band side was chosen in
 * screen space and drawn in the mirrored space, so a left-facing ghost wore the rim on the side
 * AWAY from the magma. This probe parks the SAME ghost on the SAME square beside magma in three
 * facings — DOWN (front, no flip), RIGHT (side, no flip), LEFT (side, flipped) — paints each with
 * the pass on / off / plate-only, and measures, in the verifier's own terms (_rim_analyse.py:
 * CIE Lab, Δb* and ΔL* of the pass = on − off over the body's own pixels), which SCREEN third of
 * the body warmed. The law: the warm third is the same screen side in all three facings, it is
 * the side the magma is on, and the far third moves ≤ FAR_DL (the S37h bands are [1, 0.45, 0]).
 * Done on a square with magma to the ghost's screen LEFT and one with magma to its RIGHT.
 *
 * Squares are found exactly as the verifier's _probe-rim-g.mjs finds them (bounce s ≥ 0.95, the
 * bounce direction projected through the plane axes, |vy| < 0.3 |vx|). Flicker is off so the
 * amplitude is the pass's own; the display cache is warmed first so no fallback frame is measured.
 * Headed Chrome (device truth). Never asserts money, never steps the game. Exit 1 on a failure. */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const G = Number(process.env.GHOST || 0);
const OUT = 'output/live-s41/rim-flip/';
const T = 30000;            // the clock pin; any value, the flicker is off
const FAR_DL = 0.75;        // the far third may move at most this much L* (band weight 0 there)
const NEAR_DL = 1.5;        // the near third must move at least this much L* (LB5's floor is 0.35 on the whole body)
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
/* every warm sheet of this figure must hold its source rim before anything is measured */
await page.waitForFunction(`(function(){ var C = window.SwoobahXLPlay.__castS41(); var fig = C.ghosts['${G}'];
  var S = window.SwoobahCastS41.__sheets()[fig], n = 0; for (var c in S) for (var s in S[c]) if ((c === 'idle' || c === 'move') && S[c][s].rim) n++; return n >= 6; })()`, { timeout: 60000 });
await page.evaluate('window.pinDrift(0)');
await page.evaluate(`(function(){ var P = window.SwoobahXLPlay; P.startRound(); P.__pinClock(${T}); })()`);
await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
await page.evaluate('(function(){ window.requestAnimationFrame = function () { return 0; }; })()');
await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()', { polling: 250, timeout: 120000 });
/* on a 2x set the display copies carry their own rim, baked AFTER the copy lands: wait for every
 * display record of a warm sheet of this figure to hold it (a no-op on a 1x set: no records) */
await page.waitForFunction(`(function(){ var C = window.SwoobahXLPlay.__castS41(); var fig = C.ghosts['${G}'];
  var S = window.SwoobahCastS41.__sheets()[fig]; for (var c in S) for (var s in S[c]) { var L = S[c][s].disp; if (!L || (c !== 'idle' && c !== 'move')) continue;
  for (var q = 0; q < L.length; q++) if (L[q].img && !L[q].rim) return false; } return true; })()`, { polling: 250, timeout: 120000 });
const cast = await page.evaluate('window.SwoobahXLPlay.__castS41()');
const FIG = cast.ghosts[String(G)];
console.log('figure', FIG, 'dispCache', JSON.stringify({ built: cast.dispCache.built, off: cast.dispCache.off, mb: cast.dispCache.totalMb }));

/* 1 · the two squares: magma to the ghost's screen LEFT and screen RIGHT (the verifier's method) */
const squares = await page.evaluate(() => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, rows = [];
  for (let r = 0; r < B.MOVE.rows; r++) for (let c = 0; c < B.MOVE.cols; c++) {
    const lb = P.__lavaBounce(c, r); if (!lb || lb.s < 0.95) continue;
    const a = B.cellToScreen(c, r), bx = B.cellToScreen(c + 1, r), by = B.cellToScreen(c, r + 1);
    const ex = [bx[0] - a[0], bx[1] - a[1]], ey = [by[0] - a[0], by[1] - a[1]];
    const vx = ex[0] * lb.dx + ey[0] * lb.dy, vy = ex[1] * lb.dx + ey[1] * lb.dy;
    rows.push({ c, r, s: +lb.s.toFixed(3), vx: +vx.toFixed(2), vy: +vy.toFixed(2), horiz: Math.abs(vx) >= Math.abs(vy) });
  }
  const pick = (sign) => rows.filter((q) => q.horiz && Math.sign(q.vx) === sign && Math.abs(q.vy) < 0.3 * Math.abs(q.vx))
    .sort((p, q) => sign * (q.vx - p.vx))[0];
  return { n: rows.length, vxPos: pick(1), vxNeg: pick(-1) };
});
console.log('squares', JSON.stringify(squares));

/* 2 · paint the ghost parked on (c,r) in a facing, with the pass on / off / the plate alone, and
 *     return the drawn rect's pixels as an RGBA array (small: the rect plus a margin) */
const shot = (sq, dir, mode) => page.evaluate((sq, dir, mode, G, T) => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(); if (!p.ghosts) P.update(16);
  const g = p.ghosts[G];
  Object.assign(g, { col: sq.c, row: sq.r, dir: dir, pdir: null, prog: 0, step: 0,
                     strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 });
  p.tik = null;
  P.__lavaBounceOff(mode === 'off'); P.__lavaFlickerOff(true); P.__ghostsVisible(mode !== 'plate');
  P.__pinClock(T);
  const cv = document.getElementById('screen'), c = cv.getContext('2d');
  B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(c);
  const d = P.__s41Drawn(G);
  P.__lavaBounceOff(false); P.__lavaFlickerOff(false); P.__ghostsVisible(true);
  const R = d.rect, M = 6;
  const x0 = Math.floor(R[0] - M), y0 = Math.floor(R[1] - M), w = Math.ceil(R[2] + 2 * M), h = Math.ceil(R[3] + 2 * M);
  const id = c.getImageData(x0, y0, w, h);
  const t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').putImageData(id, 0, 0);
  return { data: Array.from(id.data), w, h, x0, y0, rect: R.map((v) => +v.toFixed(3)), png: t.toDataURL('image/png'),
           clip: d.clip, skin: d.skin, flip: d.flip, frame: d.frame, disp: d.disp, sq: d.sq };
}, sq, dir, mode, G, T);

const lab = (r, g, b) => {
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const R = f(r), Gg = f(g), Bl = f(b);
  let X = (0.4124 * R + 0.3576 * Gg + 0.1805 * Bl) / 0.95047, Y = 0.2126 * R + 0.7152 * Gg + 0.0722 * Bl, Z = (0.0193 * R + 0.1192 * Gg + 0.9505 * Bl) / 1.08883;
  const t = (v) => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
  X = t(X); Y = t(Y); Z = t(Z);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
};
/* Δ(on − off) of L*, a*, b*, per screen third of the BODY (the ghost's own pixels: |off − plate| ≥ 30
 * on any channel, the K1 idiom), thirds split by x across the drawn rect */
const thirds = (on, off, plate) => {
  const w = on.w, h = on.h, rx0 = on.rect[0] - on.x0, rw = on.rect[2];
  const acc = [0, 1, 2].map(() => ({ n: 0, dL: 0, db: 0, da: 0 }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const body = Math.max(Math.abs(off.data[i] - plate.data[i]), Math.abs(off.data[i + 1] - plate.data[i + 1]), Math.abs(off.data[i + 2] - plate.data[i + 2])) >= 30;
    if (!body) continue;
    const k = Math.min(2, Math.max(0, Math.floor((x - rx0) / rw * 3)));
    const A = lab(on.data[i], on.data[i + 1], on.data[i + 2]), Bv = lab(off.data[i], off.data[i + 1], off.data[i + 2]);
    acc[k].n++; acc[k].dL += A[0] - Bv[0]; acc[k].da += A[1] - Bv[1]; acc[k].db += A[2] - Bv[2];
  }
  return acc.map((a) => ({ n: a.n, dL: a.n ? +(a.dL / a.n).toFixed(3) : 0, da: a.n ? +(a.da / a.n).toFixed(3) : 0, db: a.n ? +(a.db / a.n).toFixed(3) : 0 }));
};

const NAMES = ['left', 'middle', 'right'];
const FACINGS = { down: [0, 1], right: [1, 0], left: [-1, 0] };
const out = { figure: FIG, squares, results: {}, errs };
let fails = 0;
for (const tag of ['vxPos', 'vxNeg']) {
  const sq = squares[tag];
  if (!sq) { fails++; console.log(`FAIL no square with magma ${tag === 'vxPos' ? 'to the +x' : 'to the -x'} side of the ghost among ${squares.n} candidates - nothing measured`); continue; }
  const rows = {};
  for (const [facing, dir] of Object.entries(FACINGS)) {
    const on = await shot(sq, dir, 'on'), off = await shot(sq, dir, 'off'), plate = await shot(sq, dir, 'plate');
    for (const [m, r] of [['on', on], ['off', off]]) writeFileSync(`${OUT}${FIG}-${tag}-${facing}-${m}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
    const th = thirds(on, off, plate);
    const warm = th.map((t, i) => [t.dL, i]).sort((a, b) => b[0] - a[0])[0][1];
    const far = warm === 0 ? 2 : warm === 2 ? 0 : -1;
    rows[facing] = { clip: on.clip, skin: on.skin, flip: on.flip, frame: on.frame, disp: on.disp, rect: on.rect,
                     thirds: th, warmThird: NAMES[warm], farThird: far >= 0 ? NAMES[far] : null };
    console.log(`${tag} (${sq.c},${sq.r} vx ${sq.vx}) ${facing.padEnd(5)} ${on.clip}/${on.skin}${on.flip ? ' FLIP' : ''}  ` +
      th.map((t, i) => `${'LMR'[i]}: dL ${t.dL.toFixed(2)} db ${t.db.toFixed(2)} (${t.n}px)`).join('  ') + `  -> warm ${rows[facing].warmThird}`);
  }
  /* THE LAW: the same warm side in every facing; the far third quiet; the near third moved */
  const sides = new Set(Object.values(rows).map((r) => r.warmThird));
  const same = sides.size === 1 && !sides.has('middle');
  const quiet = Object.values(rows).every((r) => r.farThird && Math.abs(r.thirds[NAMES.indexOf(r.farThird)].dL) <= FAR_DL);
  const moved = Object.values(rows).every((r) => r.thirds[NAMES.indexOf(r.warmThird)].dL >= NEAR_DL);
  const verdict = same && quiet && moved;
  if (!verdict) fails++;
  out.results[tag] = { square: sq, rows, same, quiet, moved, verdict };
  console.log(`${verdict ? 'ok  ' : 'FAIL'} ${tag}: warm side ${[...sides].join('/')} in all three facings=${same} · far third <= ${FAR_DL} L*=${quiet} · near third >= ${NEAR_DL} L*=${moved}`);
}
/* the two squares must warm on OPPOSITE screen sides (magma left vs magma right) */
if (out.results.vxPos && out.results.vxNeg) {
  const a = out.results.vxPos.rows.down.warmThird, b = out.results.vxNeg.rows.down.warmThird;
  const opposite = a !== b && a !== 'middle' && b !== 'middle';
  if (!opposite) fails++;
  console.log(`${opposite ? 'ok  ' : 'FAIL'} the two squares warm opposite sides: vxPos ${a} · vxNeg ${b}`);
  out.opposite = opposite;
}
writeFileSync(OUT + 'rim-flip.json', JSON.stringify(out, null, 1));
console.log(fails ? `RED - ${fails} failure(s)` : 'GREEN - the rim lands on the lava-facing screen side in every facing', '· pageerrors', errs.length);
await browser.close();
process.exit(fails ? 1 : 0);

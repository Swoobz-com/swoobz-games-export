/* PROBE 5 — the REAL on-screen geometry, read off the LIVE game at Pixel 7.
 * Nothing recomputed: it calls SwoobahGame.VIEW's own projection functions,
 * which is the whole reason they are exported (game.js:2931).
 *
 * Usage: node output/marble/probe5-livegeom.mjs [port]   (default 5231)
 */
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5231';
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 900));

const g = await p.evaluate(() => {
  const V = window.SwoobahGame.VIEW;
  const cv = document.getElementById('screen');
  const st = document.getElementById('stage');
  const cs = getComputedStyle(st);
  const rows = [];
  for (const r of [0, 1, 12, 25, 37, 48, 49]) {
    const c12 = V.cell(12, r);
    rows.push({
      row: r,
      tileW: c12.x1 - c12.x0,
      rowH: c12.y1 - c12.y0,
      s: c12.s,
      spanX: V.povX(V.COLS, r + 1) - V.povX(0, r + 1),
    });
  }
  return {
    VIEW_W: V.W, VIEW_H: V.H, TILE: V.TILE, COLS: V.COLS, ROWS: V.ROWS,
    BOARD_W: V.BOARD_W, BOARD_H: V.BOARD_H, BOARD_PX_H: V.BOARD_PX_H,
    WALL: V.WALL, dscale: V.scale(),
    dpr: window.devicePixelRatio,
    canvas: { w: cv.width, h: cv.height, cssW: cv.getBoundingClientRect().width, cssH: cv.getBoundingClientRect().height },
    stagePad: [cs.paddingLeft, cs.paddingRight], stageW: st.clientWidth,
    rows,
  };
});
await b.close();

writeFileSync('output/marble/probe5-livegeom.json', JSON.stringify(g, null, 1));
console.log(JSON.stringify(g, null, 1));
console.log('\n-- derived, in DEVICE px (what the phone actually shows) --');
console.log('dscale (device px per logical px):', g.dscale.toFixed(4));
for (const r of g.rows) {
  console.log(`  row ${String(r.row).padStart(2)}  tile ${(r.tileW * g.dscale).toFixed(2)} wide x ${(r.rowH * g.dscale).toFixed(2)} tall device px   (logical ${r.tileW.toFixed(3)} x ${r.rowH.toFixed(3)})  s=${r.s.toFixed(4)}`);
}
const near = g.rows[g.rows.length - 1], far = g.rows[0];
console.log(`\n  near/far tile WIDTH ratio  = ${(near.tileW / far.tileW).toFixed(4)}   (POV_KX = 1.3125)`);
console.log(`  near/far row  HEIGHT ratio = ${(near.rowH / far.rowH).toFixed(4)}   (POV_KY = 1.500)`);
console.log(`  wall extrusion = ${g.WALL} logical = ${(g.WALL * g.dscale).toFixed(2)} device px, CONSTANT at every depth`);
console.log(`  a NEAR tile draws ${(near.rowH / near.tileW).toFixed(4)} tall per unit wide  -> the ground squash the art must match`);
console.log(`  a FAR  tile draws ${(far.rowH / far.tileW).toFixed(4)} tall per unit wide`);

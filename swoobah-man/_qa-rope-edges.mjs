/* LOOK AT THE ROPE ON ALL FOUR EDGES — the picture the composition decision needs.
 *
 *   node _qa-rope-edges.mjs
 *
 * Not a gate. A CAMERA. It exists because the rope's composition is EDGE-DEPENDENT:
 * the whole assembly points OUTWARD so it can never cover a dot, which reads as a
 * hang on a top-edge cell and — with the first anchor — as a flat smear on a
 * side-edge cell. One screenshot cannot show an edge-dependent defect. Four can.
 *
 * It drives REAL rounds through the page's own entry point until it has found a
 * rope cell whose outward direction is up, down, left and right, and photographs
 * each one with the rope LIVE. No cell is hard-coded: LEGAL_ROPE is derived from
 * Tim's own map, and a literal here would rot the first time that map moves.
 *
 * The round is driven with R.eatDot on the live state rather than by walking the
 * player. The rope drops on a DOT COUNT, not on a position, so the walk is not
 * what this picture is about — and driving it directly makes the sweep fast
 * enough to run every time the art changes.
 */

import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/rope-preview/';
const TAG = (process.argv[2] || 'C2').replace(/[^\w-]/g, '');
const PORT = 5890 + (process.pid % 60);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };

const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    const body = readFileSync(join(process.cwd(), rel));
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch { r.writeHead(404); r.end('not found'); }
});

/* Page-side: advance through rounds until a NOT-YET-SEEN outward direction turns
 * up, and stop with that round STANDING so Node can photograph it. */
const NEXT = `(async function (already) {
 try {
  const R = window.SwoobahXLRound, P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
  P.__setManual(true);
  for (let attempt = 1; attempt <= 200; attempt++) {
    const st0 = P.roundState();
    if (st0.phase.kind === 'game' || st0.phase.kind === 'runup') R.forfeitRound(st0);
    await P.startRound();
    const st = P.roundState();
    if (st.phase.kind !== 'runup') return { done: true, why: 'cannot start: ' + st.phase.kind };
    let guard = 0;
    while (st.phase.kind === 'runup' && guard++ < 4000) {
      if (R.eatDot(st) === 'stall') await R.pumpTapes(st);
    }
    if (st.phase.kind !== 'game') continue;                 // died in the run-up
    const cell = P.ropeCell(), nb = P.ropeNeighbourCell();
    if (!cell || !nb) continue;
    const out = [Math.sign(cell[0] - nb[0]), Math.sign(cell[1] - nb[1])];
    const key = out[1] < 0 ? 'up' : out[1] > 0 ? 'down' : out[0] < 0 ? 'left' : 'right';
    if (already.indexOf(key) >= 0) continue;
    P.repaint();
    const xy = B.cellToScreen(cell[0], cell[1]);
    return { done: false, key: key, cell: cell, out: out,
             x: Math.round(xy[0]), y: Math.round(xy[1]),
             live: R.ropeIsLive(st), meter: String(P.hud().multiplierBps), attempt: attempt };
  }
  return { done: true, why: 'swept 200 rounds without a new direction' };
 } catch (e) { return { done: true, why: 'THREW: ' + (e && e.message) }; }
})`;

let browser;
try {
  if (!existsSync(CHROME)) throw new Error(`Chrome is not at ${CHROME}`);
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(PORT, r));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });

  const art = await page.evaluate('window.SwoobahXLPlay.__artReady()');
  console.log(`\n  art loaded: ${JSON.stringify(art)}`);
  if (!art.rope) console.log('  ⚠ THE ROPE SPRITE IS NOT LOADED — every shot below is the FALLBACK CIRCLE, not the art.');

  const canvas = await page.$('canvas');
  const box = await canvas.boundingBox();
  const seen = [];
  for (let i = 0; i < 4; i++) {
    const r = await page.evaluate(`(${NEXT})(${JSON.stringify(seen)})`);
    if (r.done) { console.log(`  sweep stopped: ${r.why}`); break; }
    seen.push(r.key);
    const W = 460, H = 400;
    const clip = {
      x: Math.max(box.x, Math.min(box.x + box.width - W, box.x + r.x - W / 2)),
      y: Math.max(box.y, Math.min(box.y + box.height - H, box.y + r.y - H / 2)),
      width: W, height: H,
    };
    await page.screenshot({ path: `${OUT}${TAG}-edge-${r.key}.png`, clip });
    await page.screenshot({ path: `${OUT}${TAG}-edge-${r.key}-full.png` });
    console.log(`  ${r.key.padEnd(5)} cell [${r.cell}] outward [${r.out}] · rope live ${r.live} · meter ${r.meter} · found on round ${r.attempt}`);
  }
  console.log(`\n  wrote ${seen.length} of 4 directions: ${seen.join(', ') || 'none'}`);
  if (errs.length) console.log('  PAGE ERRORS: ' + errs.slice(0, 3).join(' · '));
  process.exit(0);
} catch (e) {
  console.error('  SHOT ERROR:', (e && e.stack) || e);
  process.exit(1);
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}

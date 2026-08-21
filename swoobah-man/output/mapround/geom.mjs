/* geom.mjs — WHAT IS ONE TILE WORTH, ON A REAL PHONE, AT EACH CANDIDATE WIDTH?
 *
 * Every number here is READ OFF A LIVE PAGE: the stage's computed padding, the
 * canvas' CSS width, devicePixelRatio, and the renderer's own VIEW geometry.
 * Nothing is recomputed in node from a constant scraped out of a comment —
 * which is exactly how HANDOFF:3316's "14.6px on a 412px phone" stopped being
 * true without anything noticing.
 *
 * It runs the SHIPPED 25x50 board first (so the arithmetic can be checked
 * against a number that already exists) and then three SCAFFOLD boards at
 * 27x31 / 28x31 / 29x31. The scaffolds author nothing — see board.mjs.
 *
 *   node output/mapround/geom.mjs
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scaffold } from './board.mjs';
import { serve, assertTook } from './serve.mjs';
import { launch, openPage, DEVICES, LAYOUT_PROBE } from './pose.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 5841);
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

const BOARDS = [
  { tag: 'SHIPPED 25x50', W: 25, H: 50, scaffold: false },
  { tag: 'scaffold 27x31', W: 27, H: 31, scaffold: true },
  { tag: 'scaffold 28x31', W: 28, H: 31, scaffold: true },
  { tag: 'scaffold 29x31', W: 29, H: 31, scaffold: true },
];

const rows = [];
let browser = null, server = null;
try {
  browser = await launch();
  for (const b of BOARDS) {
    const sub = b.scaffold ? { mazeSrc: (await scaffold(b.W, b.H)).src } : {};
    server = await serve(PORT, sub);
    try {
      for (const dk of ['pixel7', 'iphone14']) {
        const page = await openPage(browser, PORT, DEVICES[dk]);
        try {
          await assertTook(page, { COLS: b.W, ROWS: b.H, scaffold: b.scaffold || undefined });
          const g = await page.evaluate(LAYOUT_PROBE);
          rows.push({ board: b.tag, device: dk, ...g });
        } finally { await page.close(); }
      }
    } finally { await new Promise((r) => server.close(r)); server = null; }
  }

  say('');
  say('================================================================================');
  say('  GEOM — the on-screen scale of one tile, MEASURED on a live page');
  say('================================================================================');
  say('');
  say('  board            device     innerW  pad  availW   cssW  dpr   VIEW_W  dscale   tile CSS  tile dev');
  say('  ' + '-'.repeat(104));
  for (const r of rows) {
    say(`  ${r.board.padEnd(16)} ${r.device.padEnd(9)} ${String(r.innerW).padStart(6)} ` +
        `${String(r.padL + r.padR).padStart(4)} ${r.availW.toFixed(1).padStart(7)} ` +
        `${r.cssW.toFixed(1).padStart(6)} ${r.dpr.toFixed(3).padStart(5)} ` +
        `${String(r.VIEW_W).padStart(7)} ${r.dscale.toFixed(4).padStart(7)} ` +
        `${r.tileCSS.toFixed(3).padStart(10)} ${r.tileDev.toFixed(2).padStart(9)}`);
  }

  say('');
  say('  ── HANDOFF:3316 — "28 keeps the on-screen tile at 14.6px on a 412px phone" ──');
  const p7 = rows.filter((r) => r.device === 'pixel7');
  const ship = p7.find((r) => r.COLS === 25);
  const c28 = p7.find((r) => r.COLS === 28);
  say(`  MEASURED availW on a 412x915 Pixel 7:  ${ship.availW.toFixed(2)} CSS px` +
      `   (stage clientWidth ${ship.stageClientW} - padding ${ship.padL}+${ship.padR})`);
  say(`  the naive arithmetic the prose implies: availW / COLS = ${(ship.availW / 28).toFixed(3)} at 28 cols,` +
      ` ${(ship.availW / 27).toFixed(3)} at 27`);
  say(`  THE RENDERER DOES NOT DIVIDE BY COLS. VIEW_W = COLS*TILE + 2*PAD, so the tile is`);
  say(`      tile_css = TILE * cssW / (COLS*TILE + 2*PAD)`);
  say(`  MEASURED at 28 cols on this phone: ${c28.tileCSS.toFixed(3)} CSS px` +
      `   (the prose says 14.6; the naive 396/28 says ${(ship.availW / 28).toFixed(2)})`);
  say('');
  say('  ── WHERE THE TILE COMES FROM, term by term (all MEASURED on the pixel7 page) ──');
  for (const r of p7) {
    /* WIDTH binds iff availW is the smaller term. cssW itself is 0.19 px LARGER
     * than availW on this phone because resize() rounds to whole DEVICE px
     * (396 * 2.625 = 1039.5 -> 1040 -> 396.19), so comparing cssW to availW
     * answers the wrong question. */
    const boundW = r.availW <= r.availH * (r.VIEW_W / r.VIEW_H);
    say(`  ${r.board.padEnd(16)} cssW ${r.cssW.toFixed(1)} = min(availW ${r.availW.toFixed(1)}, ` +
        `availH*${(r.VIEW_W / r.VIEW_H).toFixed(4)} = ${(r.availH * r.VIEW_W / r.VIEW_H).toFixed(1)})` +
        `  -> ${boundW ? 'WIDTH binds' : 'HEIGHT binds'}`);
  }
  say('');
  say('  NOTE ON PAD: PAD is 1 LOGICAL px each side (js/game.js:297), so it is 2 of');
  say('  VIEW_W whatever the width is — its share of the board shrinks as COLS grows,');
  say('  which is why the naive availW/COLS and the true expression converge slowly.');

  writeFileSync(join(HERE, 'GEOM.json'), JSON.stringify(rows, null, 2));
  writeFileSync(join(HERE, 'GEOM.txt'), L.join('\n') + '\n');
  say('');
  say('  wrote GEOM.json + GEOM.txt');
} catch (e) {
  say('FAILED: ' + e.stack);
  writeFileSync(join(HERE, 'GEOM.txt'), L.join('\n') + '\n');
  process.exitCode = 1;
} finally {
  if (server) await new Promise((r) => server.close(r));
  if (browser) await browser.close();
}

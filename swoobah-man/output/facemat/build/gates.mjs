/* gates.mjs — PREREG-3c B2's TWO CLAUSES, RE-RUN WITH THE FACE ON AND ON THE
 * 31-ROW SCAFFOLDS.
 *
 * WHY THIS FILE EXISTS RATHER THAN A RE-RUN OF output/face3c/census3c.mjs.
 * Three reasons, all of them stated rather than implied:
 *   1. census3c.mjs WRITES output/face3c/CENSUS3C.{txt,json}, which is a
 *      PUBLISHED record of a different round and is cited from js/game.js.
 *      A concurrent agent owns output/; overwriting its files to get my own
 *      numbers is not a re-run, it is a clobber.
 *   2. census3c.mjs serves the SHIPPED 25x50 board only. The map round's gate
 *      has to be measured on the 31-ROW SCAFFOLDS, which need js/maze.js
 *      substituted at serve time.
 *   3. its port (5479) is not in this round's block.
 * THE STATISTIC IS NOT RE-IMPLEMENTED. `_kit.txt` is census3c.mjs:31-160
 * extracted BYTE-FOR-BYTE by a script (not retyped), so `legibility` and
 * `veins` here are the same code — itself a transcription of
 * _qa-lavatex.mjs:482-546 via output/joint/census.mjs.
 *
 * THE SCAFFOLDS ARE output/mapround/board.mjs's `scaffold(W,H)`, imported, so
 * they are the SAME measurement surfaces the map round already built and NOT a
 * second generator. NOTHING UNDER js/ IS EDITED BY THIS FILE and no layout is
 * authored — a scaffold is makePac(W,H) at the default seed.
 *
 * OWN PORT 5900-5919. Server closed in a finally. Writes only in build/.
 *   node output/facemat/build/gates.mjs
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer as netServer } from 'node:net';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { CHROME, PIN_ARGS } from '../../pitch/grab.mjs';
import { scaffold, REPO } from '../../mapround/board.mjs';
import { assertTook } from '../../mapround/serve.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');

/* the KIT, extracted verbatim from census3c.mjs — see the header */
const KIT_SRC = readFileSync(join(HERE, '_kit.txt'), 'utf8');
const KIT = KIT_SRC.slice(KIT_SRC.indexOf('`') + 1, KIT_SRC.lastIndexOf('`'));

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

function portFree(port) {
  return new Promise((res) => {
    const s = netServer();
    s.once('error', () => res(false));
    s.once('listening', () => s.close(() => res(true)));
    s.listen(port, '127.0.0.1');
  });
}
let PORT = 0;
for (let p = 5900; p <= 5919; p++) if (await portFree(p)) { PORT = p; break; }
if (!PORT) throw new Error('no free port in 5900-5919');

/** js/game.js ALWAYS from disk — this round's whole point is the built board.
 *  Only js/maze.js is substituted, and only when a scaffold is asked for. */
let MAZE = null;
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (MAZE && rel === '/js/maze.js') {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      return res.end(MAZE);
    }
    const p = join(REPO, normalize(rel).replace(/^([/\\])+/, ''));
    if (!p.startsWith(REPO)) { res.writeHead(403).end(); return; }
    const b = await readFile(p);
    res.writeHead(200, { 'content-type': TYPES[extname(p).toLowerCase()] || 'application/octet-stream',
                         'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
});
await new Promise((r, j) => { server.once('error', j); server.listen(PORT, '127.0.0.1', r); });

const gameBlob = createHash('sha256').update(readFileSync(join(REPO, 'js', 'game.js'))).digest('hex').slice(0, 12);

/* ── THE ARMS. Each is ONE line of hook calls, run with `R` = VIEW.RECESS. ──
 * `face(false)` is the control the whole ladder hangs off: it must show the
 * census LOW and the veins ALIVE, or neither clause has an instrument. */
const ARMS = [
  ['S0 face OFF (control)', 'face(false);'],
  ['v1 material, gated   ', 'face(true); R.faceSeamEmit(false); R.faceSeamG(0);'],
  ['v2 material, gated   ', 'face(true);'],
  ['v2 material, UNGATED ', 'face(true); R.faceGate(9, 9);'],
];
/* the boards. `null` = js/maze.js from disk, i.e. the shipped 25x50. */
const BOARDS = [
  ['SHIPPED 25x50', null, 4],
  ['SCAFFOLD 28x31', [28, 31], 4],
  ['SCAFFOLD 27x31', [27, 31], 2],
  ['SCAFFOLD 29x31', [29, 31], 2],
];

const CSS_W = 377, DPR = 2.625, DEV_W = Math.round(CSS_W * DPR);   // census3c.mjs:24
const SPOT = { col: 12, row: 25 };                                  // census3c.mjs:25

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...PIN_ARGS], protocolTimeout: 900000 });
const OUT = [];
try {
  say('FACE MATERIAL v2 — THE GATES, WITH THE FACE ON, ON THE 31-ROW SCAFFOLDS');
  say('='.repeat(118));
  say(`js/game.js sha256[0:12] ${gameBlob}   port ${PORT}   board at ${DEV_W} device px shown at ${CSS_W} CSS px`);
  say('STATISTIC: census3c.mjs:31-160 extracted BYTE-FOR-BYTE (_kit.txt), itself _qa-lavatex.mjs:482-546.');
  say('BOUND    : PREREG-3c B2 — ROUTE-vs-LAVA above 40 of 1150 STOPS THE ROUND. On a scaffold the');
  say('           cell count is not 1150, so the bound is carried as a RATE and the raw count is printed.');
  say('SCAFFOLDS: output/mapround/board.mjs scaffold(W,H) = makePac(W,H) at the default seed. No layout');
  say('           is authored here; a scaffold is a measurement surface (board.mjs header).');
  say('');

  for (const [bname, shape, nArms] of BOARDS) {
    MAZE = null;
    let want = {};
    if (shape) {
      const S = await scaffold(shape[0], shape[1]);
      MAZE = S.src;
      want = { COLS: shape[0], ROWS: shape[1], scaffold: true };
    }
    say(`── ${bname} ${'─'.repeat(110 - bname.length)}`);
    say('  arm                      face px    cells   wall   open   WRONG   rate/1150   err%   gap    SHUFFLED');
    for (const [tag, set] of ARMS.slice(0, nArms)) {
      const page = await browser.newPage();
      page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
      await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
      await page.waitForFunction(() => {
        const g = window.SwoobahGame;
        return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.TEX && g.VIEW.TEX.bakes() >= 1);
      }, { timeout: 40000 });
      /* THE SECOND HALF OF THE PROOF — the page's own geometry, read back. A
       * substitution that silently did nothing is this project's recurring
       * defect and `assertTook` throws rather than measuring the wrong board. */
      if (shape) await assertTook(page, want);
      await page.evaluate(`(function(){var R=window.SwoobahGame.VIEW.RECESS; R.${set}}())`);
      await page.evaluate(KIT);
      const r = await page.evaluate((DEV_W, CSS_W, SPOT) => ({
        M: window.SwoobahGame.VIEW.RECESS.M,
        face: window.SwoobahGame.VIEW.RECESS.face(),
        gate: window.SwoobahGame.VIEW.RECESS.faceGate(),
        seamG: window.SwoobahGame.VIEW.RECESS.faceSeamG(),
        seamEmit: window.SwoobahGame.VIEW.RECESS.faceSeamEmit(),
        cols: window.SwoobahGame.VIEW.COLS, rows: window.SwoobahGame.VIEW.ROWS,
        live: window.__J.legibility(true, false, DEV_W, CSS_W, SPOT),
        ctl: window.__J.legibility(true, true, DEV_W, CSS_W, SPOT),
        veins: window.__J.veins(DEV_W),
        counts: window.SwoobahGame.VIEW.RECESS.counts(),
      }), DEV_W, CSS_W, SPOT);
      await page.close();
      const rate = 1150 * r.live.wrong / r.live.cells;
      OUT.push({ board: bname, tag: tag.trim(), rate, ...r });
      say(`  ${tag}  ${String(r.counts ? r.counts.face : 'n/a').padStart(8)}   ${String(r.live.cells).padStart(5)}  ${String(r.live.lavaN).padStart(5)}  ${String(r.live.openN).padStart(5)}   ` +
          `${String(r.live.wrong).padStart(5)}   ${f(rate, 1).padStart(9)}  ${f(r.live.errPct, 2).padStart(5)}  ${f(r.live.gapRatio, 3)}   ${String(r.ctl.wrong).padStart(5)}`);
    }
    say('  B2 CLAUSE 1 — THE VEIN DOWN EVERY 1-CELL WALL, same whole-board frame:');
    say('  arm                      HORIZONTAL n / dead / med / p10        VERTICAL n / dead / med / p10');
    for (const o of OUT.filter((x) => x.board === bname))
      say(`  ${o.tag.padEnd(21)}  ${String(o.veins.nH).padStart(9)} /${String(o.veins.deadH).padStart(5)} / ${f(o.veins.medH, 4)} / ${f(o.veins.p10H, 4)}` +
          `      ${String(o.veins.nV).padStart(8)} /${String(o.veins.deadV).padStart(5)} / ${f(o.veins.medV, 4)} / ${f(o.veins.p10V, 4)}`);
    say('');
  }
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}

say('='.repeat(118));
say('READING IT.');
for (const bname of BOARDS.map((b) => b[0])) {
  const rows = OUT.filter((o) => o.board === bname);
  if (!rows.length) continue;
  const s0 = rows[0];
  say(`  ${bname}: control (face OFF) ${s0.live.wrong} of ${s0.live.cells} = ${f(s0.rate, 1)}/1150, veins dead ${s0.veins.deadH}H ${s0.veins.deadV}V`);
  for (const o of rows.slice(1))
    say(`    ${o.tag.padEnd(21)} ${String(o.live.wrong).padStart(4)} of ${o.live.cells} = ${f(o.rate, 1).padStart(6)}/1150  ` +
        `${o.rate > 40 ? '*** OVER THE 40/1150 BOUND ***' : 'under the bound'}   veins dead ${o.veins.deadH}H ${o.veins.deadV}V` +
        `${o.veins.deadH > s0.veins.deadH || o.veins.deadV > s0.veins.deadV ? '  *** WORSE THAN THE CONTROL ***' : ''}`);
}
say('');
say('THE SHUFFLED CONTROL is the must-fail arm on the census: the same brightnesses with a labelling');
say('that means nothing. It must be FAR above every live count or the statistic is not reading labels.');
const worstLive = Math.max(...OUT.map((o) => o.live.wrong));
const bestCtl = Math.min(...OUT.map((o) => o.ctl.wrong));
say(`  worst LIVE ${worstLive}   best SHUFFLED ${bestCtl}   ${bestCtl > worstLive ? 'PASS — every control went red.' : '*** A CONTROL DID NOT GO RED ***'}`);
writeFileSync(join(HERE, 'GATES-CENSUS.json'), JSON.stringify(OUT, null, 1));
writeFileSync(join(HERE, 'GATES-CENSUS.txt'), L.join('\n') + '\n');

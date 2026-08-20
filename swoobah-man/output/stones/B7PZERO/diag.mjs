/* diag.mjs — WHY DID SUB-IDENTITY FAIL? Measured, not argued.
 *
 *   node --max-old-space-size=8192 output/stones/B7PZERO/diag.mjs
 *
 * bar.mjs's declared control SUB-IDENTITY — the substituting server with NO
 * substitution applied must return a frame byte-identical to the main page's —
 * came back 8d10ba5e... against 2db84fc7..., with the SAME camera hash. Two
 * terms are then possible and they are told apart by ONE picture, not by a
 * story:
 *
 *   A  a SECOND ORIGIN IS A COLD ORIGIN. grab.mjs's warm-up page is opened
 *      against ONE port. The substituting server is a DIFFERENT origin, so its
 *      first page pays the cold font / image-decode / canvas cost that A4-1(a)
 *      added the warm-up to remove. If this is the term, warming the second
 *      origin the same way closes it, and the diff before the warm-up is the
 *      HUD-text-shaped residual that A4-1 already measured at 487-1570 px.
 *   B  something about the substituted DOCUMENT changes the board. If this is
 *      the term, the diff is board-shaped and the whole substitution path is
 *      unusable for measurement, and COB_CONTACT / COB_GROUT_D stay UNMEASURED.
 *
 * It prints the differing-pixel count, the max channel delta and the bounding
 * box of the difference, and then re-runs the identity WITH the second origin
 * warmed. Nothing here is a bar; it decides which of two repairs is right.
 */
import { serveRepo, launch, warmup, grabOurs } from '../../pitch/grab.mjs';
import { shoot } from '../shot.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { extname, dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const PORT = 5975, PORT_SUB = 5976;
const out = [];
const say = (s = '') => { out.push(s); console.log(s); };

const INDEX_SRC = await readFile(join(ROOT, 'index.html'), 'utf8');
const SHIP_SRC = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
const SUB_INDEX = INDEX_SRC.replace('<script src="js/game.js"></script>', '<script src="/_sub-game.js"></script>');
let SUB_SRC = SHIP_SRC;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const subServer = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }); res.end(SUB_INDEX); return; }
    if (rel === '/_sub-game.js') { res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' }); res.end(SUB_SRC); return; }
    const p = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!p.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(p);
    res.writeHead(200, { 'content-type': TYPES[extname(p).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT_SUB);

function cmp(a, b) {
  let n = 0, mx = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (let i = 0, p = 0; i < a.d.length; i += 4, p++) {
    const d = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]), Math.abs(a.d[i + 2] - b.d[i + 2]), Math.abs(a.d[i + 3] - b.d[i + 3]));
    if (!d) continue;
    n++; if (d > mx) mx = d;
    const x = p % a.w, y = (p / a.w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { n, mx, box: n ? [x0, y0, x1, y1] : null, tot: a.w * a.h };
}

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  say('DIAG — why SUB-IDENTITY failed');
  say('='.repeat(80));

  const a0 = async (port) => {
    const p = await browser.newPage();
    try {
      const g = await grabOurs(p, port);
      return await shoot(p, g.P, { crack: 'RESTORE', ao: 0 });
    } finally { await p.close(); }
  };

  const main1 = await a0(PORT);
  const sub1 = await a0(PORT_SUB);          // second origin, NOT warmed
  say(`  main  origin :${PORT}      ${main1.sha.slice(0, 16)}...  cam ${main1.cam}  black ${main1.black}`);
  say(`  sub   origin :${PORT_SUB} (cold) ${sub1.sha.slice(0, 16)}...  cam ${sub1.cam}  black ${sub1.black}`);
  const d1 = cmp(main1, sub1);
  say(`  DIFF  ${d1.n} of ${d1.tot} px (${(100 * d1.n / d1.tot).toFixed(4)}%)  maxdelta ${d1.mx}  box ${JSON.stringify(d1.box)}`);
  say('');

  say('  now WARM THE SECOND ORIGIN the same way A4-1(a) warms the first, and repeat');
  await warmup(browser, PORT_SUB);
  const sub2 = await a0(PORT_SUB);
  const d2 = cmp(main1, sub2);
  say(`  sub   origin :${PORT_SUB} (warm) ${sub2.sha.slice(0, 16)}...  cam ${sub2.cam}  black ${sub2.black}`);
  say(`  DIFF  ${d2.n} of ${d2.tot} px (${(100 * d2.n / d2.tot).toFixed(4)}%)  maxdelta ${d2.mx}  box ${JSON.stringify(d2.box)}`);
  say('');
  /* and a same-origin repeat, so "two pages differ" is separated from "two
   * ORIGINS differ" — the main port has been warm since the launch. */
  const main2 = await a0(PORT);
  const d3 = cmp(main1, main2);
  say(`  CONTROL, same origin, second page  ${main2.sha.slice(0, 16)}...  DIFF ${d3.n} px  maxdelta ${d3.mx}  box ${JSON.stringify(d3.box)}`);
  const sub3 = await a0(PORT_SUB);
  const d4 = cmp(sub2, sub3);
  say(`  CONTROL, sub origin, second warm page  ${sub3.sha.slice(0, 16)}...  DIFF ${d4.n} px  maxdelta ${d4.mx}`);
  say('');
  say(`  VERDICT: ${d2.n === 0 ? 'TERM A — a second ORIGIN is a COLD ORIGIN. Warming it closes the identity EXACTLY.'
      : 'TERM B or unresolved — warming the second origin left ' + d2.n + ' px. See the box.'}`);
  writeFileSync(join(HERE, 'DIAG.txt'), out.join('\n') + '\n');
  console.log('\nwrote DIAG.txt');
} catch (e) {
  console.error('FAILED:', (e && e.stack) || e);
  writeFileSync(join(HERE, 'DIAG.txt'), out.join('\n') + '\n\nFAILED: ' + ((e && e.stack) || e) + '\n');
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
  subServer.close();
}

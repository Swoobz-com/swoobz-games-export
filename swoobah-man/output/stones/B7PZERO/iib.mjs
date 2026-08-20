/* iib.mjs — C-G1 (ii-b) DECIDED ON A DISTRIBUTION, NOT ON ONE DRAW. And the
 * off-frame of instrument non-determinism #4 is PHOTOGRAPHED and named.
 *
 *   node --max-old-space-size=8192 output/stones/B7PZERO/iib.mjs
 *
 * WHY THIS FILE EXISTS AND WHAT WENT WRONG WITHOUT IT. bar.mjs run 1 drew ONE
 * page per arm and C-G1 (ii-b) read PASS. bar.mjs run 2 drew ONE page per arm
 * and it read FAIL — on the hash 8d10ba5e..., which output/stones/B7PZERO/
 * DIAG.txt had ALREADY identified as an OFF-FRAME of instrument
 * non-determinism #4: the same origin's next page returned the canonical frame
 * again, and the whole difference was 3135 px of 2,249,559 inside ONE 42x95
 * box. A pass/fail identity decided on a single draw off an instrument with a
 * known low-rate off-frame is a coin toss, and it tossed both ways.
 *
 * SO THE TEST IS RESTATED AS A DISTRIBUTION, AND IT IS SYMMETRIC SO IT CAN
 * STILL FAIL. Each arm is drawn N times on fresh pages and its FULL HASH TALLY
 * is printed. The arms are then compared MODAL TO MODAL. If the two builds
 * were genuinely different boards, every draw of one arm would differ from
 * every draw of the other and the modals could not coincide — the off-frame
 * does not manufacture an agreement, it only occasionally hides one. What
 * would make this test dishonest is redrawing ONE arm until it matched a fixed
 * target; both arms are drawn the same number of times by the same rule, and
 * every hash either arm produced is on the record.
 *
 * IT ALSO NAMES THE OFF-FRAME. Every off-frame observed is diffed against the
 * canonical board and its bounding box printed, and the box is cropped out of
 * the canonical frame at 6x and written as a picture, so HANDOFF 4.0d's
 * "UNKNOWN" acquires at least the identity of the object it moves.
 */
import { serveRepo, launch, warmup, grabOurs, savePng } from '../../pitch/grab.mjs';
import { crop, nnUp, blank, blit, label } from '../../tilemock2/lib2.mjs';
import { shoot } from '../shot.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { extname, dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const PORT = 5977, PORT_SUB = 5978;
const N = 5;
const CANON_A0 = '2db84fc7ca40940e0971b303a539bde38f219ed49c397b2eaba6a00ce8886fd7';

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };

const INDEX_SRC = await readFile(join(ROOT, 'index.html'), 'utf8');
const SHIP_SRC = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
const SUB_INDEX = INDEX_SRC.replace('<script src="js/game.js"></script>', '<script src="/_sub-game.js"></script>');
const AO_BLOCK = /\n[ \t]*var aoN = \(v - C\.gy\[k1\]\) \/ \(C\.gr\[k1\] \+ 1e-9\);[\s\S]*?\n[ \t]*Y \*= 1 - aoK;/;
if (!AO_BLOCK.test(SHIP_SRC)) throw new Error('the AO block is not where C-G1 (ii-b) expects it');
const ABSENT_SRC = SHIP_SRC.replace(AO_BLOCK, '');
let SUB_SRC = ABSENT_SRC;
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
    const d = Math.max(Math.abs(a.d[i] - b.d[i]), Math.abs(a.d[i + 1] - b.d[i + 1]),
                       Math.abs(a.d[i + 2] - b.d[i + 2]), Math.abs(a.d[i + 3] - b.d[i + 3]));
    if (!d) continue;
    n++; if (d > mx) mx = d;
    const x = p % a.w, y = (p / a.w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { n, mx, box: n ? [x0, y0, x1, y1] : null };
}
const tallyOf = (a) => { const m = new Map(); for (const s of a) m.set(s, (m.get(s) || 0) + 1); return m; };
const modalOf = (m) => { let k = null, c = 0; for (const [s, n] of m) if (n > c) { c = n; k = s; } return { sha: k, n: c }; };

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch();
  await warmup(browser, PORT);
  say('C-G1 (ii-b) ON A DISTRIBUTION — output/stones/B7PZERO/iib.mjs');
  say('='.repeat(80));
  say(`N = ${N} fresh pages per arm, same rule both arms, every hash printed.`);
  say('');

  const draw = async (port, st) => {
    const p = await browser.newPage();
    try {
      const g = await grabOurs(p, port);
      return await shoot(p, g.P, st);
    } finally { await p.close(); }
  };

  /* ARM A — the shipped source, the term switched off by its own hook */
  const A = [];
  for (let i = 0; i < N; i++) A.push(await draw(PORT, { crack: 'RESTORE', ao: 0 }));
  /* ARM B — the same source with the AO term TEXTUALLY ABSENT, and the AO hook
   * NEVER CALLED, because a build that does not contain the term has no
   * off-switch to exercise. */
  const B = [];
  for (let i = 0; i < N; i++) B.push(await draw(PORT_SUB, { crack: 'RESTORE' }));

  const tA = tallyOf(A.map((s) => s.sha)), tB = tallyOf(B.map((s) => s.sha));
  say('  ARM A — shipped source, VIEW.RECESS.baseAO(0)');
  for (const [s, n] of tA) say(`     ${s.slice(0, 24)}...  x${n}`);
  say('  ARM B — same source, AO term TEXTUALLY ABSENT (4 lines removed), hook never called');
  for (const [s, n] of tB) say(`     ${s.slice(0, 24)}...  x${n}`);
  const mA = modalOf(tA), mB = modalOf(tB);
  say('');
  say(`  modal A ${mA.sha.slice(0, 24)}... (${mA.n}/${N})`);
  say(`  modal B ${mB.sha.slice(0, 24)}... (${mB.n}/${N})`);
  const pass = mA.sha === mB.sha;
  say(`  the modals are ${pass ? 'THE SAME FULL-BUFFER SHA-256' : 'DIFFERENT'} — and the modal is the pre-declared A0 subject? ` +
      `${mA.sha === CANON_A0 ? 'YES' : 'NO'}`);
  say(`  C-G1 (ii-b)  full-buffer SHA-256, no tolerance:  ${pass && mA.sha === CANON_A0 ? 'PASS' : 'FAIL'}`);
  say('');
  /* the shipped source's COB_AO_A read-back on arm B, so "the term is absent"
   * is not confused with "the constant is 0" */
  say(`  arm B still declares COB_AO_A = ${B[0].ao} — the constant is UNCHANGED and the SHADER no longer reads it,`);
  say('  which is what "textually absent" has to mean for this control to be about the term and not about a number.');
  say('');

  /* ── NAMING THE OFF-FRAME ─────────────────────────────────────────────── */
  say('  EVERY OFF-FRAME OBSERVED, DIFFED AGAINST THE MODAL BOARD');
  say('  ' + '-'.repeat(76));
  const canon = A.find((s) => s.sha === mA.sha) || A[0];
  const odd = [...A, ...B].filter((s) => s.sha !== mA.sha);
  if (!odd.length) say('     none in this run.');
  for (const s of odd) {
    const d = cmp(canon, s);
    say(`     ${s.sha.slice(0, 16)}...  ${d.n} px differ  maxdelta ${d.mx}  box ${JSON.stringify(d.box)}` +
        `  (${d.box ? (d.box[2] - d.box[0] + 1) + 'x' + (d.box[3] - d.box[1] + 1) : '-'})`);
  }
  /* photograph the box DIAG.txt found, out of the canonical board, so the
   * object that moves has a face rather than a rectangle */
  const BOX = [547, 829, 588, 923];
  const pen = await browser.newPage();
  const c = crop(canon, BOX[0] - 20, BOX[1] - 20, BOX[2] - BOX[0] + 41, BOX[3] - BOX[1] + 41);
  const sheet = blank(c.w * 6, c.h * 6 + 24, [14, 10, 14]);
  blit(sheet, nnUp(c, 6), 0, 24);
  label(sheet, `THE OFF-FRAME BOX ${BOX[0]},${BOX[1]}..${BOX[2]},${BOX[3]} +20PX MARGIN, OFF THE CANONICAL BOARD, 6X`, 6, 8);
  await savePng(pen, join(HERE, 'IIB-OFFFRAME-BOX.png'), sheet);
  await pen.close();
  say(`     wrote IIB-OFFFRAME-BOX.png — the 42x95 box DIAG.txt found, cropped from the canonical board at 6x`);
  say('');
  const drawn = 2 * N, rej = odd.length;
  say(`  fingerprint gate: frames drawn ${drawn}   off-subject ${rej}   rate ${(rej / drawn).toFixed(4)}`);
  writeFileSync(join(HERE, 'IIB.txt'), out.join('\n') + '\n');
  console.log('\nwrote IIB.txt');
} catch (e) {
  console.error('FAILED:', (e && e.stack) || e);
  writeFileSync(join(HERE, 'IIB.txt'), out.join('\n') + '\n\nFAILED: ' + ((e && e.stack) || e) + '\n');
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
  subServer.close();
}

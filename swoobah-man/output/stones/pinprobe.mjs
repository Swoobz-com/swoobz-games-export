/* pinprobe.mjs — AMENDMENT 4 §A4-1(a): PROVE the launch-flag set, do not assert it.
 *
 * THE CLAIM UNDER TEST is that a named set of Chrome launch flags plus a
 * discarded warm-up page makes the raster of a fixed board bit-reproducible.
 * The claim is not decided by reading the flag names. It is decided by rendering
 * the SAME bytes many times and hashing the WHOLE RGBA buffer.
 *
 * FOUR CONDITIONS, each a 2x3 grid of TWO fresh browser launches by THREE fresh
 * pages, so both "a later page of the same launch" and "a different launch"
 * are exercised:
 *
 *     unpinned            the flag set this harness shipped until 20 Aug
 *     unpinned + warm-up  the warm-up page ALONE, so the two remedies are
 *                         separated instead of adopted as a bundle
 *     pinned              the flag set with --disable-gpu
 *     pinned + warm-up    both
 *
 * WHY THE SECOND CONDITION EXISTS. If the warm-up page alone closed it, then
 * --disable-gpu would be an unmeasured change to the instrument riding along
 * with a fix that did not need it. Adding a flag "for safety" is exactly the
 * defect this amendment was written to close, so each remedy is asked to show
 * its own work.
 *
 * THE SUBJECT IS grabOurs — the round's one IO path, unchanged. The only thing
 * this file varies is the launch argument vector, which is the variable under
 * test; it does not re-implement the shot, the pin, or the ROI.
 *
 * THE FINGERPRINT IS SHA-256 OVER THE FULL RGBA BUFFER. Round 1 called a frame
 * "byte-identical" on a fingerprint that hashed one channel of every 997th
 * pixel while 15 px actually differed, so nothing here samples.
 *
 *   node output/stones/pinprobe.mjs [port]
 */
import { serveRepo, launch, grabOurs, fp256, blackCount, camHash,
         PIN_ARGS, UNPINNED_ARGS, warmup } from '../pitch/grab.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = Number(process.argv[2] || 5541);
const LAUNCHES = 2, PAGES = 3;

/* The HUD text box the verifier measured a 487-px load-noise floor in. It is
 * NOT excluded from any hash below — it is measured separately, so that if text
 * is the only residual the report can say so with a number instead of quietly
 * hashing around it. */
const HUD = { x0: 470, y0: 40, x1: 660, y1: 120 };

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };

const { server } = serveRepo(PORT);
server.on('error', (e) => { console.error('SERVER ERROR', e.message); process.exit(2); });

/** Where two frames differ, and by how much — so "the hashes differ" can be
 *  turned into "9.93% of the canvas, maxdelta 202" without another render. */
function diff(a, b) {
  let n = 0, maxd = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, nHud = 0;
  for (let i = 0, p = 0; i < a.d.length; i += 4, p++) {
    let d = 0;
    for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(a.d[i + c] - b.d[i + c]));
    if (!d) continue;
    n++; if (d > maxd) maxd = d;
    const x = p % a.w, y = (p / a.w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (x >= HUD.x0 && x <= HUD.x1 && y >= HUD.y0 && y <= HUD.y1) nHud++;
  }
  return { n, maxd, box: n ? [x0, y0, x1, y1] : null, nHud, pct: 100 * n / (a.w * a.h) };
}

const RESULT = { port: PORT, launches: LAUNCHES, pages: PAGES, conditions: [] };
try {
  const src = await (await fetch(`http://127.0.0.1:${PORT}/js/game.js`)).text();
  const srcSha = createHash('sha256').update(src).digest('hex');
  say('PINPROBE — is the rasterizer pinned?  output/stones/pinprobe.mjs');
  say('='.repeat(94));
  say(`the ONE build every row below renders:  js/game.js  ${Buffer.byteLength(src)} bytes  sha256 ${srcSha}`);
  say(`served on port ${PORT}, read back over the wire, so every condition is proved to be the same bytes`);
  say(`${LAUNCHES} fresh browser launches x ${PAGES} fresh pages = ${LAUNCHES * PAGES} measured renders per condition`);
  say('');

  const CONDS = [
    { name: 'unpinned', args: UNPINNED_ARGS, warm: false },
    { name: 'unpinned + warm-up', args: UNPINNED_ARGS, warm: true },
    { name: 'pinned (--disable-gpu)', args: PIN_ARGS, warm: false },
    { name: 'pinned + warm-up', args: PIN_ARGS, warm: true },
  ];

  for (const C of CONDS) {
    const rows = [];
    const keep = [];
    for (let L = 0; L < LAUNCHES; L++) {
      const browser = await launch(C.args);
      try {
        for (let P = 0; P < PAGES; P++) {
          if (C.warm) await warmup(browser, PORT);
          const page = await browser.newPage();
          let img;
          try { img = await grabOurs(page, PORT); } finally { await page.close(); }
          const h = fp256(img);
          rows.push({ launch: L, page: P, sha: h, black: blackCount(img),
                      cam: camHash(img.P), w: img.w, h: img.h });
          if (keep.length < 2 || !keep.some((k) => k.sha === h)) keep.push({ sha: h, img });
        }
      } finally { await browser.close(); }
    }
    const uniq = [...new Set(rows.map((r) => r.sha))];
    const camU = [...new Set(rows.map((r) => r.cam))];
    say(`── ${C.name}  ${'─'.repeat(Math.max(0, 66 - C.name.length))}`);
    say(`   args: ${C.args.join(' ')}${C.warm ? '   + a discarded warm-up page before every measured page' : ''}`);
    for (const r of rows)
      say(`   launch ${r.launch} page ${r.page}   ${r.w}x${r.h}   sha256 ${r.sha}   black ${String(r.black).padStart(6)}   cam ${r.cam}`);
    say(`   DISTINCT RAW-RGBA HASHES: ${uniq.length}   ${uniq.length === 1 ? '<= CONSTANT' : '<= NOT PINNED'}` +
        `    distinct camera states: ${camU.length}${camU.length === 1 ? ' (the camera is NOT the variable)' : '  <= THE CAMERA MOVED TOO'}`);
    if (uniq.length > 1 && keep.length > 1) {
      const D = diff(keep[0].img, keep[1].img);
      say(`   two of those states differ in ${D.n} of ${keep[0].img.w * keep[0].img.h} px (${D.pct.toFixed(2)}%),` +
          ` maxdelta ${D.maxd}, box x ${D.box[0]}..${D.box[2]} y ${D.box[1]}..${D.box[3]}`);
      say(`   of which ${D.nHud} px lie inside the ${HUD.x1 - HUD.x0 + 1}x${HUD.y1 - HUD.y0 + 1} HUD text box` +
          ` (${(100 * D.nHud / Math.max(1, D.n)).toFixed(1)}% of the difference)`);
    }
    say('');
    RESULT.conditions.push({ ...C, args: [...C.args], rows, uniq: uniq.length, cams: camU.length });
  }

  const winner = RESULT.conditions.filter((c) => c.uniq === 1);
  say('VERDICT');
  if (!winner.length) say('  NO CONDITION RETURNED A CONSTANT HASH. The instrument is not pinned by any of them.');
  else say(`  constant across all ${LAUNCHES * PAGES} renders: ${winner.map((c) => c.name).join(' · ')}`);
  say('  A condition is only adopted if it is the CHEAPEST one that is constant — a flag that a');
  say('  constant condition does not need is an unmeasured change to the instrument.');
  writeFileSync(join(HERE, 'PINPROBE.txt'), out.join('\n') + '\n');
  writeFileSync(join(HERE, 'PINPROBE.json'), JSON.stringify(RESULT, null, 1));
} finally {
  server.close();
}

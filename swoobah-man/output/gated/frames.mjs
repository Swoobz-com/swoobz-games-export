/* frames.mjs — B4 (PARTIAL COVERAGE AS A NUMBER AND AS A PICTURE) and B7.
 *
 * B7, Tim's standing rule 5: DOTS-OFF IS THE PRIMARY FRAME. Every picture this
 * file writes is `G.COIN.draw(false)` first and the with-dots one is the
 * companion, never the substitute — the board gets judged as a PLACE.
 *
 * THE POSE IS grab.mjs's, NOT THIS FILE'S. `grabOurs` is the one way this repo
 * obtains a real frame: it walks the actual route, parks the hunters, pins the
 * animation clock, waits for the font and the first bake, and pauses the page
 * afterwards. Re-implementing any of that here would be a second pose that can
 * drift from the one every other number in this round was taken through.
 *
 * ── THE DIFFERENCE PICTURE, AND WHY IT IS THE ONE THAT ANSWERS B4 ──────────
 * "What fraction of camera-facing pool edge carries a face" has a number
 * (counts().edgeOn / counts().edge, counted by the shader as it painted) and
 * the number is not a picture. A frame WITH the face on it does not show where
 * the face is either — a good face looks like the board. So the picture is the
 * face-OFF frame with every pixel the face CHANGED tinted, which is the face's
 * own footprint and nothing else, taken as a difference of two renders that
 * differ in one switch.
 *
 *   node output/gated/frames.mjs
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, warmup, grabOurs, fp256, serveRepo } from '../pitch/grab.mjs';
import { sourceConsts, HERE, f } from './glib.mjs';

const PORT = 5539;
const SRC = sourceConsts();
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

const DOTSOFF = 'G.COIN.draw(false);';
const ARMS = [
  ['SHIPPED', ''],
  ['GATED', 'V.RECESS.face(true);'],
  ['UNGATED', 'V.RECESS.faceGate(9, 9); V.RECESS.face(true);'],
];

const browser = await launch();
let srv = null;
const shots = {};
try {
  srv = serveRepo(PORT).server;
  await warmup(browser, PORT);

  async function shoot(before) {
    const page = await browser.newPage();
    const img = await grabOurs(page, PORT, before);
    const st = await page.evaluate(() => {
      const R = window.SwoobahGame.VIEW.RECESS;
      return { face: R.face(), K: R.faceK(), anchor: R.faceKAnchor, gate: R.faceGate(),
               counts: R.counts(), money: window.SwoobahGame.COIN.draw() };
    });
    await page.close();
    return { img, st, fp: fp256(img) };
  }

  say('B4 / B7 — PARTIAL COVERAGE, AND THE DOTS-OFF FRAMES.');
  say('='.repeat(110));
  say(`js/game.js: FACE_K ${SRC.FACE_K} (the anchor it replaced: ${SRC.FACE_K_ANCH}) · gate [${SRC.FACE_CK0}, ${SRC.FACE_CK1}]`);
  say('pose: grab.mjs grabOurs — the real route at CAM_Z 1.62, clock pinned, hunters parked.');
  say('');
  for (const [tag, set] of ARMS) {
    shots[tag] = { off: await shoot(DOTSOFF + set), on: await shoot(set) };
    const c = shots[tag].off.st.counts;
    say(`  ${tag.padEnd(8)} dots-off fp ${shots[tag].off.fp.slice(0, 12)}   dots-on fp ${shots[tag].on.fp.slice(0, 12)}`
      + `   face px ${String(c.face).padStart(7)}   edges ${c.edgeOn}/${c.edge}`);
  }

  /* the pictures, written through the same page that rendered them */
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  const { savePng } = await import('../pitch/grab.mjs');
  for (const tag of Object.keys(shots)) {
    await savePng(page, join(HERE, `FRAME-${tag}-dotsoff.png`), shots[tag].off.img);
    await savePng(page, join(HERE, `FRAME-${tag}-dotson.png`), shots[tag].on.img);
  }

  /* the footprint pictures: the SHIPPED dots-off frame, with every pixel the
   * face moved tinted. One switch between the two renders, so the tint is the
   * face and cannot be anything else. */
  const base = shots.SHIPPED.off.img;
  for (const tag of ['GATED', 'UNGATED']) {
    const other = shots[tag].off.img;
    const d = new Uint8ClampedArray(base.d);
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const dr = Math.abs(base.d[i] - other.d[i]), dg = Math.abs(base.d[i + 1] - other.d[i + 1]),
            db = Math.abs(base.d[i + 2] - other.d[i + 2]);
      if (dr + dg + db > 12) { n++; d[i] = 40; d[i + 1] = 255; d[i + 2] = 230; }
    }
    await savePng(page, join(HERE, `FOOTPRINT-${tag}.png`), { w: base.w, h: base.h, d });
    shots[tag].devPx = n;
  }
  await page.close();
} finally {
  if (srv) await new Promise((r) => srv.close(r));
  await browser.close();
}

const G = shots.GATED.off.st.counts, U = shots.UNGATED.off.st.counts;
say('');
say('B4 — PARTIAL COVERAGE, AS A NUMBER. Counted by the shader at the crossing it froze the gate at,');
say('  over the WHOLE board (a camera-facing crossing is one raster column of pool edge, so the count');
say('  is already length-weighted). The device numbers below are the SAME face seen in the shot above.');
say('');
say(`  camera-facing crossings on the board                 ${U.edge}`);
say(`  ungated: crossings carrying a face                   ${U.edgeOn}  (${f(100 * U.edgeOn / U.edge, 1)}%)`);
say(`  GATED:   crossings carrying a face                   ${G.edgeOn}  (${f(100 * G.edgeOn / G.edge, 1)}%)   <- B4`);
say(`  GATED:   mean gate over all crossings                ${f(G.edgeGate / G.edge, 4)}`);
say(`           i.e. the face's HEIGHT, averaged over the whole camera-facing edge, is that`);
say(`           fraction of what an ungated face would have had.`);
say(`  GATED:   mean gate over the crossings that HAVE one  ${f(G.edgeGate / G.edgeOn, 4)}`);
say(`  face raster px, ungated ${U.face} -> gated ${G.face}  (${f(100 * G.face / U.face, 1)}% kept)`);
say(`  face device px in the shot, ungated ${shots.UNGATED.devPx} -> gated ${shots.GATED.devPx}  (${f(100 * shots.GATED.devPx / shots.UNGATED.devPx, 1)}% kept)`);
say('');
say('B7 — every frame above was taken dots-off FIRST. The with-dots companion is beside it, never instead.');
say(`  the six fingerprints are ${new Set(Object.values(shots).flatMap((s) => [s.off.fp, s.on.fp])).size} distinct of 6.`);
say('');
say('WROTE:  FRAME-{SHIPPED,GATED,UNGATED}-{dotsoff,dotson}.png  ·  FOOTPRINT-{GATED,UNGATED}.png');
writeFileSync(join(HERE, 'FRAMES.json'), JSON.stringify({ SRC,
  shots: Object.fromEntries(Object.entries(shots).map(([k, v]) => [k, { offFp: v.off.fp, onFp: v.on.fp, st: v.off.st, devPx: v.devPx }])) }, null, 1));
writeFileSync(join(HERE, 'FRAMES.txt'), L.join('\n') + '\n');
say('wrote FRAMES.json / FRAMES.txt');

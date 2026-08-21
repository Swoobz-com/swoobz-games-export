/* look.mjs — THE FACE, WHERE THE FACE ACTUALLY IS.
 *
 * The first crop this round cut was chosen by eyeballing a fraction of the
 * frame and it landed on top surface and lava, so v1 and v2 came back visually
 * identical while their fingerprints differed — a crop that does not contain
 * the subject is not a look, and it is recorded here rather than quietly
 * re-cut.
 *
 * SO THE FACE IS FOUND, NOT GUESSED. `V.RECESS.face(false)` and the face-on
 * board differ on EXACTLY the face pixels (the gate, the geometry and the
 * material are the only things between them), so their per-pixel difference IS
 * the face mask, read out of the two boards rather than re-derived from a
 * second copy of the threshold. The windows below are the densest face windows
 * in a NEAR row band and a FAR row band, picked by that mask.
 *
 * Every plate is nearest-neighbour, so no resampling can invent a seam.
 * TRUE SIZE is the device grab 1:1 — grabOurs renders at 393x852 CSS at DPR 3
 * with CAM_Z 1.62, so a board cell is ~45 device px = ~15 CSS px, which is the
 * ~14 CSS px tile the map round is judging. 2X and 4X are the same bytes.
 *
 * OWN PORT 5900-5919. Server closed in a finally.
 *   node output/facemat/build/look.mjs
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveRepo, launch, warmup, grabOurs, fp256, PIN_ARGS } from '../../pitch/grab.mjs';
import { writePng, crop, nnUp, blank, blit, f } from '../../dropface/dflib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

function free(port) {
  return new Promise((res) => {
    const s = createServer();
    s.once('error', () => res(false));
    s.once('listening', () => s.close(() => res(true)));
    s.listen(port, '127.0.0.1');
  });
}
let PORT = 0;
for (let p = 5900; p <= 5919; p++) if (await free(p)) { PORT = p; break; }
if (!PORT) throw new Error('no free port in 5900-5919');

const REPO = join(HERE, '..', '..', '..');
const gameBlob = createHash('sha256').update(readFileSync(join(REPO, 'js', 'game.js'))).digest('hex').slice(0, 12);

const ARMS = [
  ['S0-noface', 'V.RECESS.face(false);'],
  ['v1',        'V.RECESS.faceSeamEmit(false); V.RECESS.faceSeamG(0);'],
  ['v2-G0',     'V.RECESS.faceSeamG(0);'],
  ['v2-G3',     null],
  ['v2-G6',     'V.RECESS.faceSeamG(6);'],
  ['v2-G12',    'V.RECESS.faceSeamG(12);'],
];

const { server } = serveRepo(PORT);
let browser = null;
const imgs = {};
try {
  browser = await launch(PIN_ARGS);
  await warmup(browser, PORT);
  const page = await browser.newPage();
  for (const [tag, before] of ARMS) {
    imgs[tag] = await grabOurs(page, PORT, before);
    say(`grabbed ${tag.padEnd(10)} ${fp256(imgs[tag]).slice(0, 16)}`);
  }
} finally {
  if (browser) await browser.close();
  server.close();
}

const A = imgs['S0-noface'], B = imgs['v2-G3'];
const W = A.w, H = A.h;
say('');
say(`board ${W} x ${H} device px   cell ~${f(B.P.cellWDev[Math.round(B.P.ROWS / 2)], 1)} device px  = ~${f(B.P.cellWDev[Math.round(B.P.ROWS / 2)] / B.P.dpr, 1)} CSS px`);

/* THE FACE MASK — where the faceless board and the faced board differ. */
const mask = new Uint8Array(W * H);
let nFace = 0;
for (let i = 0; i < W * H; i++) {
  const o = i * 4;
  const d = Math.abs(A.d[o] - B.d[o]) + Math.abs(A.d[o + 1] - B.d[o + 1]) + Math.abs(A.d[o + 2] - B.d[o + 2]);
  if (d > 6) { mask[i] = 1; nFace++; }
}
say(`face mask: ${nFace} device px differ between face-off and face-on (${f(100 * nFace / (W * H), 2)}% of the frame)`);

/* the densest CW x CH window inside a row band, by summed-area table */
const SAT = new Int32Array((W + 1) * (H + 1));
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
  SAT[(y + 1) * (W + 1) + x + 1] = mask[y * W + x] + SAT[y * (W + 1) + x + 1] + SAT[(y + 1) * (W + 1) + x] - SAT[y * (W + 1) + x];
const boxSum = (x, y, w, h) => SAT[(y + h) * (W + 1) + x + w] - SAT[y * (W + 1) + x + w] - SAT[(y + h) * (W + 1) + x] + SAT[y * (W + 1) + x];
function best(y0, y1, w, h) {
  let bx = 0, by = y0, bs = -1;
  for (let y = y0; y + h <= y1; y += 4) for (let x = 0; x + w <= W; x += 4) {
    const s = boxSum(x, y, w, h);
    if (s > bs) { bs = s; bx = x; by = y; }
  }
  return { x: bx, y: by, w, h, n: bs };
}
const CW = 260, CH = 170;
const FAR  = best(Math.round(H * 0.05), Math.round(H * 0.35), CW, CH);
const NEAR = best(Math.round(H * 0.62), Math.round(H * 0.95), CW, CH);
say(`FAR  window  x ${FAR.x} y ${FAR.y} ${CW}x${CH}   face px in it ${FAR.n} (${f(100 * FAR.n / (CW * CH), 1)}%)`);
say(`NEAR window  x ${NEAR.x} y ${NEAR.y} ${CW}x${CH}   face px in it ${NEAR.n} (${f(100 * NEAR.n / (CW * CH), 1)}%)`);

/* ── THE PLATES. One per row band, all six arms stacked, at 1x / 2x / 4x. ── */
const PAD = 6;
for (const [wname, win] of [['NEAR', NEAR], ['FAR', FAR]]) {
  for (const k of [1, 2, 4]) {
    const cw = CW * k, ch = CH * k;
    const sheet = blank(PAD + (cw + PAD) * ARMS.length, ch + 2 * PAD, [10, 8, 10]);
    ARMS.forEach(([tag], i) => {
      blit(sheet, nnUp(crop(imgs[tag], win.x, win.y, CW, CH), k), PAD + i * (cw + PAD), PAD);
    });
    writePng(join(HERE, `SHEET-${wname}-${k}X.png`), sheet);
  }
  /* and each arm alone, at true size and 2x, so nothing is judged only in a strip */
  for (const [tag] of ARMS) {
    writePng(join(HERE, `FACE-${wname}-1X-${tag}.png`), crop(imgs[tag], win.x, win.y, CW, CH));
    writePng(join(HERE, `FACE-${wname}-2X-${tag}.png`), nnUp(crop(imgs[tag], win.x, win.y, CW, CH), 2));
  }
}
say('');
say('plates written: SHEET-{NEAR,FAR}-{1,2,4}X.png  (arm order: ' + ARMS.map((a) => a[0]).join(' | ') + ')');
say('                FACE-{NEAR,FAR}-{1,2}X-<arm>.png');

/* ── HOW MUCH LIGHT DID EACH ARM PUT ON THE FACE? Measured on the mask, so it
 * is the face and nothing else. Linear Rec.709, the file's own lum. */
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = (d, o) => 0.2126 * lin(d[o]) + 0.7152 * lin(d[o + 1]) + 0.0722 * lin(d[o + 2]);
say('');
say('THE FACE\'S OWN LIGHT, over the mask only. p99/median is the crack-vs-body contrast:');
say('arm         n px     median      p90       p99      p99/median');
const J = { meta: { gameBlob, port: PORT }, mask: { n: nFace }, win: { NEAR, FAR }, arms: {} };
for (const [tag] of ARMS) {
  const im = imgs[tag], vs = [];
  for (let i = 0; i < W * H; i++) if (mask[i]) vs.push(lum(im.d, i * 4));
  vs.sort((a, b) => a - b);
  const q = (p) => vs[Math.min(vs.length - 1, Math.round(p * (vs.length - 1)))];
  const med = q(0.5), p90 = q(0.90), p99 = q(0.99);
  say(`${tag.padEnd(11)} ${String(vs.length).padStart(7)}  ${f(med, 5)}  ${f(p90, 5)}  ${f(p99, 5)}      ${f(p99 / med, 3)}`);
  J.arms[tag] = { fp: fp256(im), n: vs.length, median: med, p90, p99, contrast: p99 / med };
}
writeFileSync(join(HERE, 'LOOK.txt'), L.join('\n') + '\n');
writeFileSync(join(HERE, 'LOOK.json'), JSON.stringify(J, null, 1));

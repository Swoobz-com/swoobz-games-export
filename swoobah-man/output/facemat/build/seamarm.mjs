/* seamarm.mjs — FACE MATERIAL v2's OWN RULER, RE-RUN ON THE BUILT BOARD.
 *
 * It answers exactly one question and it answers it on FACEMAT.txt's ruler:
 * what is the face/top DARK-SEAM ratio now, against the reference's 0.376
 * (FACEMAT.txt:89) and against v1's 1.357 (FACEMAT.txt:237)?
 *
 * IT RE-IMPLEMENTS NO SEGMENTATION. The walk, the class split, the plateau, the
 * paired face height and the dark-seam statistic are output/dropface/facedet.mjs
 * — imported — and the subject builder is facemat.mjs:83-155 copied verbatim
 * (copied, not imported, because facemat.mjs is a top-level script and importing
 * it would re-run 1495 lines and rewrite FACEMAT.txt). So this file and the
 * FACEMAT round share one ruler by the call graph.
 *
 * ONE BROWSER PROCESS, ONE FIELD, ONE VARIABLE BETWEEN ARMS — the arms are
 * served through the runtime hooks (V.RECESS.faceSeamEmit / faceSeamG / face),
 * never by writing js/game.js, because a file write is a different build and a
 * different bake and the comparison would be between builds instead of boards.
 *
 * OWN PORT 5900-5919 (this round's dev-hygiene allocation). Server closed in a
 * finally. Writes only inside output/facemat/build.
 *
 *   node output/facemat/build/seamarm.mjs
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { createServer } from 'node:net';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveRepo, launch, warmup, grabOurs, fp256, blackCount, camHash, savePng, PIN_ARGS }
  from '../../pitch/grab.mjs';
import { oursRoi, median, f, writePng, crop, nnUp } from '../../dropface/dflib.mjs';
import { prepare, walks, aggregate, faceVsTopCore, CLASS, FK } from '../../dropface/facedet.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const J = { meta: {}, arms: {} };

/* ══ facemat.mjs:83-155, COPIED VERBATIM (itself dropface.mjs:23-112) ══════ */
function anchorModel(P) {
  const bins = new Map();
  for (const b of P.beads) {
    if (!Number.isFinite(b.nn)) continue;
    const k = Math.round(b.y / 40);
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(b);
  }
  const pts = [];
  for (const [, g] of bins) {
    if (g.length < 4) continue;
    pts.push({ y: median(g.map((b) => b.y)), sp: median(g.map((b) => b.nn)), d: 2 * median(g.map((b) => b.r)) });
  }
  pts.sort((a, b) => a.y - b.y);
  const fit = (key) => {
    const n = pts.length;
    if (n < 2) return () => NaN;
    const sx = pts.reduce((a, p) => a + p.y, 0), sy = pts.reduce((a, p) => a + p[key], 0);
    const sxx = pts.reduce((a, p) => a + p.y * p.y, 0), sxy = pts.reduce((a, p) => a + p.y * p[key], 0);
    const A = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    return (y) => A * y + (sy - A * sx) / n;
  };
  return { pts, spAt: fit('sp'), diamAt: fit('d') };
}
function build(name, img, roi) {
  const P = prepare(img, roi);
  const AM = anchorModel(P);
  const anchorAt = (y) => { const v = AM.spAt(y); return Number.isFinite(v) && v > 6 ? v : 24; };
  const W = walks(img, P, anchorAt);
  const by = { 0: [], 1: [], 2: [] };
  for (const v of W) by[v.cls].push(v);
  return { name, img, roi, P, AM, anchorAt, W, by };
}
function binsOf(s, oursP) {
  const ys = s.W.map((v) => v.y);
  const yr = [Math.min(...ys), Math.max(...ys)];
  const NB = 5;
  s.bins = [];
  for (let b = 0; b < NB; b++) {
    const y0 = yr[0] + (yr[1] - yr[0]) * b / NB, y1 = yr[0] + (yr[1] - yr[0]) * (b + 1) / NB;
    const ws = s.W.filter((v) => v.y >= y0 && v.y < y1);
    let proj = NaN;
    if (oursP) {
      const rr = [];
      for (let r2 = 0; r2 < oursP.ROWS; r2++) if (oursP.centresDev[r2] >= y0 && oursP.centresDev[r2] < y1) rr.push(oursP.cellWDev[r2]);
      proj = rr.length ? median(rr) : NaN;
    }
    const rec = { y0, y1, ym: (y0 + y1) / 2, proj, ws, cls: {} };
    for (const c of [0, 1, 2]) rec.cls[c] = aggregate(ws.filter((v) => v.cls === c));
    s.bins.push(rec);
  }
  s.whole = {};
  for (const c of [0, 1, 2]) s.whole[c] = aggregate(s.by[c]);
  return s;
}
const PAIRED = (s, c, bin) => {
  const a = bin ? bin.cls[c] : s.whole[c], nn = bin ? bin.cls[CLASS.NORTH] : s.whole[CLASS.NORTH];
  const dS = a.depth, dN = nn.depth;
  const r = dS / (dN || 1e-9);
  return { dS, dN, r, face: r >= FK.PAIR_RATIO && dS >= FK.TROUGH_MIN && Number.isFinite(a.h), h: a.h, agg: a };
};
function bestBin(s) {
  let best = null;
  for (const r of s.bins) {
    const p = PAIRED(s, CLASS.SOUTH, r);
    const nw = r.ws.filter((v) => v.cls === CLASS.SOUTH).length;
    if (p.face && (!best || nw > best.nw)) best = { r, p, nw };
  }
  return best;
}
/* ══ end copied block ═════════════════════════════════════════════════════ */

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
let head = 'n/a';
try { head = execSync('git rev-parse --short HEAD', { cwd: join(REPO, '..') }).toString().trim(); } catch { /* not a repo */ }
J.meta = { gameBlob, head, port: PORT, at: new Date().toISOString() };

/* THE ARMS. `before` is evaluated in the page with (G, V, S) in scope, AFTER
 * the pose and BEFORE the frame — grab.mjs:225. FACE_ON is TRUE ON DISK now, so
 * the shipped arm needs no hook at all and OFF is the one that needs one. */
const ARMS = [
  ['S0-noface',  'V.RECESS.face(false);',                              'the shipped faceless board — the control the whole ladder hangs off'],
  ['v1',         'V.RECESS.faceSeamEmit(false); V.RECESS.faceSeamG(0);', 'FACE MATERIAL v1 exactly: the wall multiply back on the seam emission'],
  ['v2-G0',      'V.RECESS.faceSeamG(0);',                             'v2 emissive arm ALONE — the dim undone, no extra glow'],
  ['v2-G1',      'V.RECESS.faceSeamG(1);',                             'v2 + foot glow 1.0'],
  ['v2-G3',      null,                                                 'SHIPPED — v2 + foot glow 3.0, what is on disk'],
  ['v2-G6',      'V.RECESS.faceSeamG(6);',                             'v2 + foot glow 6.0 — the dose arm above the pick'],
  ['v2-G30',     'V.RECESS.faceSeamG(30);',                            'ABSURD PROBE — must move the ratio hard or the hook is inert'],
  ['ungated',    'V.RECESS.faceGate(9, 9);',                           'the UNGATED face at m 0.420, v2 material — never measured before'],
];

const { server } = serveRepo(PORT);
let browser = null;
try {
  browser = await launch(PIN_ARGS);
  await warmup(browser, PORT);
  const page = await browser.newPage();

  say('FACE MATERIAL v2 — THE SEAM RATIO ON THE BUILT BOARD');
  say('====================================================================================');
  say(`js/game.js sha256[0:12] ${gameBlob}   HEAD ${head}   port ${PORT}`);
  say('RULER: output/dropface/facedet.mjs faceVsTopCore, the SAME call FACEMAT.txt:89/237');
  say('       made. Subject builder = facemat.mjs:83-155 copied verbatim.');
  say('CITED  reference   face 0.0316  top 0.0841  ratio 0.376   FACEMAT.txt:89');
  say('CITED  ours v1     face 0.0423  top 0.0312  ratio 1.357   FACEMAT.txt:237');
  say('');
  say('arm        fingerprint        depth bin      h px   walks   face      top      RATIO');

  for (const [tag, before, why] of ARMS) {
    const img = await grabOurs(page, PORT, before);
    const fp = fp256(img);
    const OR = oursRoi(img);
    const S = build(tag, img, OR.roi);
    binsOf(S, img.P);
    const bb = bestBin(S);
    let row = { tag, fp, why, faceDetected: !!bb };
    if (!bb) {
      say(`${tag.padEnd(10)} ${fp.slice(0, 16)}   NO camera-facing face detected at any depth`);
    } else {
      const hh = bb.p.h;
      const ws = S.by[CLASS.SOUTH].filter((v) => v.y >= bb.r.y0 && v.y < bb.r.y1);
      const dk = faceVsTopCore(img, S.P, ws, () => hh);
      row = { ...row, bin: [Math.round(bb.r.y0), Math.round(bb.r.y1)], h: hh, nWalks: ws.length,
              seamFace: dk.seamFace, seamTop: dk.seamTop, seamRatio: dk.seamRatio, nEdges: dk.n };
      say(`${tag.padEnd(10)} ${fp.slice(0, 16)}   y ${String(Math.round(bb.r.y0)).padStart(4)}-${String(Math.round(bb.r.y1)).padStart(4)}  ${f(hh, 2).padStart(6)}  ${String(ws.length).padStart(5)}  ${f(dk.seamFace, 4)}  ${f(dk.seamTop, 4)}  ${f(dk.seamRatio, 3).padStart(7)}`);
    }
    J.arms[tag] = row;

    /* the frames. TRUE SIZE is the device grab itself; the 4x is a crop of the
     * SAME bytes, nearest-neighbour, so no resampling invents a seam. */
    if (tag === 'S0-noface' || tag === 'v1' || tag === 'v2-G0' || tag === 'v2-G1' || tag === 'v2-G3' || tag === 'v2-G6') {
      await savePng(page, join(HERE, `FRAME-${tag}.png`), img);
      /* NEAR row and FAR row crops, at 4x, 300x200 device px each */
      const nearY = Math.round(img.h * 0.78), farY = Math.round(img.h * 0.18);
      writePng(join(HERE, `CROP4X-NEAR-${tag}.png`), nnUp(crop(img, Math.round(img.w * 0.18), nearY, 300, 200), 4));
      writePng(join(HERE, `CROP4X-FAR-${tag}.png`), nnUp(crop(img, Math.round(img.w * 0.18), farY, 300, 200), 4));
      /* 2x, the inspection size the brief asks for */
      writePng(join(HERE, `CROP2X-NEAR-${tag}.png`), nnUp(crop(img, Math.round(img.w * 0.10), nearY - 60, 620, 320), 2));
    }
  }

  say('');
  const a = J.arms;
  const r = (k) => (a[k] && Number.isFinite(a[k].seamRatio) ? a[k].seamRatio : NaN);
  say('THE LADDER, face/top dark-seam ratio. reference 0.376 · v1 (FACEMAT, CITED) 1.357');
  for (const [tag] of ARMS) if (Number.isFinite(r(tag))) say(`  ${tag.padEnd(10)} ${f(r(tag), 3)}`);
  say('');
  say('DETERMINISM / HOOK-LIVENESS CONTROL: every arm must have its own fingerprint.');
  const fps = new Map();
  for (const [tag] of ARMS) { const k = a[tag].fp; fps.set(k, (fps.get(k) || []).concat(tag)); }
  let dup = 0;
  for (const [k, tags] of fps) if (tags.length > 1) { dup++; say(`  ⚠ SAME BYTES: ${tags.join(' , ')}  (${k.slice(0, 16)})`); }
  say(dup === 0 ? '  PASS — all 8 arms render different bytes, so every hook moved the board.'
                : `  ⚠ ${dup} fingerprint collision(s) above — a hook that did not move the board.`);
} finally {
  if (browser) await browser.close();
  server.close();
}
writeFileSync(join(HERE, 'SEAMARM.txt'), L.join('\n') + '\n');
writeFileSync(join(HERE, 'SEAMARM.json'), JSON.stringify(J, null, 1));

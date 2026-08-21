/* f3lib.mjs — the shared parts of STEP 3c (PREREG output/joint/PREREG-3c.txt).
 *
 * WHAT IS HERE AND WHY EACH PIECE IS HERE RATHER THAN IMPORTED:
 *
 *   serveF()    output/joint/jlib.mjs's `serveAt` serves the repo with RECESS_M
 *               rewritten. This round needs ONE more thing it cannot do: serve a
 *               DIFFERENT js/game.js entirely, so the S0 control can be the
 *               pre-face file out of git rather than the new file with two
 *               switches off. Same substitution, same assertion (exactly one
 *               replacement or refuse to serve), one extra argument.
 *
 *   anchorModel / build
 *               COPIED VERBATIM from output/dropface/dropface.mjs:23-59 with the
 *               line numbers cited, for the reason dflib.mjs copies the board
 *               quad: dropface.mjs is a 750-line top-level SCRIPT, not a module,
 *               and importing it would re-run the whole measurement. The parts
 *               that do the measuring — prepare / walks / aggregate / pairedFace
 *               — are IMPORTED from facedet.mjs and not copied.
 *
 * Everything else this round needs is imported: facedet.mjs (the classifier),
 * dflib.mjs (the ROI + PNG), grab.mjs (the pose), jlib.mjs (the M declaration).
 */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepare, walks, aggregate, CLASS } from '../dropface/facedet.mjs';
import { median, quant } from '../dropface/dflib.mjs';
import { M_DECL } from '../joint/jlib.mjs';

export const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, '..', '..');

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

/** Serve the repo read-only.
 *  `src`  null = js/game.js from disk; a string = serve THAT as js/game.js.
 *  `m`    null = leave RECESS_M alone; a number = rewrite the ONE declaration.
 *  The substitution is asserted, never assumed: exactly one replacement or the
 *  request 500s and the shot fails loudly instead of measuring the wrong board. */
export function serveF(port, { src = null, m = null } = {}) {
  const server = createServer(async (req, res) => {
    try {
      let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
      if (rel === '/') rel = '/index.html';
      const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
      if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
      const isGame = f.endsWith(join('js', 'game.js'));
      let b = isGame && src !== null ? Buffer.from(src, 'utf8') : await readFile(f);
      if (m !== null && isGame) {
        let n = 0;
        const out = b.toString('utf8').replace(M_DECL, (_, sp) => { n++; return `var RECESS_M${sp}= ${m};`; });
        if (n !== 1) { res.writeHead(500).end('RECESS_M substitution count ' + n); return; }
        b = Buffer.from(out, 'utf8');
      }
      res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                           'cache-control': 'no-store' });
      res.end(b);
    } catch { res.writeHead(404).end('no'); }
  }).listen(port);
  return server;
}

/* ══ COPIED VERBATIM — output/dropface/dropface.mjs:23-59 ═══════════════════ */
export function anchorModel(P) {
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
export function contrastC(img, P, roi) {
  const ys = [];
  for (let i = 0; i < img.w * img.h; i += 3) if (roi[i] && P.stone[i] && !P.beadZone[i]) ys.push(P.M.Y[i]);
  return (quant(ys, 0.84) - quant(ys, 0.16)) / (2 * (median(ys) || 1e-9));
}
export function build(name, img, roi) {
  const P = prepare(img, roi);
  const AM = anchorModel(P);
  const anchorAt = (y) => { const v = AM.spAt(y); return Number.isFinite(v) && v > 6 ? v : 24; };
  const W = walks(img, P, anchorAt);
  const by = { 0: [], 1: [], 2: [] };
  for (const v of W) by[v.cls].push(v);
  return { name, img, roi, P, AM, anchorAt, W, by, C: contrastC(img, P, roi) };
}
/* ══ end of the copy ═══════════════════════════════════════════════════════ */

/** P1 / P2's two quantities, off ONE build. `rows` narrows the walk set to a
 *  band of boundary rows (the mock's window, DROPMOCK.txt:8 y 1220..1262 inside
 *  the walk window 1180..1382); null is the whole ROI, which is the population
 *  DROPFACE.txt 1 — and therefore P2's pre-registered 0.61x — was taken over. */
export function troughs(B, rows = null) {
  const pick = (c) => (rows ? B.by[c].filter((v) => v.y >= rows[0] && v.y <= rows[1]) : B.by[c]);
  const S = aggregate(pick(CLASS.SOUTH)), N = aggregate(pick(CLASS.NORTH)), E = aggregate(pick(CLASS.EW));
  return {
    nS: pick(CLASS.SOUTH).length, nN: pick(CLASS.NORTH).length, nE: pick(CLASS.EW).length,
    dS: S.depth, dN: N.depth, dE: E.depth, ratio: S.depth / N.depth,
    aggS: S, aggN: N, aggE: E,
  };
}

export const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');
export const pad = (s, n) => String(s).padStart(n);

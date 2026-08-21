/* jlib.mjs — the shared parts of the JOINT SOLVE (PREREG output/joint/PREREG.txt).
 *
 * ONE module for both routes' CLASSIFIER, so "the same classifier saw the
 * reference and saw us" is a property of the call graph and not a claim in a
 * report (PREREG B3). Everything else is per-route and deliberately NOT shared:
 * B1 requires the two routes not to share a rasteriser or a space.
 *
 * ── THE ONE VARIABLE, AND HOW IT IS SERVED ─────────────────────────────────
 * `RECESS_M` is a `var` inside game.js's IIFE. `VIEW.RECESS.M` is a VALUE
 * captured at export time (js/game.js:7953) and there is NO setter anywhere in
 * the export surface, so grab.mjs's `before` seam cannot move it. The device
 * route therefore serves js/game.js with that ONE declaration rewritten in
 * memory. Nothing on disk is touched — this file reads and serves; it never
 * writes into js/.
 *
 * THE SUBSTITUTION IS ASSERTED, NOT ASSUMED. `serveAt` counts its own
 * replacements and refuses to serve unless it made exactly one, and every
 * device shot reads `VIEW.RECESS.M` back out of the page and compares it with
 * the m that was asked for. House law (3): a number that does not move at all
 * may be a change that never ran.
 */
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isLavaPx } from '../tilemock2/lib2.mjs';
import { cc } from '../tilemock2/metric.mjs';

export const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, '..', '..');

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

/* THE DECLARATION, quoted from the call graph and not from prose:
 *   js/game.js:2682   var RECESS_M    = 0.469;      // THE INSET, in CELLS.  */
export const M_DECL = /var RECESS_M(\s*)= *([0-9.]+) *;/;

export function shippedM() {
  const src = readFileSync(join(ROOT, 'js', 'game.js'), 'utf8');
  const hit = src.match(M_DECL);
  if (!hit) throw new Error('RECESS_M declaration not found — jlib is out of date with js/game.js');
  return parseFloat(hit[2]);
}

/** Serve the repo read-only with RECESS_M rewritten to `m`. m === null serves
 *  js/game.js byte-for-byte (the control arm). */
export function serveAt(port, m) {
  const server = createServer(async (req, res) => {
    try {
      let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
      if (rel === '/') rel = '/index.html';
      const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
      if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
      let b = await readFile(f);
      if (m !== null && f.endsWith(join('js', 'game.js'))) {
        const src = b.toString('utf8');
        let n = 0;
        const out = src.replace(M_DECL, (_, sp) => { n++; return `var RECESS_M${sp}= ${m};`; });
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

/* ══ THE CLASSIFIER — THE ONE THE TARGET WAS MEASURED WITH ══════════════════
 *
 * PROVENANCE, re-derived by output/joint/refprov.mjs rather than quoted:
 *   output/tilemock/refprofile.mjs:24    const ROI = [110, 80, 1060, 560];
 *   output/tilemock/refprofile.mjs:49-54 Y > 0.09 AND hue in [0,60] AND s > 0.35
 *   output/tilemock/refprofile.mjs:119   prints "lava coverage inside ROI"
 *   output/tilemock/REF-PROFILE.txt:1    22.0%
 * Reading that ROI as (x, y, W, H) and taking the WARM mask with NO component
 * filter reproduces 21.99% -> "22.0%" exactly. So 0.220 is a WARM-PIXEL
 * fraction that INCLUDES THE EMBER DOTS, not a pool-only fraction and not a
 * geometric field fraction. See SOLVE.txt B3.
 *
 * `isLavaPx` is imported, not copied, from output/tilemock2/lib2.mjs:96, which
 * is byte-identical in behaviour to the classifier above (same three clauses,
 * same constants) and is what output/recess/reftarget.mjs already calls. */
export function classify(img) {
  const n = img.w * img.h;
  const warm = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    warm[i] = isLavaPx(img.d[o], img.d[o + 1], img.d[o + 2]) ? 1 : 0;
  }
  const { lab, sizes } = cc(warm, img.w, img.h);
  const pool = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (warm[i] && sizes[lab[i]] > 400) pool[i] = 1;
  return { warm, pool };
}

export const REF_ROI = { x0: 110, y0: 80, x1: 110 + 1060, y1: 80 + 560 };

export const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');

/** monotone bisection of g(m) for g(m*) = target. g must be DECREASING in m. */
export async function bisect(g, lo, hi, target, tol = 1e-4, maxIt = 30) {
  let glo = await g(lo), ghi = await g(hi);
  const trace = [{ m: lo, v: glo }, { m: hi, v: ghi }];
  if ((glo - target) * (ghi - target) > 0) return { m: NaN, trace, bracketed: false, glo, ghi };
  for (let k = 0; k < maxIt && hi - lo > tol; k++) {
    const mid = 0.5 * (lo + hi);
    const gm = await g(mid);
    trace.push({ m: mid, v: gm });
    if ((glo - target) * (gm - target) <= 0) { hi = mid; ghi = gm; } else { lo = mid; glo = gm; }
  }
  return { m: 0.5 * (lo + hi), trace, bracketed: true };
}

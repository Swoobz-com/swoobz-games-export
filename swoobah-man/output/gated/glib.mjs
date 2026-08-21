/* glib.mjs — the shared parts of THE GATED FACE round (output/gated/PREREG.txt).
 *
 * ── THE CENSUS KIT IS EXTRACTED, NOT TRANSCRIBED ───────────────────────────
 * PREREG: "Reuse it by importing; do not rebuild it." output/face3c/census3c.mjs
 * cannot be imported — it is a top-level SCRIPT that launches a browser and
 * REWRITES output/face3c/CENSUS3C.txt on import, and output/face3c is not this
 * round's to write. Transcribing the KIT by hand is the other obvious move and
 * it is the one that goes wrong: that file is itself a transcription of
 * output/joint/census.mjs, itself of _qa-lavatex.mjs:482-546, and a fourth copy
 * is a fourth chance for the statistic to drift while every report still calls
 * it "the same instrument".
 *
 * So the KIT is READ OUT OF census3c.mjs AT RUN TIME and the extraction is
 * ASSERTED: exactly one match of the delimiters, and the recovered text must
 * still contain the three names the round depends on, or this module throws
 * rather than measuring with something else. That makes "the statistic, the
 * frame, the thresholds and the shuffled control are byte-for-byte face3c's" a
 * property of the call graph — the same rule serveF's substitution count
 * follows — instead of a claim in a report.
 *
 * The PORT range is 5530-5550 (this round's), which is the only reason a copy
 * of the ARMS table is not taken from that file too: the arms ARE the variable.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, '..', '..');

export function censusKit() {
  const src = readFileSync(join(ROOT, 'output', 'face3c', 'census3c.mjs'), 'utf8');
  const hits = src.match(/\nconst KIT = `\n[\s\S]*?\n`;\n/g);
  if (!hits || hits.length !== 1)
    throw new Error(`census3c.mjs KIT delimiters matched ${hits ? hits.length : 0} times, need exactly 1`);
  const body = hits[0].replace(/^\nconst KIT = `\n/, '').replace(/\n`;\n$/, '');
  for (const need of ['window.__J', 'function legibility', 'function veins', 'function isLavaPx'])
    if (body.indexOf(need) < 0) throw new Error(`extracted KIT is missing ${need} — census3c.mjs has moved`);
  return body;
}

/* the two constants the KIT's own header fixes, quoted from it rather than
 * chosen here: census3c.mjs:25-26, itself _qa-lavatex.mjs:47/:50 */
export function censusPose() {
  const src = readFileSync(join(ROOT, 'output', 'face3c', 'census3c.mjs'), 'utf8');
  const cw = src.match(/const CSS_W = (\d+), DPR = ([0-9.]+)/);
  const sp = src.match(/const SPOT = \{ col: (\d+), row: (\d+) \}/);
  if (!cw || !sp) throw new Error('census3c.mjs pose constants not found');
  const CSS_W = +cw[1], DPR = +cw[2];
  return { CSS_W, DPR, DEV_W: Math.round(CSS_W * DPR), SPOT: { col: +sp[1], row: +sp[2] } };
}

export const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');
export const pad = (s, n) => String(s).padStart(n);

/** every constant this round reads out of js/game.js, quoted from the file so a
 *  report cannot cite a value the build does not have (house law 3). */
export function sourceConsts() {
  const src = readFileSync(join(ROOT, 'js', 'game.js'), 'utf8');
  const one = (re, name) => {
    const m = src.match(re);
    if (!m) throw new Error(`${name} declaration not found in js/game.js`);
    return parseFloat(m[1]);
  };
  return {
    FACE_ON: /var FACE_ON\s*= *(false|true)/.exec(src)[1] === 'true',
    FACE_K: one(/var FACE_K\s*= *([0-9.]+) *;/, 'FACE_K'),
    FACE_K_ANCH: one(/var FACE_K_ANCH\s*= *([0-9.]+) *;/, 'FACE_K_ANCH'),
    FACE_CK0: one(/var FACE_CK0\s*= *([0-9.]+) *;/, 'FACE_CK0'),
    FACE_CK1: one(/var FACE_CK1\s*= *([0-9.]+) *;/, 'FACE_CK1'),
    RECESS_M: one(/var RECESS_M\s*= *([0-9.]+) *;/, 'RECESS_M'),
    CHAN_WIDEN: one(/var CHAN_WIDEN\s*= *([0-9.]+) *;/, 'CHAN_WIDEN'),
    CRACK_T0: one(/var CRACK_T0\s*= *([0-9.]+) *;/, 'CRACK_T0'),
    CRACK_T1: one(/var CRACK_T1\s*= *([0-9.]+) *;/, 'CRACK_T1'),
  };
}

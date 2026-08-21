/* ckdist.mjs — WHERE DOES THE THRESHOLD LIVE? The `ck` distribution AT THE
 * CROSSINGS the face is cut from, before any gate constant is written down.
 *
 * PREREG output/gated/PREREG.txt: "THE MAKER CHOOSES THE THRESHOLD AND MUST
 * DEFEND IT AS A MEASUREMENT, NOT A TASTE." A threshold picked first and swept
 * afterwards is a taste with a table behind it. So this runs FIRST, in board
 * space, browser-free, on js/game.js's OWN field (field.mjs, proved exact
 * against the live V.RECESS.lava() at eight points by portcheck.mjs), and asks
 * the only question that can make a threshold non-arbitrary: IS THERE A GAP?
 *
 * WHAT A CROSSING IS. The renderer's face path (js/game.js:4128-4146) walks
 * each raster COLUMN downward; where a stone run ends and lava begins it
 * freezes the band width and paints a face for H below. So the population the
 * gate acts on is exactly "the first lava sample below a stone run, per column",
 * and `ck` at THAT sample is what a gate would read. Nothing else is sampled
 * here — not the whole lava area, not the wall interiors.
 *
 * THE CLASS LABELS come from the LAYOUT, not from the field: a crossing is
 * labelled by the maze cell the first lava sample sits in, and that cell is
 * THIN-H (open above and below), THIN-V (open left and right), or neither.
 * Those are the same three classes census3c.mjs:142 counts its veins over.
 *
 *   node output/gated/ckdist.mjs
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { recessField, lavaMask, recessInset, smooth01, C } from '../joint/field.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : 'n/a');

const F = recessField();
const { w, h, pad, P, th, d, LAYOUT, COLS, ROWS } = F;
const LM = lavaMask(F, C.RECESS_M, false);
const mask = LM.mask;

const wallAt = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? false : LAYOUT[r][c] === '#';
const ckAt = (i) => 1 - smooth01((th[i] - C.CRACK_T0) / (C.CRACK_T1 - C.CRACK_T0));

/* the three classes, exactly census3c.mjs:142's test */
const CLS = ['THIN-H (vein across screen)', 'THIN-V (vein down screen)', 'THICK (a real pool edge)'];
const cross = [[], [], []];
let outside = 0;

for (let x = pad; x < w - pad; x++) {
  let inStone = false;
  for (let y = pad; y < h - pad; y++) {
    const i = y * w + x;
    if (!mask[i]) { inStone = true; continue; }
    if (!inStone) continue;                        // already in lava, no crossing here
    inStone = false;
    const c = Math.floor((x - pad) / P), r = Math.floor((y - pad) / P);
    if (!wallAt(c, r)) { outside++; continue; }
    const thinH = !wallAt(c, r - 1) && !wallAt(c, r + 1);
    const thinV = !wallAt(c - 1, r) && !wallAt(c + 1, r);
    cross[thinH ? 0 : thinV ? 1 : 2].push(ckAt(i));
  }
}

say('THE ck DISTRIBUTION AT THE CROSSINGS THE FACE IS CUT FROM — board space, browser-free.');
say('='.repeat(104));
say(`field ${w}x${h}, P ${P} samples/cell, pad ${pad}; lava mask at the SHIPPED inset ${C.RECESS_M} (frac ${f(LM.frac, 5)})`);
say(`ck = 1 - smooth01((th - ${C.CRACK_T0}) / (${C.CRACK_T1} - ${C.CRACK_T0}))   —  js/game.js:4118, one line, quoted`);
say('');
say('  class                          n      min      p01      p05      p50      p95      p99      max');
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.max(0, Math.min(s.length - 1, Math.round(p * (s.length - 1))))] : NaN; };
const stats = [];
for (let k = 0; k < 3; k++) {
  const a = cross[k];
  const s = { cls: CLS[k], n: a.length, min: q(a, 0), p01: q(a, 0.01), p05: q(a, 0.05),
              p50: q(a, 0.5), p95: q(a, 0.95), p99: q(a, 0.99), max: q(a, 1) };
  stats.push(s);
  say(`  ${CLS[k].padEnd(28)} ${String(a.length).padStart(5)}  ${f(s.min)}  ${f(s.p01)}  ${f(s.p05)}  ${f(s.p50)}  ${f(s.p95)}  ${f(s.p99)}  ${f(s.max)}`);
}
say(`  (${outside} crossings landed on a NON-wall cell — the outer frame's own margin — and are excluded)`);
say('');

/* THE GAP, as a number: for every candidate threshold, how much of each class
 * survives it. A threshold is defensible iff there is a run of values over
 * which BOTH answers are flat. */
say('SURVIVAL BY THRESHOLD — the fraction of each class whose crossing has ck < T (a face is drawn).');
say('  T        THIN-H     THIN-V     THICK      <- want 0.000 / 0.000 / high, over a RUN of T');
const TS = [];
for (let t = 0.02; t <= 0.981; t += 0.02) TS.push(Math.round(t * 1000) / 1000);
const surv = [];
for (const t of TS) {
  const s = cross.map((a) => (a.length ? a.filter((v) => v < t).length / a.length : NaN));
  surv.push({ t, h: s[0], v: s[1], k: s[2] });
  say(`  ${f(t, 3)}    ${f(s[0], 4)}     ${f(s[1], 4)}     ${f(s[2], 4)}`);
}
say('');
const flat = surv.filter((r) => r.h === 0 && r.v === 0);
if (flat.length) {
  const lo = flat[0], hi = flat[flat.length - 1];
  const best = flat.reduce((a, b) => (b.k > a.k ? b : a));
  say(`THE PLATEAU: every T in [${f(lo.t, 3)}, ${f(hi.t, 3)}] kills 100% of BOTH thin classes.`);
  say(`  over that run THICK survival moves ${f(lo.k, 4)} -> ${f(hi.k, 4)}; its maximum is ${f(best.k, 4)} at T = ${f(best.t, 3)}.`);
} else {
  say('NO PLATEAU — no single threshold clears both thin classes. THE GATE AS SPECIFIED CANNOT WORK.');
}
writeFileSync(join(HERE, 'CKDIST.json'), JSON.stringify({ stats, surv, outside }, null, 1));
writeFileSync(join(HERE, 'CKDIST.txt'), L.join('\n') + '\n');
say('');
say('wrote CKDIST.json / CKDIST.txt');

/* CAST DISTINGUISHABILITY — the objective half, no browser.
 *
 * Answers ONE question: at the size a Pixel 7 actually shows them, how alike
 * are the six characters? Pairwise silhouette IoU (intersection over union),
 * plus footprint / aspect / centroid, plus text art at the true display size.
 *
 * ── THE CONTROL COMES FIRST ────────────────────────────────────────────────
 * Session 2's #1 learning: "my instruments lied to me three times." A metric
 * that reports a difference is worthless until it has been shown to report
 * SAMENESS on a case known to be the same. So this harness ALWAYS renders the
 * CURRENT shipped placeholder cast (the five regular polygons that share one
 * visor) as the control. Those five are known-bad: they are five convex blobs
 * of the same radius. If the metric does not score them as highly alike, the
 * metric is wrong and no candidate score from it means anything.
 *
 * Usage:
 *   node _qa-cast-metric.mjs                       # control only
 *   node _qa-cast-metric.mjs output/sprites/cast-A-silhouette.mjs [more...]
 *
 * GEOMETRY — derived, not guessed:
 *   game.js draws in an internal system where TILE = 8 units. A hunter polygon
 *   spans -7..+7 (14 units); the player box is 12x12 units. The shipped tile is
 *   14.0 CSS px on a Pixel 7, so 1 internal unit = 14.0/8 = 1.75 CSS px, and a
 *   hunter occupies 24.5 CSS px on screen. Everything below rasterises to that
 *   true CSS footprint on one shared canvas, so a smaller character is allowed
 *   to be distinguishable BY being smaller.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const TILE_CSS = 14.02;                 // Pixel 7 shipped tile (matches _qa-sprite-compare)
const UNIT = TILE_CSS / 8;              // CSS px per internal unit = 1.7525
const N = 30;                           // shared canvas, CSS px (covers ~17 units)
const C = N / 2;

/* The CURRENT shipped cast, transcribed from js/game.js so the control is the
 * real thing and not a paraphrase. SHAPES @1657, drawAvatar @1465. */
const SHAPES = {
  chaser:   [[0, -7], [7, 0], [0, 7], [-7, 0]],
  ambusher: [[0, -7], [7, 6], [-7, 6]],
  flanker:  [[0, -7], [7, -2], [4, 7], [-4, 7], [-7, -2]],
  erratic:  [[0, -7], [7, 2], [0, 7], [-7, 2], [0, 0]],
  stalker:  [[-4, -7], [4, -7], [7, 0], [4, 7], [-4, 7], [-7, 0]],
};
const HUNTERS = ['chaser', 'ambusher', 'flanker', 'erratic', 'stalker'];

/* Player: a radius-4 rounded 12x12 box. Same superellipse test drawAvatarPixels
 * uses at game.js:1543-1545 (|u|-2, |v|-2, r^2 > 16), so the control player is
 * the shipped player. */
function playerHit(ux, uy) {
  const qa = Math.max(0, Math.abs(ux) - 2), qb = Math.max(0, Math.abs(uy) - 2);
  return qa * qa + qb * qb <= 16;
}

function polyHit(pts, ux, uy) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > uy) !== (yj > uy) && ux < ((xj - xi) * (uy - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/* Rasterise any occupancy test onto the shared N x N CSS-pixel canvas.
 * 3x3 supersampling: at 24.5px a whole-pixel test is coarse enough to invent
 * differences that are aliasing, not shape. */
function raster(hit) {
  const out = new Uint8Array(N * N);
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      let n = 0;
      for (let sy = 0; sy < 3; sy++) {
        for (let sx = 0; sx < 3; sx++) {
          const ux = (px + (sx + 0.5) / 3 - C) / UNIT;
          const uy = (py + (sy + 0.5) / 3 - C) / UNIT;
          if (hit(ux, uy)) n++;
        }
      }
      out[py * N + px] = n >= 5 ? 1 : 0;      // majority coverage
    }
  }
  return out;
}

/* A cast file's grid -> occupancy test. The grid spans the character's own
 * footprint in internal units (14 for hunters, 12 for the player), one grid
 * cell per unit, centred on the origin exactly as game.js centres the sprite. */
function gridHit(rows) {
  const h = rows.length, w = rows[0].length;
  return (ux, uy) => {
    const col = Math.floor(ux + w / 2), row = Math.floor(uy + h / 2);
    if (col < 0 || col >= w || row < 0 || row >= h) return false;
    return rows[row][col] !== '.';
  };
}

function stats(sil) {
  let area = 0, sx = 0, sy = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    if (!sil[py * N + px]) continue;
    area++; sx += px; sy += py;
    if (px < x0) x0 = px; if (px > x1) x1 = px;
    if (py < y0) y0 = py; if (py > y1) y1 = py;
  }
  if (!area) return { area: 0, w: 0, h: 0, aspect: 0, cx: 0, cy: 0, fill: 0 };
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  return { area, w, h, aspect: w / h, cx: sx / area - C, cy: sy / area - C, fill: area / (w * h) };
}

function iou(a, b) {
  let inter = 0, uni = 0;
  for (let i = 0; i < a.length; i++) { const x = a[i], y = b[i]; if (x & y) inter++; if (x | y) uni++; }
  return uni ? inter / uni : 1;
}

/* Text art at the TRUE display footprint. qa-real-render discipline: judge
 * sharpness and read at the on-screen DISPLAY size, not zoomed in. */
function art(sil) {
  const rows = [];
  for (let py = 0; py < N; py++) {
    let line = '';
    for (let px = 0; px < N; px++) line += sil[py * N + px] ? '#' : '.';
    if (line.includes('#')) rows.push(line);
  }
  // trim shared blank columns
  let lo = N, hi = -1;
  for (const r of rows) { const a = r.indexOf('#'), b = r.lastIndexOf('#'); if (a < lo) lo = a; if (b > hi) hi = b; }
  return rows.map(r => r.slice(lo, hi + 1));
}

function sideBySide(names, arts, gap = 3) {
  const h = Math.max(...arts.map(a => a.length));
  const ws = arts.map(a => Math.max(...a.map(r => r.length)));
  const pad = ' '.repeat(gap);
  const head = names.map((n, i) => n.padEnd(ws[i])).join(pad);
  const lines = [head];
  for (let r = 0; r < h; r++) {
    lines.push(arts.map((a, i) => (a[r] || '').padEnd(ws[i])).join(pad));
  }
  return lines.join('\n');
}

function report(label, sils, order) {
  console.log(`\n${'═'.repeat(74)}\n  ${label}\n${'═'.repeat(74)}`);
  console.log(sideBySide(order, order.map(k => art(sils[k]))));

  console.log('\n  footprint at 14.02px tile (Pixel 7), CSS px:');
  console.log('    name        area   w x h    aspect   fill%   centroid');
  for (const k of order) {
    const s = stats(sils[k]);
    console.log(`    ${k.padEnd(10)} ${String(s.area).padStart(4)}  ${String(s.w).padStart(2)} x ${String(s.h).padStart(2)}   ${s.aspect.toFixed(2).padStart(5)}   ${(s.fill * 100).toFixed(0).padStart(3)}%   ${s.cx >= 0 ? '+' : ''}${s.cx.toFixed(1)},${s.cy >= 0 ? '+' : ''}${s.cy.toFixed(1)}`);
  }

  console.log('\n  pairwise silhouette IoU  (1.00 = identical outline, lower = more distinct):');
  console.log('              ' + order.map(k => k.slice(0, 6).padStart(7)).join(''));
  const pairs = [];
  for (const a of order) {
    let line = '    ' + a.padEnd(10);
    for (const b of order) {
      if (a === b) { line += '      -'; continue; }
      const v = iou(sils[a], sils[b]);
      line += v.toFixed(2).padStart(7);
      if (order.indexOf(a) < order.indexOf(b)) pairs.push([v, a, b]);
    }
    console.log(line);
  }
  pairs.sort((x, y) => y[0] - x[0]);
  const worst = pairs.slice(0, 3);
  const mean = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
  console.log(`\n  mean pairwise IoU ${mean.toFixed(3)}   |   worst (most alike) pairs:`);
  for (const [v, a, b] of worst) console.log(`      ${v.toFixed(2)}  ${a} <-> ${b}`);
  return { mean, worst, pairs };
}

// ── the CONTROL: the shipped placeholder cast ────────────────────────────────
const control = { player: raster(playerHit) };
for (const k of HUNTERS) control[k] = raster((ux, uy) => polyHit(SHAPES[k], ux, uy));
const order = ['player', ...HUNTERS];
const ctl = report('CONTROL — the CURRENT shipped cast (5 polygons, one shared visor)', control, order);

console.log(`
  ── control verdict ──────────────────────────────────────────────────────
  These five are known-bad by inspection: five convex blobs of radius 7 with
  an identical visor rect. The metric MUST score them as highly alike, or the
  metric cannot be trusted on any candidate.
      mean pairwise IoU among the 5 hunters only: ${(() => {
    const p = []; for (let i = 0; i < HUNTERS.length; i++) for (let j = i + 1; j < HUNTERS.length; j++) p.push(iou(control[HUNTERS[i]], control[HUNTERS[j]]));
    return (p.reduce((a, b) => a + b, 0) / p.length).toFixed(3);
  })()}
  A candidate cast must come in MEANINGFULLY BELOW that number to be an
  improvement, and its worst pair is the one that decides it.
`);

// ── candidates ───────────────────────────────────────────────────────────────
const files = process.argv.slice(2);
const summary = [];
for (const f of files) {
  let CAST;
  try { ({ CAST } = await import(pathToFileURL(f).href)); }
  catch (e) { console.log(`\n  !! ${f} — could not load: ${e.message}`); continue; }
  const sils = {};
  let bad = null;
  for (const k of order) {
    const rows = CAST.sprites?.[k];
    if (!Array.isArray(rows)) { bad = `missing sprite "${k}"`; break; }
    const want = k === 'player' ? 12 : 14;
    if (rows.length !== want) { bad = `${k}: ${rows.length} rows, expected ${want}`; break; }
    const off = rows.find(r => r.length !== want);
    if (off !== undefined) { bad = `${k}: a row is ${off.length} chars, expected ${want}`; break; }
    const ink = rows.join('').split('').find(ch => !'.#+-o'.includes(ch));
    if (ink) { bad = `${k}: illegal ink char "${ink}"`; break; }
    sils[k] = raster(gridHit(rows));
  }
  if (bad) { console.log(`\n  !! ${f} — REJECTED: ${bad}`); continue; }
  const r = report(`CANDIDATE ${CAST.meta?.author ?? '?'} — ${CAST.meta?.strategy ?? f}`, sils, order);
  console.log(`  stated: ${CAST.meta?.oneLine ?? '(none)'}`);
  summary.push({ f, author: CAST.meta?.author, strategy: CAST.meta?.strategy, ...r });
}

if (summary.length) {
  console.log(`\n${'═'.repeat(74)}\n  SCOREBOARD — vs control mean ${ctl.mean.toFixed(3)}\n${'═'.repeat(74)}`);
  for (const s of summary) {
    const d = ((ctl.mean - s.mean) / ctl.mean * 100);
    console.log(`  ${String(s.author).padEnd(3)} ${String(s.strategy).padEnd(16)} mean IoU ${s.mean.toFixed(3)}  (${d >= 0 ? '-' : '+'}${Math.abs(d).toFixed(0)}% vs control)   worst pair ${s.worst[0][0].toFixed(2)} ${s.worst[0][1]}<->${s.worst[0][2]}`);
  }
  console.log('\n  NOTE: IoU is a NECESSARY condition, not a sufficient one. It sees outline\n  only — it is blind to interior value, heading and behaviour reading. The\n  visual pass and a human eye decide; this only rejects casts that are still\n  five similar blobs.\n');
}

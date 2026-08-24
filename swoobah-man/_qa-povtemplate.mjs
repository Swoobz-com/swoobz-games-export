/* POVTEMPLATE — measure Tim's camera-lock templates instead of eyeballing them.
 *
 * `input/prompt pov.xlsx` is not a spreadsheet, it is a plain-text CAMERA LOCK:
 *
 *   high-angle front-on ONE-POINT perspective. Camera south of the board, above
 *   it, looking north and down (~60 degrees). Wall TOPS + the near/south faces;
 *   left/right faces hidden. Near walls larger, far walls smaller. Left and
 *   right bars converge toward the top centre. Not orthographic top-down, not
 *   isometric, not corner 3/4, not eye-level.
 *
 * Adjectives. `input/template how dimenson work.png` is the same camera DRAWN,
 * so it carries the numbers. This reads them off the pixels:
 *
 *   1. the FLOOR QUAD — the four corners of the ground plane. Near width vs far
 *      width is the whole projection: their ratio fixes the vanishing point and
 *      therefore the camera distance.
 *   2. the VANISHING POINT — where the left and right edges of the floor meet.
 *      Must sit on the vertical centreline, above the frame, or the camera has
 *      yaw in it and "front-on" is not what was drawn.
 *   3. the WALL HEIGHT — the extruded face, measured near AND far. Under a real
 *      perspective it shrinks with depth at the same rate the floor does; if it
 *      does not, the template is a squash with a fake taper and the wall height
 *      is a constant, which is a different renderer.
 *   4. the FACE RULE — which faces are painted. The lock says south only.
 *
 * Method: the template is flat-shaded in exactly three colours (background, wall
 * TOP, wall FACE), so a colour histogram segments it exactly — no thresholds, no
 * judgement. Everything below is counted, not estimated.
 *
 * Usage: node _qa-povtemplate.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import puppeteer from 'puppeteer-core';

const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';
const PORT = 5207;
const FILES = {
  floor: 'input/template how dimenson work.png',   // with floor slab + outer border
  walls: 'input/template how dimension work1.png', // walls only, white ground
};

const server = createServer((q, r) => {
  const key = q.url.slice(1);
  if (FILES[key]) {
    r.writeHead(200, { 'Content-Type': 'image/png' });
    return r.end(readFileSync(ROOT + FILES[key]));
  }
  r.writeHead(200, { 'Content-Type': 'text/html' });
  r.end('<body style="margin:0;background:#111">');
}).listen(PORT);

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });

const R = await p.evaluate(async (PORT2) => {
  const load = (s) => new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = s;
  });
  const grab = async (name) => {
    const img = await load('http://127.0.0.1:' + PORT2 + '/' + name);
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    return { w: img.width, h: img.height, d: x.getImageData(0, 0, img.width, img.height).data };
  };

  const key = (r, g, bl) => (r >> 3 << 10) | (g >> 3 << 5) | (bl >> 3);   // 5-bit buckets
  const unkey = (k) => [((k >> 10) & 31) * 8, ((k >> 5) & 31) * 8, (k & 31) * 8];

  const out = {};

  for (const name of ['floor', 'walls']) {
    const { w, h, d } = await grab(name);

    /* ── 1. colour census: a flat-shaded template has 3-4 colours, full stop ── */
    const hist = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const k = key(d[i], d[i + 1], d[i + 2]);
      hist.set(k, (hist.get(k) || 0) + 1);
    }
    const top = [...hist.entries()].sort((a, c) => c[1] - a[1]).slice(0, 6)
      .map(([k, n]) => ({ rgb: unkey(k), n, pct: +(100 * n / (w * h)).toFixed(2) }));

    /* Classify: background is the most common; of the rest, the LIGHTER is the
     * lit TOP face and the DARKER is the shaded near FACE. That is the lock's
     * own description, so it is a check as much as a classification. */
    const bg = top[0];
    const ink = top.slice(1).filter(c => c.pct > 1.0);
    const lum = (c) => 0.2126 * c.rgb[0] + 0.7152 * c.rgb[1] + 0.0722 * c.rgb[2];
    ink.sort((a, c) => lum(c) - lum(a));
    const TOPC = ink[0], FACEC = ink[1];

    const isBG = (i) => key(d[i], d[i + 1], d[i + 2]) === key(...bg.rgb);
    const cls = (i) => {
      const k = key(d[i], d[i + 1], d[i + 2]);
      if (k === key(...bg.rgb)) return 0;
      if (TOPC && k === key(...TOPC.rgb)) return 1;
      if (FACEC && k === key(...FACEC.rgb)) return 2;
      return 3;
    };

    /* ── 2. the ink bounding box, and its width row by row ── */
    let x0 = w, x1 = -1, y0 = h, y1 = -1;
    const rowL = new Int32Array(h).fill(-1), rowR = new Int32Array(h).fill(-1);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (isBG(i)) continue;
        if (rowL[y] < 0) rowL[y] = x;
        rowR[y] = x;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }

    /* ── 3. per-row ink span, sampled down the frame ── */
    const spans = [];
    for (let f = 0; f <= 20; f++) {
      const y = Math.round(y0 + (y1 - y0) * f / 20);
      if (rowL[y] >= 0) spans.push({ f: +(f / 20).toFixed(2), y, l: rowL[y], r: rowR[y], span: rowR[y] - rowL[y] + 1 });
    }

    /* ── 4. face census — how much TOP vs how much FACE ── */
    let nTop = 0, nFace = 0, nOther = 0;
    for (let i = 0; i < d.length; i += 4) {
      const c = cls(i);
      if (c === 1) nTop++; else if (c === 2) nFace++; else if (c === 3) nOther++;
    }

    out[name] = {
      w, h, top, bg: bg.rgb, topFace: TOPC && TOPC.rgb, nearFace: FACEC && FACEC.rgb,
      bbox: { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 },
      spans, nTop, nFace, nOther,
    };
  }

  /* ── 5b. WALL GEOMETRY, off the walls-only template.
   * Scan each column top to bottom. An east-west wall bar paints, in order:
   * background, a TOP band of `a` px, a FACE band of `b` px, background. Under a
   * pitch p a horizontal surface of depth D draws D*cos(p) tall and a vertical
   * one of height H draws H*sin(p), so
   *      a = D*cos(p)*s(y)      b = H*sin(p)*s(y)
   * with s(y) the local perspective scale. Two things fall out:
   *   • b/a = (H/D)*tan(p)  — independent of s, so it is measurable without
   *     knowing the scale at all. That is the number the renderer needs.
   *   • a and b must BOTH grow toward the near edge at the rate the floor does.
   *     If they are constant down the frame the template is a squash with a
   *     tapered outline painted on, and its walls are not really in perspective. */
  {
    const { w, h, d } = await grab('walls');
    /* Nearest-of-three classification, not exact match: the template is flat but
     * its edges are antialiased, and an exact-key scan finds nothing at all. */
    const REF = [[0, 0, 0], [0x48, 0xf0, 0xf8], [0x00, 0x10, 0xc8]];   // bg, TOP, FACE
    const C = new Uint8Array(w * h);
    for (let i = 0, q = 0; i < d.length; i += 4, q++) {
      if (d[i + 3] < 128) { C[q] = 0; continue; }                       // transparent = bg
      let best = 0, bd = 1e9;
      for (let k = 0; k < 3; k++) {
        const dr = d[i] - REF[k][0], dg = d[i + 1] - REF[k][1], db = d[i + 2] - REF[k][2];
        const v = dr * dr + dg * dg + db * db;
        if (v < bd) { bd = v; best = k; }
      }
      C[q] = best;
    }
    const pairs = [];
    for (let x = 0; x < w; x += 3) {
      let y = 0;
      while (y < h) {
        while (y < h && C[y * w + x] !== 1) y++;
        const yTop = y;
        let a = 0; while (y < h && C[y * w + x] === 1) { a++; y++; }
        let b = 0; while (y < h && C[y * w + x] === 2) { b++; y++; }
        if (a === 0) break;
        /* `a` in the low hundreds means we scanned DOWN the length of a
         * north-south bar, not across an east-west one — those carry the same
         * geometry but their bands are length, not thickness. Drop them. */
        const ends = y >= h || C[y * w + x] === 0;
        if (a >= 5 && a <= 150 && b >= 5 && b <= 250 && ends) pairs.push({ y: yTop + a, a, b });
      }
    }
    /* bucket by depth into fifths of the frame */
    const B = 5, buckets = Array.from({ length: B }, () => []);
    const ys = pairs.map(p => p.y), ymin = Math.min(...ys), ymax = Math.max(...ys);
    for (const p of pairs) {
      const t = (p.y - ymin) / Math.max(1, ymax - ymin);
      buckets[Math.min(B - 1, Math.floor(t * B))].push(p);
    }
    const med = (arr) => { const s = [...arr].sort((x, y2) => x - y2); return s.length ? s[s.length >> 1] : 0; };
    out.wall = {
      n: pairs.length, ymin, ymax,
      bands: buckets.map((bk, i) => ({
        depth: `${(i / B).toFixed(1)}-${((i + 1) / B).toFixed(1)}`,
        n: bk.length, a: med(bk.map(p => p.a)), b: med(bk.map(p => p.b)),
      })),
      aAll: med(pairs.map(p => p.a)), bAll: med(pairs.map(p => p.b)),
    };
  }

  /* ── 5. THE PROJECTION, off the floor template's outer slab.
   * The outer border is a closed ring, so the topmost ink row is the FAR edge of
   * the floor and the bottom-most is the NEAR edge. Their spans are the two
   * numbers the whole camera reduces to. Measured a few rows in from each
   * extreme so a single antialiased pixel cannot set the answer. */
  const F = out.floor;
  const at = (y) => F.spans.reduce((best, s) => Math.abs(s.y - y) < Math.abs(best.y - y) ? s : best, F.spans[0]);
  out.projection = { farRow: at(F.bbox.y0 + 6), nearRow: at(F.bbox.y1 - 6) };

  return out;
}, PORT);

await b.close(); server.close();

/* ── report ─────────────────────────────────────────────────────────────── */
const hx = (c) => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
const line = (s = '') => console.log(s);

line();
line('  POV TEMPLATE — Tim\'s camera lock, measured');
line('  ' + '─'.repeat(74));

for (const name of ['floor', 'walls']) {
  const o = R[name];
  line();
  line(`  ${FILES[name]}`);
  line(`    ${o.w} x ${o.h}   ink bbox ${o.bbox.w} x ${o.bbox.h} at (${o.bbox.x0},${o.bbox.y0})`);
  line(`    background ${hx(o.bg)}   wall TOP ${o.topFace ? hx(o.topFace) : '—'}   near FACE ${o.nearFace ? hx(o.nearFace) : '—'}`);
  const tot = o.nTop + o.nFace + o.nOther;
  line(`    ink: TOP ${o.nTop} px (${(100 * o.nTop / tot).toFixed(1)}%)  ·  FACE ${o.nFace} px (${(100 * o.nFace / tot).toFixed(1)}%)  ·  other ${o.nOther} px (${(100 * o.nOther / tot).toFixed(1)}%)`);
  line(`    colour census (top 6, 5-bit buckets):`);
  for (const c of o.top) line(`       ${hx(c.rgb)}  ${String(c.pct).padStart(6)}%`);
}

const { farRow, nearRow } = R.projection;
const ratio = nearRow.span / farRow.span;
const depth = nearRow.y - farRow.y;

line();
line('  ' + '─'.repeat(74));
line('  THE PROJECTION');
line();
line(`    FAR  edge (y=${farRow.y})   x ${farRow.l} .. ${farRow.r}   span ${farRow.span}px`);
line(`    NEAR edge (y=${nearRow.y})   x ${nearRow.l} .. ${nearRow.r}   span ${nearRow.span}px`);
line(`    near/far span ratio  ${ratio.toFixed(4)}`);
line(`    frame depth          ${depth}px`);

/* Vanishing point: the left edge runs (farRow.l, farRow.y) -> (nearRow.l, nearRow.y);
 * the right edge mirrors it. They meet where the span reaches zero. Solve on the
 * span alone — span(y) is linear in y for a planar quad. */
const dSpan = (nearRow.span - farRow.span) / depth;         // px of span per px of y
const yVP = farRow.y - farRow.span / dSpan;                  // where span hits 0
const xVPfar = (farRow.l + farRow.r) / 2, xVPnear = (nearRow.l + nearRow.r) / 2;
const dx = (xVPnear - xVPfar) / depth;
const xVP = xVPfar + dx * (yVP - farRow.y);

line();
line(`    VANISHING POINT      x ${xVP.toFixed(1)}   y ${yVP.toFixed(1)}    (frame is ${R.floor.w} x ${R.floor.h})`);
line(`      centreline x is ${(R.floor.w / 2).toFixed(1)}  ->  VP is ${Math.abs(xVP - R.floor.w / 2).toFixed(1)}px off centre`);
line(`      VP sits ${yVP < 0 ? (-yVP).toFixed(0) + 'px ABOVE the frame' : 'INSIDE the frame — check the read'}`);

/* A pinhole camera pitched by p, at height above the ground: the near/far scale
 * ratio of a quad of depth D is fixed by where the eye is. Report the ratio and
 * what it implies rather than inventing a focal length: the renderer only ever
 * needs scale(row) = 1 / (1 + k*row), and k falls straight out of the ratio. */
line();
line('  WHAT THE RENDERER NEEDS');
line();
line(`    scale(depth t in 0..1, 0 = near) = 1 / (1 + k*t)     with k = ${(ratio - 1).toFixed(4)}`);
line(`      near row renders ${ratio.toFixed(3)}x the width of the far row`);
line(`      a 34-row board: row 0 (near) tile ${(1).toFixed(3)}x  ·  row 33 (far) tile ${(1 / ratio).toFixed(3)}x`);

/* ── the walls ──────────────────────────────────────────────────────────── */
const Wl = R.wall;
line();
line('  ' + '─'.repeat(74));
line('  THE WALLS  (east-west bars in the walls-only template)');
line();
line(`    ${Wl.n} clean TOP+FACE bars sampled, y ${Wl.ymin}..${Wl.ymax}`);
line();
line('    depth      n     TOP a    FACE b    b/a');
for (const bd of Wl.bands) {
  line(`    ${bd.depth}  ${String(bd.n).padStart(5)}  ${String(bd.a).padStart(7)}  ${String(bd.b).padStart(8)}   ${bd.a ? (bd.b / bd.a).toFixed(3) : '—'}`);
}
const near = Wl.bands[Wl.bands.length - 1], far = Wl.bands[0];
const bOverA = Wl.bAll / Wl.aAll;
line();
line(`    median over all bars:  TOP a ${Wl.aAll}px   FACE b ${Wl.bAll}px   b/a ${bOverA.toFixed(3)}`);
line(`    near band vs far band:  a ${far.a} -> ${near.a}  (x${(near.a / far.a).toFixed(3)})   b ${far.b} -> ${near.b}  (x${(near.b / far.b).toFixed(3)})`);
line(`    the floor's own near/far ratio for comparison:  x${ratio.toFixed(3)}`);
line();
line('    b/a = (H/D)*tan(p).  Solving for the wall height H in wall-thicknesses D:');
for (const deg of [50, 55, 60, 65, 70]) {
  const p = deg * Math.PI / 180;
  line(`       pitch ${deg}deg from horizontal  ->  H/D = ${(bOverA / Math.tan(p)).toFixed(3)}   (ground squash cos p = ${Math.cos(p).toFixed(3)})`);
}
line(`    current _qa-ruinshot.mjs: SQUASH 0.68 = cos ${(Math.acos(0.68) * 180 / Math.PI).toFixed(1)}deg,  WALL_H 1.75 tiles`);

line();
line('  THE LOCK\'S OWN CLAIMS, CHECKED');
line();
const claims = [
  ['one-point / front-on (VP on the centreline)', Math.abs(xVP - R.floor.w / 2) < R.floor.w * 0.02,
    `VP ${Math.abs(xVP - R.floor.w / 2).toFixed(1)}px off a ${(R.floor.w * 0.02).toFixed(0)}px tolerance`],
  ['NOT orthographic (near and far differ)', ratio > 1.05, `ratio ${ratio.toFixed(4)}, need > 1.05`],
  ['near larger than far', nearRow.span > farRow.span, `${nearRow.span} vs ${farRow.span}`],
  ['VP above the frame (looking down, not eye-level)', yVP < 0, `y ${yVP.toFixed(1)}`],
  ['both faces painted (TOP + near FACE)', R.floor.nTop > 0 && R.floor.nFace > 0, `${R.floor.nTop} / ${R.floor.nFace} px`],
];
for (const [what, ok, ev] of claims) {
  line(`    ${ok ? 'HOLDS ' : 'FAILS '}  ${what.padEnd(46)} ${ev}`);
}
line();

mkdirSync('output/ruin', { recursive: true });
writeFileSync('output/ruin/POV-TEMPLATE.json', JSON.stringify(R, null, 1));
line('  wrote output/ruin/POV-TEMPLATE.json');
line();

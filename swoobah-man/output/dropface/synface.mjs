/* synface.mjs — GROUND TRUTH. Slab fields whose face height is known BY
 * CONSTRUCTION, rendered here and then measured by exactly the code that
 * measures the two real subjects (facedet.mjs). A verdict from that code does
 * not count until it has been shown to recover a number it was handed.
 *
 * WHAT EACH FIELD CONTAINS, and why:
 *   TOP SURFACE  cobbled basalt with dark seams and per-cobble jitter
 *   FACE         a band of stated height H directly below the top surface,
 *                darker (a wall in shadow), cobbled the same way, with a LIT
 *                BASE in its lowest 30% where the lava catches it
 *   LAVA         below the face, with its own hot rim on the lava side
 *   NORTH EDGE   top surface abutting lava with NO face — a 2-px bevel and a
 *                shore glow. This is the in-picture null: whatever the detector
 *                reports here is what a bevel plus a shore reads as.
 *   SIDES        a 2-px vertical bevel and NO side face, so the east/west arm
 *                can be checked for inventing one.
 *   BEADS        warm dots on the top surface, at a stated spacing, so the
 *                anchor machinery has something to measure.
 */
import { FK } from './facedet.mjs';

const S2L = new Float64Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; S2L[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
const L2S = (v) => { v = v < 0 ? 0 : v > 1 ? 1 : v; const c = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return Math.round(c * 255); };

const STONE = [62, 48, 52];          // basalt, linear Y 0.0329 — below LAVA_Y 0.09
const LAVA = [240, 90, 25];
const LAVA_RIM = [255, 186, 62];
const BEAD = [255, 180, 110];
const WARM = [255, 128, 48];         // what a lit base / a shore blends toward

function mulhash(a, b) { let x = (a * 374761393 + b * 668265263) >>> 0; x = (x ^ (x >> 13)) >>> 0; x = Math.imul(x, 1274126177) >>> 0; return ((x ^ (x >> 16)) >>> 0) / 4294967296; }

/** a jittered-grid Voronoi cobble field: returns per-pixel (jitter, seamness) */
function cobbleField(w, h, D, scaleAt) {
  const jit = new Float32Array(w * h), seam = new Float32Array(w * h);
  const seeds = [];
  for (let gy = -1; gy * D < h + D; gy++) for (let gx = -1; gx * D < w + D; gx++) {
    const s = scaleAt ? scaleAt(gy * D) : 1;
    seeds.push({ x: (gx + 0.5 + (mulhash(gx, gy) - 0.5) * 0.8) * D * s,
                 y: (gy + 0.5 + (mulhash(gy, gx) - 0.5) * 0.8) * D * s,
                 v: mulhash(gx * 7 + 3, gy * 11 + 5) });
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let d1 = 1e9, d2 = 1e9, v1 = 0;
    for (const s of seeds) {
      const dx = s.x - x, dy = s.y - y;
      if (Math.abs(dx) > 3 * D || Math.abs(dy) > 3 * D) continue;
      const d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; v1 = s.v; } else if (d < d2) d2 = d;
    }
    const i = y * w + x;
    jit[i] = v1;
    seam[i] = Math.sqrt(d2) - Math.sqrt(d1);
  }
  return { jit, seam };
}

/**
 *  opts: { H, slabs, TS, G, D, beadSp, pitched, worldFixed, faceTexture,
 *          shoreOnly, bevel, hotBase }
 *  returns { img, truth: [{y0face, y1face, H, sc}], anchorAt }
 */
export function synth(opts) {
  const o = Object.assign({
    w: 760, h: 660, H: 12, TS: 34, G: 44, D: 13, beadSp: 22,
    pitched: false, worldFixed: true, faceTexture: true,
    shoreOnly: false, bevel: true, hotBase: false, seed: 1,
    texA: 0.16, seamK: 0.52, faceDark: 0.30,
  }, opts);
  const { w, h } = o;
  const d = new Uint8ClampedArray(w * h * 4);
  const scAt = (y) => (o.pitched ? 0.62 + 0.70 * (y / h) : 1);
  const CF = cobbleField(w, h, o.D, o.pitched ? scAt : null);

  const kind = new Int8Array(w * h);          // 0 lava · 1 top · 2 face
  const fac = new Float64Array(w * h).fill(1);
  const warmMix = new Float64Array(w * h);
  const X0 = 46, X1 = w - 46;
  const truth = [];
  let t0 = 24;
  for (let k = 0; k < 40; k++) {
    const sc = scAt(t0);
    const TS = Math.max(8, Math.round(o.TS * sc));
    const G = Math.max(10, Math.round(o.G * sc));
    const H = o.shoreOnly ? 0 : Math.max(0, Math.round(o.H * (o.worldFixed ? sc : 1)));
    if (t0 + TS + H + G > h - 8) break;
    const yFace0 = t0 + TS, yFace1 = t0 + TS + H;
    truth.push({ top0: t0, top1: yFace0, face0: yFace0, face1: yFace1, H, sc, TS, G });
    for (let y = t0; y < yFace1; y++) for (let x = X0; x < X1; x++) {
      const i = y * w + x;
      kind[i] = y < yFace0 ? 1 : 2;
      let f = 1;
      if (y >= yFace0) {
        /* the face: darker, and its lowest 30% is lit by the lava it stands in */
        const u = H > 0 ? (y - yFace0) / H : 0;              // 0 at the top of the face
        f = o.faceDark + 0.20 * o.faceDark * u;
        const LB = Math.max(2, 0.30 * H);
        const s = yFace1 - 1 - y;                            // px above the base
        if (s < LB) {
          const g = 1 - s / LB;
          f = f + (o.hotBase ? 4.2 : 1.55) * (o.faceDark / 0.30) * g * g;
          warmMix[i] = 0.55 * g * g;
        }
      } else {
        if (o.bevel && y < t0 + 2) f *= 0.82;                // the far bevel
        if (y >= yFace0 - 2) f *= 1.06;                      // the crown of the south lip
        /* the SHORE: light spilling out of the lava above onto the top surface */
        const s = y - t0;
        f *= 1 + 2.20 * Math.exp(-s / 2.2);
        warmMix[i] = Math.max(warmMix[i], 0.5 * Math.exp(-s / 2.2));
        if (o.shoreOnly) {                                   // ... and on the south too
          const s2 = yFace0 - 1 - y;
          f *= 1 + 2.20 * Math.exp(-s2 / 2.2);
          warmMix[i] = Math.max(warmMix[i], 0.5 * Math.exp(-s2 / 2.2));
        }
      }
      if (o.bevel && (x < X0 + 2 || x >= X1 - 2)) f *= 0.82; // the side bevel, no side face
      fac[i] = f;
    }
    t0 = yFace1 + G;
  }

  /* paint */
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o4 = i * 4;
    let rgb;
    if (!kind[i]) {
      /* lava, with a hot rim next to stone */
      let near = 0;
      for (let r = 1; r <= 4 && !near; r++)
        for (const [dx, dy] of [[0, r], [0, -r], [r, 0], [-r, 0]]) {
          const X = x + dx, Y = y + dy;
          if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          if (kind[Y * w + X]) { near = 1; break; }
        }
      rgb = near ? LAVA_RIM : LAVA;
    } else {
      const tex = (kind[i] === 2 && !o.faceTexture)
        ? 1
        : (1 + o.texA * (CF.jit[i] - 0.5) * 2) * (CF.seam[i] < 1.1 ? o.seamK : 1);
      const m = fac[i] * tex;
      const wm = warmMix[i];
      rgb = [0, 1, 2].map((c) => {
        const lin = S2L[STONE[c]] * m;
        const wl = S2L[WARM[c]] * m * 0.5;
        return L2S(lin * (1 - wm) + wl * wm);
      });
    }
    d[o4] = rgb[0]; d[o4 + 1] = rgb[1]; d[o4 + 2] = rgb[2]; d[o4 + 3] = 255;
  }
  /* beads down the middle of every top surface */
  for (const t of truth) {
    const sp = Math.max(9, o.beadSp * t.sc), r = Math.max(2.2, 3.4 * t.sc);
    const cy = (t.top0 + t.top1) / 2;
    for (let bx = X0 + sp; bx < X1 - sp / 2; bx += sp) {
      for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++)
        for (let x = Math.floor(bx - r - 1); x <= Math.ceil(bx + r + 1); x++) {
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const q = Math.hypot(x - bx, y - cy);
          if (q > r) continue;
          const o4 = (y * w + x) * 4;
          d[o4] = BEAD[0]; d[o4 + 1] = BEAD[1]; d[o4 + 2] = BEAD[2]; d[o4 + 3] = 255;
        }
    }
  }
  const roi = new Uint8Array(w * h).fill(1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    if (x < 8 || y < 8 || x >= w - 8 || y >= h - 8) roi[y * w + x] = 0;
  const anchorAt = (y) => Math.max(9, o.beadSp * scAt(y));
  return { img: { w, h, d }, truth, anchorAt, scAt, roi, kind, opts: o };
}

void FK;

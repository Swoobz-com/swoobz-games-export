// plateotty plates-v5 (2026-09-27): byte copy of gateotty's proof-r3c/gvtools/probe_r3b.mjs (md5 58ff19a5...) with ONE change: the wanted
// slot records every pixel its quad covers, also where the texel alpha is 0, so a transparent texel's potential visibility (the transmittance
// Tr left by the layers above) is known before alpha is added there. Output format unchanged (pix, tx, ty, alpha, Tr).
// gateotty r3b PROBE (from render_r3bv.mjs): per pose, per requested slot, every hi-res pixel the slot covers: pixel index, texel x/y,
// texel alpha x slot alpha, remaining transmittance of the layers ABOVE (1 = nothing above). Float32 x5 per px -> <out>/<key>__<slot>.f32
// job += slots:[names]. No bone write, no save. // renderer (2026-09-25; from render_r3v.mjs r3). R9: visibility = UNION over rest + every idle frame of the view (J.vis),
// in TWO readings: TOP (top slot at texel alpha >= 26, my r3 reading) and COMP (texel alpha x slot alpha x remaining transmittance of the layers
// above >= 26/255, i.e. the texel shows in the composite). flags: 1 top-unseen a>=128, 2 top-unseen soft 26-229, 4 comp-unseen a>=128, 8 comp-unseen soft.
// (r3 header follows) Reads a rig json COPY into memory (never writes it; no spine_save). NO post-pass:
// stock pose() (setToSetupPose + the p_ animation at t=0), nothing written to any bone afterwards (grep this file: no bone writes).
// Per pose: (1) composite with the S46 r4 rasterizer (my byte copy, md5 da31b342, single pass all slots) on a canvas LARGER than the
// maker's (thief 140 x 128 game px vs 100 x 96; root at 70,108), (2) MY rasterizer over the runtime's world vertices (clipping via
// spine.SkeletonClipping): per-slot coverage bits (texel alpha >= 128, >= 64), top slot (alpha >= 26), hidden-at-rest flags vs the rest pose.
// usage: node render_r3v.mjs <job.json>
//   job = { rig, json, images, unit (render px per rig unit), SS, canvas:{W,H,rx,ry} (game px), out, rest:{skin:pid}, bits:true|false,
//           poses:[{pid, skin, key?, hideRe?}] }
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const QUIET = path.resolve(HERE, '../../../perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt');
const J = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
globalThis.__R4_SINGLE_PASS_ALL = true;
const lib = await import('file:///' + path.resolve(HERE, '../../poseboards-verify/tools/r4-s46-singleall.mjs').split(path.sep).join('/'));
const SS = J.SS, CV = J.canvas, W = CV.W * SS, H = CV.H * SS, RX = CV.rx * SS, RY = CV.ry * SS, UNIT = J.unit;
const doc = JSON.parse(fs.readFileSync(J.json, 'utf8'));
const L = await lib.loadSkeleton({ doc, file: J.json, imagesDir: J.images });
const sp = L.spine;
const slotNames = L.skeletonData.slots.map(s => s.name);
if (slotNames.length > 32) throw new Error('more than 32 slots');
fs.mkdirSync(J.out, { recursive: true });
const texCache = new Map();
function texData(img) {
  let t = texCache.get(img); if (t) return t;
  const c = lib.createCanvas(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0);
  t = { d: x.getImageData(0, 0, img.width, img.height).data, w: img.width, h: img.height }; texCache.set(img, t); return t;
}
function meshes(sk) {
  const out = []; const clipper = new sp.SkeletonClipping(); const world = new Float32Array(8);
  for (const slot of sk.drawOrder) {
    if (!slot.bone.active) { clipper.clipEndWithSlot?.(slot); continue; }
    const att = slot.getAttachment(); let verts, uvs, tris, tex;
    if (att instanceof sp.RegionAttachment) { att.computeWorldVertices(slot, world, 0, 2); verts = world.slice(0, 8); uvs = att.uvs; tris = [0, 1, 2, 2, 3, 0]; tex = att.region?.texture; }
    else if (att instanceof sp.MeshAttachment) { const n = att.worldVerticesLength; const arr = new Float32Array(n); att.computeWorldVertices(slot, 0, n, arr, 0, 2); verts = arr; uvs = att.uvs; tris = att.triangles; tex = att.region?.texture; }
    else if (att instanceof sp.ClippingAttachment) { clipper.clipStart(slot, att); continue; }
    else { clipper.clipEndWithSlot(slot); continue; }
    const alpha = sk.color.a * slot.color.a * att.color.a;
    if (tex) {
      let P = verts, T = uvs, I = tris;
      if (clipper.isClipping()) { clipper.clipTrianglesUnpacked(verts, tris, tris.length, uvs); P = clipper.clippedVertices.slice(); T = clipper.clippedUVs.slice(); I = clipper.clippedTriangles.slice(); }
      out.push({ slot: slot.data.name, sidx: slot.data.index, P, T, I: Array.from(I), img: tex.getImage(), alpha });
    }
    clipper.clipEndWithSlot(slot);
  }
  clipper.clipEnd(); return out;
}
function sampleA(t, u, v) {
  const x = u * t.w - 0.5, y = v * t.h - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), dx = x - x0, dy = y - y0; let a = 0;
  for (let iy = 0; iy < 2; iy++) for (let ix = 0; ix < 2; ix++) { const tx = x0 + ix, ty = y0 + iy; if (tx < 0 || ty < 0 || tx >= t.w || ty >= t.h) continue; a += (ix ? dx : 1 - dx) * (iy ? dy : 1 - dy) * t.d[(ty * t.w + tx) * 4 + 3]; }
  return a;
}
function raster(sk) {
  const b128 = new Uint32Array(W * H), b64 = new Uint32Array(W * H), top = new Int8Array(W * H).fill(-1);
  const tu = new Float32Array(W * H), tv = new Float32Array(W * H), ta = new Uint8Array(W * H), topImg = new Array(W * H);
  for (const m of meshes(sk)) {
    if (!(m.alpha > 0.01)) continue;
    const t = texData(m.img), p = m.P, uv = m.T, I = m.I, bit = (1 << m.sidx) >>> 0;
    for (let k = 0; k < I.length; k += 3) {
      const ia = I[k], ib = I[k + 1], ic = I[k + 2];
      const ax = RX + p[ia * 2] * UNIT, ay = RY - p[ia * 2 + 1] * UNIT, bx = RX + p[ib * 2] * UNIT, by = RY - p[ib * 2 + 1] * UNIT, cx = RX + p[ic * 2] * UNIT, cy = RY - p[ic * 2 + 1] * UNIT;
      const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(det) < 1e-10) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const a = ((by - cy) * (x + .5 - cx) + (cx - bx) * (y + .5 - cy)) / det, b = ((cy - ay) * (x + .5 - cx) + (ax - cx) * (y + .5 - cy)) / det, c = 1 - a - b;
        if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
        const u = uv[ia * 2] * a + uv[ib * 2] * b + uv[ic * 2] * c, v = uv[ia * 2 + 1] * a + uv[ib * 2 + 1] * b + uv[ic * 2 + 1] * c;
        const al = sampleA(t, u, v); const pix = y * W + x;
        if (al >= 128) b128[pix] |= bit;
        if (al >= 64) b64[pix] |= bit;
        if (al >= 26) { top[pix] = m.sidx; topImg[pix] = m.img; tu[pix] = u; tv[pix] = v; ta[pix] = Math.min(255, Math.round(al)); }
      }
    }
  }
  return { b128, b64, top, topImg, tu, tv, ta };
}
function draw(sk) { const c = lib.createCanvas(W, H), x = c.getContext('2d'); x.translate(RX, RY); x.scale(UNIT, -UNIT); lib.drawSkeleton(x, L, sk); return c; }
function posed(p) { return lib.pose(L, { skin: p.skin, animation: 'p_' + p.pid }, 0); }
function dil3(vis) {
  for (const [img, g] of vis) { const t = texData(img); const d = new Uint8Array(g.length);
    for (let y = 0; y < t.h; y++) for (let x2 = 0; x2 < t.w; x2++) { if (!g[y * t.w + x2]) continue; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const yy = y + dy, xx = x2 + dx; if (yy >= 0 && xx >= 0 && yy < t.h && xx < t.w) d[yy * t.w + xx] = 1; } }
    vis.set(img, d); }
  return vis;
}
function markTop(R0, vis) {
  for (let i = 0; i < W * H; i++) { if (R0.top[i] < 0 || R0.ta[i] < 26) continue; const img = R0.topImg[i]; const t = texData(img); let g = vis.get(img); if (!g) { g = new Uint8Array(t.w * t.h); vis.set(img, g); }
    const tx = Math.floor(R0.tu[i] * t.w), ty = Math.floor(R0.tv[i] * t.h); if (tx >= 0 && ty >= 0 && tx < t.w && ty < t.h) g[ty * t.w + tx] = 1; }
}
const Tr = new Float32Array(W * H), mA = new Float32Array(W * H);
function markComp(sk, vis) {
  Tr.fill(1); const ms = meshes(sk).reverse();
  for (const m of ms) {
    if (!(m.alpha > 0.01)) continue;
    const t = texData(m.img), p = m.P, uv = m.T, I = m.I; let g = vis.get(m.img); if (!g) { g = new Uint8Array(t.w * t.h); vis.set(m.img, g); }
    const touched = [];
    for (let k = 0; k < I.length; k += 3) {
      const ia = I[k], ib = I[k + 1], ic = I[k + 2];
      const ax = RX + p[ia * 2] * UNIT, ay = RY - p[ia * 2 + 1] * UNIT, bx = RX + p[ib * 2] * UNIT, by = RY - p[ib * 2 + 1] * UNIT, cx = RX + p[ic * 2] * UNIT, cy = RY - p[ic * 2 + 1] * UNIT;
      const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(det) < 1e-10) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const a = ((by - cy) * (x + .5 - cx) + (cx - bx) * (y + .5 - cy)) / det, b = ((cy - ay) * (x + .5 - cx) + (ax - cx) * (y + .5 - cy)) / det, c = 1 - a - b;
        if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
        const u = uv[ia * 2] * a + uv[ib * 2] * b + uv[ic * 2] * c, v = uv[ia * 2 + 1] * a + uv[ib * 2 + 1] * b + uv[ic * 2 + 1] * c;
        const al = sampleA(t, u, v) * m.alpha; const pix = y * W + x;
        if (al * Tr[pix] >= 26) { const tx = Math.floor(u * t.w), ty = Math.floor(v * t.h); if (tx >= 0 && ty >= 0 && tx < t.w && ty < t.h) g[ty * t.w + tx] = 1; }
        if (mA[pix] === 0) touched.push(pix);
        if (al > mA[pix]) mA[pix] = al;
      }
    }
    for (const pix of touched) { Tr[pix] *= (1 - Math.min(255, mA[pix]) / 255); mA[pix] = 0; }
  }
}

function probe(sk, want) {
  Tr.fill(1); const ms = meshes(sk).reverse(); const res = {};
  for (const m of ms) {
    if (!(m.alpha > 0.01)) continue;
    const t = texData(m.img), p = m.P, uv = m.T, I = m.I; const rec = want.includes(m.slot) ? [] : null;
    const touched = [];
    for (let k = 0; k < I.length; k += 3) {
      const ia = I[k], ib = I[k + 1], ic = I[k + 2];
      const ax = RX + p[ia * 2] * UNIT, ay = RY - p[ia * 2 + 1] * UNIT, bx = RX + p[ib * 2] * UNIT, by = RY - p[ib * 2 + 1] * UNIT, cx = RX + p[ic * 2] * UNIT, cy = RY - p[ic * 2 + 1] * UNIT;
      const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(det) < 1e-10) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const a = ((by - cy) * (x + .5 - cx) + (cx - bx) * (y + .5 - cy)) / det, b = ((cy - ay) * (x + .5 - cx) + (ax - cx) * (y + .5 - cy)) / det, c = 1 - a - b;
        if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
        const u = uv[ia * 2] * a + uv[ib * 2] * b + uv[ic * 2] * c, v = uv[ia * 2 + 1] * a + uv[ib * 2 + 1] * b + uv[ic * 2 + 1] * c;
        const al = sampleA(t, u, v) * m.alpha; const pix = y * W + x;
        if (rec) rec.push(pix, u * t.w, v * t.h, al, Tr[pix]);   // plateotty v5: EVERY px of the quad (al may be 0): the potential footprint
        if (mA[pix] === 0) touched.push(pix);
        if (al > mA[pix]) mA[pix] = al;
      }
    }
    for (const pix of touched) { Tr[pix] *= (1 - Math.min(255, mA[pix]) / 255); mA[pix] = 0; }
    if (rec) res[m.slot] = { rec: new Float32Array(rec), tw: t.w, th: t.h };
  }
  return res;
}
fs.mkdirSync(J.out, { recursive: true }); const meta = {};
for (const p of J.poses) {
  if (fs.existsSync(QUIET)) { console.log('QUIET-BOX appeared'); process.exit(3); }
  const key = p.key ?? p.pid; const sk = posed(p); const r = probe(sk, J.slots);
  meta[key] = {};
  for (const [sl, v] of Object.entries(r)) { fs.writeFileSync(path.join(J.out, `${key}__${sl}.f32`), Buffer.from(v.rec.buffer)); meta[key][sl] = { tw: v.tw, th: v.th, n: v.rec.length / 5 }; }
  const c = draw(sk); fs.writeFileSync(path.join(J.out, key + '.png'), c.toBuffer('image/png'));
}
fs.writeFileSync(path.join(J.out, 'meta.json'), JSON.stringify({ W, H, RX, RY, UNIT, SS, meta }));
console.log('probe', J.poses.length);

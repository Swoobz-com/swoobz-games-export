// gateotty instrument (2026-09-24). Renders every key pose of a COPY of the maker's JSON (read-only; no spine_save).
// Two independent products per pose x view:
//   full.png  composite from the S46 r4 rasterizer (byte copy + the same one-line single-pass patch, md5 da31b342 = maker's)
//   id.png / bits.png  MY OWN rasterizer over the runtime's world vertices (clipping via spine.SkeletonClipping):
//             bits.png RGBA = 32-bit per-slot coverage (texel alpha >= 128 at the pixel centre, occlusion ignored)
//             id.png   R = top slot index+1, G = 255 if the top texel was NOT visible at the view's setup pose
//                      (hidden-at-rest exposure, rest texel set dilated by DIL texels), B = 255 if the top texel lies on
//                      its part's own soft edge (texel alpha 26..229) and that edge texel was hidden at rest
// usage: node render_verify.mjs <rig thief|cyan> <outDir> [SS]
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PB = path.resolve(HERE, '../../poseboards');
const QUIET = path.resolve(HERE, '../../../perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt');
const [rig, OUT, ssArg] = process.argv.slice(2);
const SS = Number(ssArg ?? 12), DIL = 3;
const R = rig === 'thief'
  ? { json: path.join(PB, 'thief/thief-poses.json'), imgs: path.join(PB, 'thief/images'), manifest: path.join(PB, 'thief/poses.json'),
      unit: SS * 45 / 55, W: 70, H: 66, rx: 35, ry: 60, single: true, skins: { F: 'front', S: 'side', B: 'back' } }
  : { json: path.join(PB, 'cyan/cyan-poses.json'), imgs: path.join(PB, 'cyan/images'), manifest: path.join(PB, 'cyan/poses.json'),
      unit: SS / 2, W: 70, H: 72, rx: 35, ry: 64, single: false, skins: { F: 'front', S: 'side', B: 'back' } };
globalThis.__R4_SINGLE_PASS_ALL = R.single;
const lib = await import('./r4-s46-singleall.mjs');
// read the JSON into memory and work on that copy only
const doc = JSON.parse(fs.readFileSync(R.json, 'utf8'));
const L = await lib.loadSkeleton({ doc, file: R.json, imagesDir: R.imgs });
const sp = L.spine;
const manifest = JSON.parse(fs.readFileSync(R.manifest, 'utf8'));
const W = R.W * SS, H = R.H * SS, RX = R.rx * SS, RY = R.ry * SS, U = R.unit;
fs.mkdirSync(OUT, { recursive: true });
const texCache = new Map();
function texData(img) {
  let t = texCache.get(img); if (t) return t;
  const c = lib.createCanvas(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0);
  t = { d: x.getImageData(0, 0, img.width, img.height).data, w: img.width, h: img.height }; texCache.set(img, t); return t;
}
function meshes(sk) {
  const out = []; const world = new Float32Array(8 * 4096); const clipper = new sp.SkeletonClipping();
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
function sampleA(t, u, v) { // bilinear texture alpha 0..255 at normalised uv, same centre convention as the r4 single pass
  const x = u * t.w - 0.5, y = v * t.h - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), dx = x - x0, dy = y - y0; let a = 0;
  for (let iy = 0; iy < 2; iy++) for (let ix = 0; ix < 2; ix++) { const tx = x0 + ix, ty = y0 + iy; if (tx < 0 || ty < 0 || tx >= t.w || ty >= t.h) continue; a += (ix ? dx : 1 - dx) * (iy ? dy : 1 - dy) * t.d[(ty * t.w + tx) * 4 + 3]; }
  return a;
}
function raster(sk) { // -> per-pixel: bits (Uint32), top slot, top img, top texel u/v, top texel alpha
  const bits = new Uint32Array(W * H), top = new Int16Array(W * H).fill(-1), tu = new Float32Array(W * H), tv = new Float32Array(W * H), ta = new Uint8Array(W * H); const topImg = new Array(W * H);
  for (const m of meshes(sk)) {
    if (!(m.alpha > 0.01)) continue;
    const t = texData(m.img), p = m.P, uv = m.T, I = m.I;
    for (let k = 0; k < I.length; k += 3) {
      const ia = I[k], ib = I[k + 1], ic = I[k + 2];
      const ax = RX + p[ia * 2] * U, ay = RY - p[ia * 2 + 1] * U, bx = RX + p[ib * 2] * U, by = RY - p[ib * 2 + 1] * U, cx = RX + p[ic * 2] * U, cy = RY - p[ic * 2 + 1] * U;
      const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(det) < 1e-10) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const a = ((by - cy) * (x + .5 - cx) + (cx - bx) * (y + .5 - cy)) / det, b = ((cy - ay) * (x + .5 - cx) + (ax - cx) * (y + .5 - cy)) / det, c = 1 - a - b;
        if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
        const u = uv[ia * 2] * a + uv[ib * 2] * b + uv[ic * 2] * c, v = uv[ia * 2 + 1] * a + uv[ib * 2 + 1] * b + uv[ic * 2 + 1] * c;
        const al = sampleA(t, u, v); const pix = y * W + x;
        if (al >= 128) bits[pix] |= (1 << m.sidx) >>> 0;
        if (al >= 26) { top[pix] = m.sidx; topImg[pix] = m.img; tu[pix] = u; tv[pix] = v; ta[pix] = Math.min(255, Math.round(al)); }
      }
    }
  }
  return { bits, top, topImg, tu, tv, ta };
}
function png(buf4, name) { const c = lib.createCanvas(W, H), x = c.getContext('2d'); const im = x.createImageData(W, H); im.data.set(buf4); x.putImageData(im, 0, 0); fs.writeFileSync(name, c.toBuffer('image/png')); }
function boneDump(sk) { const b = {}; for (const bone of sk.bones) b[bone.data.name] = [bone.worldX, bone.worldY, bone.a, bone.b, bone.c, bone.d, bone.active !== false]; return b; }
const restVis = {}; // per view: Map(img -> Uint8Array texel visibility, dilated)
const log = { rig, SS, unit: U, W, H, RX, RY, DIL, slots: L.skeletonData.slots.map(s => s.name), poses: {} };
let n = 0; const t0 = Date.now();
for (const m of manifest) {
  for (const v of m.views) {
    if (fs.existsSync(QUIET)) { console.log('QUIET BOX appeared: stopping after', n); fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify({ ...log, paused: true }, null, 1)); process.exit(3); }
    let anim = m.anim;
    if (rig === 'cyan' && anim === 's46idle.f0') anim = 'idle'; else if (rig === 'cyan' && anim !== 'setup') anim = `${m.anim}.${v}`;
    const opts = { skin: R.skins[v] }; if (anim !== 'setup') opts.animation = anim;
    const sk = lib.pose(L, opts, 0);
    const key = `${m.anim}__${v}`;
    const c = lib.createCanvas(W, H), x = c.getContext('2d'); x.translate(RX, RY); x.scale(U, -U); lib.drawSkeleton(x, L, sk);
    fs.writeFileSync(path.join(OUT, `${key}__full.png`), c.toBuffer('image/png'));
    const r = raster(sk);
    if (m.anim === 'setup') { // build the rest-visible texel sets for this view
      const vis = new Map();
      for (let i = 0; i < W * H; i++) { if (r.top[i] < 0 || r.ta[i] < 26) continue; const img = r.topImg[i]; const t = texData(img); let g = vis.get(img); if (!g) { g = new Uint8Array(t.w * t.h); vis.set(img, g); }
        const tx = Math.floor(r.tu[i] * t.w), ty = Math.floor(r.tv[i] * t.h); if (tx >= 0 && ty >= 0 && tx < t.w && ty < t.h) g[ty * t.w + tx] = 1; }
      for (const [img, g] of vis) { const t = texData(img); const d = new Uint8Array(g.length);
        for (let y = 0; y < t.h; y++) for (let x2 = 0; x2 < t.w; x2++) { if (!g[y * t.w + x2]) continue; for (let dy = -DIL; dy <= DIL; dy++) for (let dx = -DIL; dx <= DIL; dx++) { const yy = y + dy, xx = x2 + dx; if (yy >= 0 && xx >= 0 && yy < t.h && xx < t.w) d[yy * t.w + xx] = 1; } }
        vis.set(img, d); }
      restVis[v] = vis;
    }
    const idb = new Uint8ClampedArray(W * H * 4), bb = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const b = r.bits[i]; bb[i * 4] = b & 255; bb[i * 4 + 1] = (b >>> 8) & 255; bb[i * 4 + 2] = (b >>> 16) & 255; bb[i * 4 + 3] = (b >>> 24) & 255;
      idb[i * 4 + 3] = 255; if (r.top[i] < 0) continue; idb[i * 4] = r.top[i] + 1;
      const img = r.topImg[i], t = texData(img), vis = restVis[v]?.get(img);
      const tx = Math.floor(r.tu[i] * t.w), ty = Math.floor(r.tv[i] * t.h);
      const seen = vis && tx >= 0 && ty >= 0 && tx < t.w && ty < t.h ? vis[ty * t.w + tx] : 0;
      if (!seen && r.ta[i] >= 128) idb[i * 4 + 1] = 255;
      if (!seen && r.ta[i] >= 26 && r.ta[i] <= 229) idb[i * 4 + 2] = 255;
    }
    // bits.png: alpha channel carries slot bits 24..31; write as raw .bin to avoid premultiplied PNG loss
    fs.writeFileSync(path.join(OUT, `${key}__bits.bin.gz`), zlib.gzipSync(Buffer.from(r.bits.buffer), { level: 1 }));
    png(idb, path.join(OUT, `${key}__id.png`));
    log.poses[key] = { anim, bones: boneDump(sk) };
    n++;
  }
}
fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify(log, null, 1));
console.log(rig, 'poses', n, 'in', ((Date.now() - t0) / 1000).toFixed(1), 's');

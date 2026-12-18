// gateotty s49 r3 verify: byte copy of proof-r3c-verify/tools/render_r3bv.mjs; ONLY the QUIET-BOX and r4 lib paths re-pointed for this folder depth.
// gateotty proof-r3b verify renderer (2026-09-25; from render_r3v.mjs r3). R9: visibility = UNION over rest + every idle frame of the view (J.vis),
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
const QUIET = path.resolve(HERE, '../../perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt');
const J = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
globalThis.__R4_SINGLE_PASS_ALL = true;
const lib = await import('file:///' + path.resolve(HERE, '../../cast-expressive-20260924/poseboards-verify/tools/r4-s46-singleall.mjs').split(path.sep).join('/'));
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
const visTop = {}, visComp = {};
for (const [skin, pids] of Object.entries(J.vis ?? {})) {
  const vt = new Map(), vc = new Map();
  for (const pid of pids) { const sk = posed({ pid, skin }); markTop(raster(sk), vt); markComp(sk, vc); }
  visTop[skin] = dil3(vt); visComp[skin] = dil3(vc);
}
const rec = {}; const t0 = Date.now(); let n = 0;
for (const p of J.poses) {
  if (fs.existsSync(QUIET)) { console.log('QUIET-BOX appeared: stopping after', n); fs.writeFileSync(path.join(J.out, 'stats.json'), JSON.stringify({ paused: true, rec })); process.exit(3); }
  const key = p.key ?? p.pid; const recF = path.join(J.out, key + '.json');
  if (fs.existsSync(recF)) { rec[key] = JSON.parse(fs.readFileSync(recF, 'utf8')); continue; }
  const sk = posed(p);
  if (p.hideRe) { const re = new RegExp(p.hideRe); for (const s of sk.slots) if (re.test(s.data.name)) s.color.a = 0; }
  const c = draw(sk);
  fs.writeFileSync(path.join(J.out, key + '.png'), c.toBuffer('image/png'));
  const r = { pid: p.pid, skin: p.skin };
  const atts = {}; const clips = {};
  for (const s of sk.slots) { const a = s.getAttachment(); if (!a) continue; atts[s.data.name] = a.name;
    if (a instanceof sp.ClippingAttachment) { const arr = new Float32Array(a.worldVerticesLength); a.computeWorldVertices(s, 0, a.worldVerticesLength, arr, 0, 2); clips[s.data.name] = Array.from(arr); } }
  r.atts = atts; r.clips = clips;
  const bones = {}; for (const b of sk.bones) bones[b.data.name] = [b.worldX, b.worldY, b.a, b.b, b.c, b.d, b.x, b.y, b.rotation, b.scaleX, b.scaleY, b.shearX, b.shearY]; r.bones = bones;
  if (J.bits && !p.hideRe) {
    const R = raster(sk); const flags = new Uint8Array(W * H); const vT = visTop[p.skin], vC = visComp[p.skin];
    if (vT) for (let i = 0; i < W * H; i++) {
      if (R.top[i] < 0) continue; const img = R.topImg[i], t = texData(img);
      const tx = Math.floor(R.tu[i] * t.w), ty = Math.floor(R.tv[i] * t.h); const inb = tx >= 0 && ty >= 0 && tx < t.w && ty < t.h;
      const gT = vT.get(img), gC = vC.get(img);
      const sT = gT && inb ? gT[ty * t.w + tx] : 0, sC = gC && inb ? gC[ty * t.w + tx] : 0;
      const soft = R.ta[i] >= 26 && R.ta[i] <= 229;
      if (!sT && R.ta[i] >= 128) flags[i] |= 1;
      if (!sT && soft) flags[i] |= 2;
      if (!sC && R.ta[i] >= 128) flags[i] |= 4;
      if (!sC && soft) flags[i] |= 8;
    }
    fs.writeFileSync(path.join(J.out, key + '.bits.gz'), zlib.gzipSync(Buffer.concat([Buffer.from(R.b128.buffer), Buffer.from(R.b64.buffer), Buffer.from(R.top.buffer), Buffer.from(flags.buffer)]), { level: 1 }));
  }
  rec[key] = r; n++; fs.writeFileSync(recF, JSON.stringify(r));
}
fs.writeFileSync(path.join(J.out, 'stats.json'), JSON.stringify({ rig: J.rig, SS, W, H, RX, RY, UNIT, slots: slotNames, json: J.json, n, seconds: (Date.now() - t0) / 1000, rec }));
console.log(J.rig, n, 'renders in', ((Date.now() - t0) / 1000).toFixed(1), 's; unit', UNIT.toFixed(4), 'px/rig; SS', SS);

// plateotty plates-v2 (2026-09-24). Renders a PATCHED IN-MEMORY COPY of a Spine JSON with the S46 r4 rasterizer
// (gateotty's byte copy, md5 da31b342, imported read-only) plus gateotty's own per-slot coverage rasterizer
// (copied from poseboards-verify/tools/render_verify.mjs, same thresholds: texel alpha >= 128 = covered).
// Nothing is written next to the source JSON; outputs go to job.out only.
// usage: node rig_render.mjs <job.json>
// job = { doc, imagesDir, out, SS, W, H, rx, ry, unit, patch: { attachments: [{skin, slot, name, att}], slots: [{name, bone, attachment, before}] },
//         poses: [{ key, skin, animation?, time?, bones?: {bone: {x?,y?,rotation?,scaleX?,scaleY?, dx?,dy?,dsx?,dsy?}}, slots?: {slot: attName|null} }] }
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.resolve(HERE, '../../poseboards-verify/tools/r4-s46-singleall.mjs');
const QUIET = path.resolve(HERE, '../../../perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt');
const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
globalThis.__R4_SINGLE_PASS_ALL = !!job.singleAll;
const lib = await import(pathToFileURL(LIB).href);
const doc = JSON.parse(fs.readFileSync(job.doc, 'utf8'));
if (job.keepAnimations) { const k = new Set(job.keepAnimations); for (const n of Object.keys(doc.animations || {})) if (!k.has(n)) delete doc.animations[n]; }
const P = job.patch || {};
for (const s of P.slots || []) {           // insert new slots (draw order = array order)
  const i = s.before ? doc.slots.findIndex(q => q.name === s.before) : doc.slots.length;
  const slot = { name: s.name, bone: s.bone }; if (s.attachment) slot.attachment = s.attachment; if (s.color) slot.color = s.color;
  doc.slots.splice(i < 0 ? doc.slots.length : i, 0, slot);
}
for (const a of P.attachments || []) {
  const sk = doc.skins.find(q => q.name === a.skin); sk.attachments[a.slot] = sk.attachments[a.slot] || {}; sk.attachments[a.slot][a.name] = a.att;
}
for (const b of P.bones || []) { const bd = doc.bones.find(q => q.name === b.name); if (!bd) throw new Error('no bone ' + b.name); Object.assign(bd, b.set); }
for (const d of P.deleteAttachments || []) { const sk = doc.skins.find(q => q.name === d.skin); if (sk.attachments[d.slot]) delete sk.attachments[d.slot][d.name]; }
const L = await lib.loadSkeleton({ doc, file: job.doc, imagesDir: job.imagesDir });
const sp = L.spine;
const SS = job.SS, W = job.W * SS, H = job.H * SS, RX = job.rx * SS, RY = job.ry * SS, U = job.unit;
fs.mkdirSync(job.out, { recursive: true });
const texCache = new Map();
function texData(img) { let t = texCache.get(img); if (t) return t; const c = lib.createCanvas(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0); t = { d: x.getImageData(0, 0, img.width, img.height).data, w: img.width, h: img.height }; texCache.set(img, t); return t; }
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
    if (tex) { let Pp = verts, T = uvs, I = tris; if (clipper.isClipping()) { clipper.clipTrianglesUnpacked(verts, tris, tris.length, uvs); Pp = clipper.clippedVertices.slice(); T = clipper.clippedUVs.slice(); I = clipper.clippedTriangles.slice(); } out.push({ slot: slot.data.name, sidx: slot.data.index, P: Pp, T, I: Array.from(I), img: tex.getImage(), alpha }); }
    clipper.clipEndWithSlot(slot);
  }
  clipper.clipEnd(); return out;
}
function sampleA(t, u, v) { const x = u * t.w - 0.5, y = v * t.h - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), dx = x - x0, dy = y - y0; let a = 0;
  for (let iy = 0; iy < 2; iy++) for (let ix = 0; ix < 2; ix++) { const tx = x0 + ix, ty = y0 + iy; if (tx < 0 || ty < 0 || tx >= t.w || ty >= t.h) continue; a += (ix ? dx : 1 - dx) * (iy ? dy : 1 - dy) * t.d[(ty * t.w + tx) * 4 + 3]; } return a; }
function raster(sk) {
  const bits = new Uint32Array(W * H), top = new Int16Array(W * H).fill(-1);
  for (const m of meshes(sk)) { if (!(m.alpha > 0.01)) continue; const t = texData(m.img), p = m.P, uv = m.T, I = m.I;
    for (let k = 0; k < I.length; k += 3) { const ia = I[k], ib = I[k + 1], ic = I[k + 2];
      const ax = RX + p[ia * 2] * U, ay = RY - p[ia * 2 + 1] * U, bx = RX + p[ib * 2] * U, by = RY - p[ib * 2 + 1] * U, cx = RX + p[ic * 2] * U, cy = RY - p[ic * 2 + 1] * U;
      const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(det) < 1e-10) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const a = ((by - cy) * (x + .5 - cx) + (cx - bx) * (y + .5 - cy)) / det, b = ((cy - ay) * (x + .5 - cx) + (ax - cx) * (y + .5 - cy)) / det, c = 1 - a - b;
        if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue; const u = uv[ia * 2] * a + uv[ib * 2] * b + uv[ic * 2] * c, v = uv[ia * 2 + 1] * a + uv[ib * 2 + 1] * b + uv[ic * 2 + 1] * c;
        const al = sampleA(t, u, v); const pix = y * W + x; if (al >= 128) bits[pix] |= (1 << m.sidx) >>> 0; if (al >= 26) top[pix] = m.sidx; } } }
  return { bits, top };
}
function applyBones(sk, spec) {
  for (const [name, o] of Object.entries(spec || {})) { const b = sk.findBone(name); if (!b) throw new Error('no bone ' + name);
    for (const k of ['x', 'y', 'rotation', 'scaleX', 'scaleY']) if (o[k] !== undefined) b[k] = o[k];
    if (o.dx) b.x += o.dx; if (o.dy) b.y += o.dy; if (o.drot) b.rotation += o.drot; if (o.dsx) b.scaleX *= o.dsx; if (o.dsy) b.scaleY *= o.dsy; }
}
const log = { SS, unit: U, W, H, RX, RY, slots: L.skeletonData.slots.map(s => s.name), poses: {} };
for (const ps of job.poses) {
  if (fs.existsSync(QUIET)) { console.log('QUIET BOX appeared: stopping'); fs.writeFileSync(path.join(job.out, 'log.json'), JSON.stringify({ ...log, paused: true }, null, 1)); process.exit(3); }
  const opts = { skin: ps.skin }; if (ps.animation) opts.animation = ps.animation;
  const sk = lib.pose(L, opts, ps.time ?? 0);
  if (ps.bones || ps.slots) { applyBones(sk, ps.bones); for (const [s, a] of Object.entries(ps.slots || {})) sk.findSlot(s).setAttachment(a === null ? null : sk.getAttachmentByName(s, a)); sk.updateWorldTransform(sp.Physics.update); }
  const c = lib.createCanvas(W, H), x = c.getContext('2d'); x.translate(RX, RY); x.scale(U, -U); lib.drawSkeleton(x, L, sk);
  fs.writeFileSync(path.join(job.out, `${ps.key}__full.png`), c.toBuffer('image/png'));
  if (!ps.noBits) { const r = raster(sk); fs.writeFileSync(path.join(job.out, `${ps.key}__bits.bin.gz`), zlib.gzipSync(Buffer.from(r.bits.buffer), { level: 1 })); }
  const bones = {}; for (const b of sk.bones) bones[b.data.name] = [b.worldX, b.worldY, b.a, b.b, b.c, b.d];
  log.poses[ps.key] = { bones };
}
fs.writeFileSync(path.join(job.out, 'log.json'), JSON.stringify(log));
console.log('rendered', job.poses.length);

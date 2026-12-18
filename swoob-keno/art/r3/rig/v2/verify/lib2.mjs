/**
 * gateotty's OWN rig instrument (independent of rigotty's measure_rig.*).
 * Runtime: @esotericsoftware/spine-core 4.3.13 installed in the session scratchpad (SPINE_CORE env),
 * renderer: @napi-rs/canvas (CANVAS env) — my own affine region rasteriser, fixed world->screen camera
 * (no bounds-centring, so composite and isolation align to 0 px by construction).
 * v2 copy of my round-1 lib. READ-ONLY on the rig: JSON/atlas/png are read, never written. Isolations = slots skipped at draw time.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const RIG = path.dirname(HERE); // = art/r3/rig/v2
export const S = await import(pathToFileURL(process.env.SPINE_CORE).href);
const C = await import(pathToFileURL(process.env.CANVAS).href);
export const { createCanvas, loadImage } = C.default ?? C;

const atlasText = fs.readFileSync(path.join(RIG, 'swoob_rig_v2.atlas'), 'utf8');
export function loadData(file) {
  const atlas = new S.TextureAtlas(atlasText);
  const loader = new S.AtlasAttachmentLoader(atlas, false);
  const json = new S.SkeletonJson(loader);
  return json.readSkeletonData(JSON.parse(fs.readFileSync(path.join(RIG, file), 'utf8')));
}
export function makeInstance(data) {
  const sk = new S.Skeleton(data);
  sk.setupPose();
  sk.updateWorldTransform(S.Physics.update);
  const sd = new S.AnimationStateData(data);
  sd.defaultMix = 0;
  const st = new S.AnimationState(sd);
  return { sk, st };
}
/** full numeric pose: bone world matrices + slot attachment names + slot rgba */
export function pose(sk) {
  const v = [], att = [];
  for (const b of sk.bones) { const p = b.appliedPose; v.push(p.a, p.b, p.c, p.d, p.worldX, p.worldY); }
  for (const s of sk.slots) {
    const p = s.appliedPose; const a = p.attachment;
    att.push(a ? a.name : null);
    v.push(a ? p.color.a : 0, p.color.r, p.color.g, p.color.b);
  }
  return { v, att };
}
export function poseDiff(p, q) {
  let m = 0;
  for (let i = 0; i < p.v.length; i++) m = Math.max(m, Math.abs(p.v[i] - q.v[i]));
  let am = 0; for (let i = 0; i < p.att.length; i++) if (p.att[i] !== q.att[i]) am++;
  return { m, am };
}
/** reference pose of one clip at local time tau: fresh instance, one apply */
const refCache = new Map();
export function refPose(file, data, anim, tau, track = 0) {
  const key = `${file}|${anim}|${tau.toFixed(9)}|${track}`;
  if (refCache.has(key)) return refCache.get(key);
  const { sk, st } = makeInstance(data);
  const e = st.setAnimation(track, anim, false);
  e.trackTime = tau;
  st.apply(sk); sk.updateWorldTransform(S.Physics.update);
  const p = pose(sk); refCache.set(key, p); return p;
}
/** world vertices of a slot's region: returns {verts:[x0,y0..x3,y3], uvs:[u0,v0..], blend, alpha, name} */
export function regionQuads(sk, skip = () => false) {
  const out = [];
  for (const slot of sk.drawOrder.appliedPose) {
    const p = slot.appliedPose; const a = p.attachment;
    if (!a || !(a instanceof S.RegionAttachment)) continue;
    if (skip(slot.data.name, a.name)) continue;
    const alpha = p.color.a * a.color.a;
    if (alpha <= 0) continue;
    const verts = new Float32Array(8);
    a.computeWorldVertices(slot, a.getOffsets(p), verts, 0, 2);
    const seq = a.sequence; const uvs = seq.getUVs(seq.resolveIndex(p));
    const blend = slot.data.blendMode; // 0 normal, 1 additive
    const tint = [p.color.r * a.color.r, p.color.g * a.color.g, p.color.b * a.color.b];
    out.push({ slot: slot.data.name, name: a.name, verts: Array.from(verts), uvs: Array.from(uvs), blend, alpha, tint });
  }
  return out;
}
let atlasImg = null;
export async function atlasImage() {
  if (!atlasImg) atlasImg = await loadImage(fs.readFileSync(path.join(RIG, 'swoob_rig_v2.png')));
  return atlasImg;
}
/** solve affine M (a,b,c,d,e,f canvas convention) mapping 3 src pts -> 3 dst pts */
function affine3(s, d) {
  const [x0, y0, x1, y1, x2, y2] = s; const [X0, Y0, X1, Y1, X2, Y2] = d;
  const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  const a = ((X1 - X0) * (y2 - y0) - (X2 - X0) * (y1 - y0)) / det;
  const c = ((X2 - X0) * (x1 - x0) - (X1 - X0) * (x2 - x0)) / det;
  const b = ((Y1 - Y0) * (y2 - y0) - (Y2 - Y0) * (y1 - y0)) / det;
  const dd = ((Y2 - Y0) * (x1 - x0) - (Y1 - Y0) * (x2 - x0)) / det;
  const e = X0 - a * x0 - c * y0; const f = Y0 - b * x0 - dd * y0;
  return [a, b, c, dd, e, f];
}
/** draw quads into ctx; view = world->screen [sx, 0, 0, sy, tx, ty] (sy negative for y-up world) */
export async function drawQuads(ctx, quads, view) {
  const img = await atlasImage(); const W = img.width, H = img.height;
  for (const q of quads) {
    if (q.tint.some(t => Math.abs(t - 1) > 1e-6)) throw new Error(`RGB tint not supported: ${q.slot}`);
    const src = [q.uvs[0] * W, q.uvs[1] * H, q.uvs[2] * W, q.uvs[3] * H, q.uvs[4] * W, q.uvs[5] * H];
    const dst = [];
    for (let i = 0; i < 6; i += 2) dst.push(view[0] * q.verts[i] + view[4], view[3] * q.verts[i + 1] + view[5]);
    const M = affine3(src, dst);
    const us = [q.uvs[0], q.uvs[2], q.uvs[4], q.uvs[6]].map(u => u * W);
    const vs = [q.uvs[1], q.uvs[3], q.uvs[5], q.uvs[7]].map(v => v * H);
    const rx = Math.min(...us), ry = Math.min(...vs), rw = Math.max(...us) - rx, rh = Math.max(...vs) - ry;
    ctx.save();
    ctx.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    ctx.globalAlpha = Math.min(1, q.alpha);
    ctx.globalCompositeOperation = q.blend === 1 ? 'lighter' : 'source-over';
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, rx, ry, rw, rh, rx, ry, rw, rh);
    ctx.restore();
  }
}
export function applyAt(sk, st) { st.apply(sk); sk.updateWorldTransform(S.Physics.update); }

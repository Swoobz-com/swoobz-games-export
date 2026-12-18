// PROOF ROUND 3b renderer (= proof-r3 render_frames.mjs + a rest+idle UNION visibility map for the R9 cut-edge flag).
// PROOF ROUND 3 renderer: ONE process per batch renders every requested pose of a Spine json STRAIGHT from the json (stock spine-core
// pose(), the r4 single-pass rasterizer md5 da31b342 as in R2). It writes NO bone after pose(): the R2 ground post-pass (lift, cloak x0.85,
// body-only replay) is deleted (spec v4 §1.5). In assert mode it EXITS 4 with the pose id if any thief pose's lowest alpha>=64 row is more
// than 0.40 game px below the ground line. QUIET-BOX guard: exits 3 if output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt appears.
// Per pose it also writes (optional) per-slot coverage bits from a second rasterizer over the runtime's world vertices (texel alpha >= 128
// and >= 64, the top slot; clipping via spine.SkeletonClipping; after gateotty's render_r2v.mjs), the bone world transforms and the
// world vertices of every clipping attachment (the face opening).
// usage: node render_frames.mjs <job.json>
//   job = { name, rig: 'thief'|'cyan', json, images, unit (render px per rig unit), SS, canvas: {W, H, rx, ry} (game px), out,
//           mode: 'render'|'assert'|'pin', bits: [pid...] | true, poses: [{pid, skin, anim?, hideRe?, key?}] }
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const H = path.dirname(fileURLToPath(import.meta.url)), PROOF = path.dirname(H);
const QUIET = path.resolve(PROOF, '../../perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt');
globalThis.__R4_SINGLE_PASS_ALL = true;
const lib = await import('./renderer-r4-thief.mjs');
const J = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const SS = J.SS ?? 12, CV = J.canvas, W = CV.W * SS, Hh = CV.H * SS, RX = CV.rx * SS, RY = CV.ry * SS;
const doc = JSON.parse(fs.readFileSync(J.json, 'utf8'));
const L = await lib.loadSkeleton({ doc, file: J.json, imagesDir: J.images });
const sp = L.spine;
const slotNames = L.skeletonData.slots.map(s => s.name);
if (slotNames.length > 32) throw new Error('more than 32 slots');
fs.mkdirSync(J.out, { recursive: true });
const bitsFor = J.bits === true ? null : new Set(J.bits ?? []);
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
  const b128 = new Uint32Array(W * Hh), b64 = new Uint32Array(W * Hh), top = new Int8Array(W * Hh).fill(-1);
  const tu = new Float32Array(W * Hh), tv = new Float32Array(W * Hh), ta = new Uint8Array(W * Hh), topImg = new Array(W * Hh);
  for (const m of meshes(sk)) {
    if (!(m.alpha > 0.01)) continue;
    const t = texData(m.img), p = m.P, uv = m.T, I = m.I, bit = (1 << m.sidx) >>> 0;
    for (let k = 0; k < I.length; k += 3) {
      const ia = I[k], ib = I[k + 1], ic = I[k + 2];
      const ax = RX + p[ia * 2] * J.unit, ay = RY - p[ia * 2 + 1] * J.unit, bx = RX + p[ib * 2] * J.unit, by = RY - p[ib * 2 + 1] * J.unit, cx = RX + p[ic * 2] * J.unit, cy = RY - p[ic * 2 + 1] * J.unit;
      const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(det) < 1e-10) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(Hh - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
        const a = ((by - cy) * (xx + .5 - cx) + (cx - bx) * (yy + .5 - cy)) / det, b = ((cy - ay) * (xx + .5 - cx) + (ax - cx) * (yy + .5 - cy)) / det, c = 1 - a - b;
        if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
        const al = sampleA(t, uv[ia * 2] * a + uv[ib * 2] * b + uv[ic * 2] * c, uv[ia * 2 + 1] * a + uv[ib * 2 + 1] * b + uv[ic * 2 + 1] * c); const pix = yy * W + xx;
        if (al >= 128) b128[pix] |= bit;
        if (al >= 64) b64[pix] |= bit;
        if (al >= 26) { top[pix] = m.sidx; topImg[pix] = m.img; tu[pix] = uv[ia * 2] * a + uv[ib * 2] * b + uv[ic * 2] * c; tv[pix] = uv[ia * 2 + 1] * a + uv[ib * 2 + 1] * b + uv[ic * 2 + 1] * c; ta[pix] = Math.min(255, Math.round(al)); }
      }
    }
  }
  return { b128, b64, top, tu, tv, ta, topImg };
}
function draw(sk) { const c = lib.createCanvas(W, Hh), x = c.getContext('2d'); x.translate(RX, RY); x.scale(J.unit, -J.unit); lib.drawSkeleton(x, L, sk); return c; }
function stats(c) {
  const d = c.getContext('2d').getImageData(0, 0, W, Hh).data; const r = {};
  for (const th of [128, 64, 1]) {
    let y0 = -1, y1 = -1, x0 = W, x1 = -1;
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] >= th) { if (y0 < 0) y0 = y; y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; }
    r['a' + th] = { below: +((y1 + 1 - RY) / SS).toFixed(4), below_rows: y1 + 1 - RY, top: +((RY - y0) / SS).toFixed(4), height: +((y1 - y0 + 1) / SS).toFixed(4),
      height_rows: y1 - y0 + 1, left: +((RX - x0) / SS).toFixed(4), right: +((x1 + 1 - RX) / SS).toFixed(4), edge: y0 <= 0 || x0 <= 0 || x1 >= W - 1 || y1 >= Hh - 1 };
  }
  return r;
}
// hidden-at-rest texels (gateotty render_r2v.mjs construction): every texel the REST pose of the same skin shows (top slot, alpha >= 26),
// dilated 3 texels. flags bit0 = a texel hidden at rest is exposed (alpha >= 128), bit1 = a SOFT (26..229) texel hidden at rest is exposed
// (the raw 'cut edge' flag the L2 straight-run test uses).
// R3b (ruling R9): J.rest[skin] may be a LIST of pose ids (rest + every idle frame of that view); the visibility map is their UNION, so an
// edge counts as a cut only if it is hidden in the rest AND in every idle pose of that view.
const restVis = {};
for (const [skin, pids] of Object.entries(J.rest ?? {})) {
  const vis = new Map();
  for (const pid of [].concat(pids)) {
  const R0 = raster(lib.pose(L, { skin, animation: 'p_' + pid }, 0));
  for (let i = 0; i < W * Hh; i++) { if (R0.top[i] < 0 || R0.ta[i] < 26) continue; const img = R0.topImg[i]; const t = texData(img); let g = vis.get(img); if (!g) { g = new Uint8Array(t.w * t.h); vis.set(img, g); }
    const tx = Math.floor(R0.tu[i] * t.w), ty = Math.floor(R0.tv[i] * t.h); if (tx >= 0 && ty >= 0 && tx < t.w && ty < t.h) g[ty * t.w + tx] = 1; }
  }
  for (const [img, g] of vis) { const t = texData(img); const d = new Uint8Array(g.length);
    for (let yy = 0; yy < t.h; yy++) for (let xx = 0; xx < t.w; xx++) { if (!g[yy * t.w + xx]) continue; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const y2 = yy + dy, x2 = xx + dx; if (y2 >= 0 && x2 >= 0 && y2 < t.h && x2 < t.w) d[y2 * t.w + x2] = 1; } }
    vis.set(img, d); }
  restVis[skin] = vis;
}
// R3b: a second, TRANSMITTANCE-AWARE rest+idle visibility map (plateotty v4b construction, simplified): walking the draw order from the top
// down with the remaining transmittance T per pixel, a texel is SEEN when its alpha x T >= 26/255 (a texel under a soft AA fringe of the
// layer above still shows); same 3-texel dilation. flags bit2 = a SOFT (26..229) texel hidden in BOTH maps (top-slot and this one) is exposed.
function visTrans(sk, vis) {
  const T = new Float32Array(W * Hh).fill(1);
  const ms = meshes(sk);
  for (let q = ms.length - 1; q >= 0; q--) {
    const m = ms[q]; if (!(m.alpha > 0.01)) continue;
    const t = texData(m.img), p = m.P, uv = m.T, I = m.I;
    let g = vis.get(m.img); if (!g) { g = new Uint8Array(t.w * t.h); vis.set(m.img, g); }
    for (let k = 0; k < I.length; k += 3) {
      const ia = I[k], ib = I[k + 1], ic = I[k + 2];
      const ax = RX + p[ia * 2] * J.unit, ay = RY - p[ia * 2 + 1] * J.unit, bx = RX + p[ib * 2] * J.unit, by = RY - p[ib * 2 + 1] * J.unit, cx = RX + p[ic * 2] * J.unit, cy = RY - p[ic * 2 + 1] * J.unit;
      const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(det) < 1e-10) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(Hh - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
        const a = ((by - cy) * (xx + .5 - cx) + (cx - bx) * (yy + .5 - cy)) / det, b = ((cy - ay) * (xx + .5 - cx) + (ax - cx) * (yy + .5 - cy)) / det, c = 1 - a - b;
        if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
        const u = uv[ia * 2] * a + uv[ib * 2] * b + uv[ic * 2] * c, v = uv[ia * 2 + 1] * a + uv[ib * 2 + 1] * b + uv[ic * 2 + 1] * c;
        const al = sampleA(t, u, v) / 255, pix = yy * W + xx;
        if (al * T[pix] >= 26 / 255) { const tx = Math.floor(u * t.w), ty = Math.floor(v * t.h); if (tx >= 0 && ty >= 0 && tx < t.w && ty < t.h) g[ty * t.w + tx] = 1; }
        T[pix] *= (1 - al);
      }
    }
  }
}
const restVisT = {};
for (const [skin, pids] of Object.entries(J.rest ?? {})) {
  const vis = new Map();
  for (const pid of [].concat(pids)) visTrans(lib.pose(L, { skin, animation: 'p_' + pid }, 0), vis);
  for (const [img, g] of vis) { const t = texData(img); const d = new Uint8Array(g.length);
    for (let yy = 0; yy < t.h; yy++) for (let xx = 0; xx < t.w; xx++) { if (!g[yy * t.w + xx]) continue; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const y2 = yy + dy, x2 = xx + dx; if (y2 >= 0 && x2 >= 0 && y2 < t.h && x2 < t.w) d[y2 * t.w + x2] = 1; } }
    vis.set(img, d); }
  restVisT[skin] = vis;
}
const rec = {}; const t0 = Date.now(); let n = 0;
for (const p of J.poses) {
  if (fs.existsSync(QUIET)) { console.log('QUIET-BOX file appeared: stopping after', n); fs.writeFileSync(path.join(J.out, 'stats.json'), JSON.stringify({ paused: true, rec })); process.exit(3); }
  const key = p.key ?? p.pid;
  const sk = lib.pose(L, { skin: p.skin, animation: p.anim ?? ('p_' + p.pid) }, 0);
  if (p.hideRe) { const re = new RegExp(p.hideRe); for (const s of sk.slots) if (re.test(s.data.name)) s.color.a = 0; }   // diagnostic renders only
  const c = draw(sk); const st = stats(c);
  fs.writeFileSync(path.join(J.out, key + '.png'), c.toBuffer('image/png'));
  const r = { pid: p.pid, skin: p.skin, anim: p.anim ?? ('p_' + p.pid), stats: st };
  if (J.bones !== false) { const bones = {}; for (const b of sk.bones) bones[b.data.name] = [b.worldX, b.worldY, b.a, b.b, b.c, b.d]; r.bones = bones; }
  const clips = {};
  for (const s of sk.slots) { const a = s.getAttachment(); if (a instanceof sp.ClippingAttachment) { const arr = new Float32Array(a.worldVerticesLength); a.computeWorldVertices(s, 0, a.worldVerticesLength, arr, 0, 2); clips[s.data.name] = { name: a.name, v: Array.from(arr) }; } }
  r.clips = clips;
  const atts = {}; for (const s of sk.slots) { const a = s.getAttachment(); if (a) atts[s.data.name] = a.name; } r.atts = atts;
  if (!p.hideRe && (bitsFor === null || bitsFor.has(key))) {
    const R = raster(sk);
    const flags = new Uint8Array(W * Hh); const vis = restVis[p.skin], visT = restVisT[p.skin];
    if (vis) for (let i = 0; i < W * Hh; i++) {
      if (R.top[i] < 0) continue; const img = R.topImg[i], t = texData(img), g = vis.get(img), gT = visT ? visT.get(img) : null;
      const tx = Math.floor(R.tu[i] * t.w), ty = Math.floor(R.tv[i] * t.h);
      const inb = tx >= 0 && ty >= 0 && tx < t.w && ty < t.h;
      const seen = g && inb ? g[ty * t.w + tx] : 0;
      const seenT = gT && inb ? gT[ty * t.w + tx] : 0;
      if (!seen && R.ta[i] >= 128) flags[i] |= 1;
      if (!seen && R.ta[i] >= 26 && R.ta[i] <= 229) flags[i] |= 2;
      if (!seen && !seenT && R.ta[i] >= 26 && R.ta[i] <= 229) flags[i] |= 4;
    }
    fs.writeFileSync(path.join(J.out, key + '.bits.gz'), zlib.gzipSync(Buffer.concat([Buffer.from(R.b128.buffer), Buffer.from(R.b64.buffer), Buffer.from(R.top.buffer), Buffer.from(flags.buffer)]), { level: 1 }));
    r.bits = true;
  }
  rec[key] = r; n++;
  if (J.mode === 'assert' && J.rig === 'thief' && !p.hideRe && st.a64.below > 0.40 + 1e-9) {
    fs.writeFileSync(path.join(J.out, 'stats.json'), JSON.stringify({ failed: key, rec, slots: slotNames }));
    console.log(`GROUND ASSERT FAILED: pose ${key} (${p.skin}) lowest alpha>=64 row ${st.a64.below} game px below the ground line (bound 0.40)`);
    process.exit(4);
  }
}
const report = { name: J.name, rig: J.rig, n, seconds: (Date.now() - t0) / 1000, SS, unit_px_per_rig: J.unit, game_px_per_rig: J.unit / SS,
  canvas: CV, W, H: Hh, RX, RY, slots: slotNames, json: J.json, atlasWarnings: L.atlasWarnings };
fs.writeFileSync(path.join(J.out, 'stats.json'), JSON.stringify({ report, rec }));
console.log(J.name, J.rig, n, 'poses in', report.seconds.toFixed(1), 's; unit', J.unit.toFixed(5), 'px/rig; warnings', L.atlasWarnings.length);

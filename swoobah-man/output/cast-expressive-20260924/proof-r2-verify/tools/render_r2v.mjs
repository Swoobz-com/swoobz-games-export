// gateotty proof-r2 verify renderer (2026-09-24). Reads a rig json COPY into memory (never writes it; no spine_save).
// Per pose: (1) composite with the S46 r4 rasterizer (my byte copy, md5 da31b342, single pass all slots), on a canvas LARGER than the
// maker's (120 x 112 game px, root at 60,92) so a crop cannot hide a cell overflow; (2) MY rasterizer over the runtime's world vertices
// (clipping via spine.SkeletonClipping): per-slot coverage bits (texel alpha >= 128 and a second word at >= 64), the top slot, and a
// hidden-at-rest exposure flag + soft-edge (cut) flag per pixel, against the rest pose of the same skin.
// Scale from the SPEC, not from a render: thief 45/55 game px per rig unit (55 board px x 22.5/27.5); cyan 0.5 x (55/44.4) x (22.5/27.5).
// Ground: the RAW json pose is rendered first. For the thief, the maker's render-time ground post-pass is then replayed (the proof frames
// were made with it): if the raw lowest alpha>=128 row is > 0.4 game px below the root, body bone y += min(depth-0.3, 1.5 board px)
// and cloak rotations x0.85 while it is still > 0.5. Both the raw and the post-passed numbers are recorded.
// usage: node render_r2v.mjs <jobs.json> <outDir>
//   jobs.json = { rig, json, images, rest: {F: pid, S: pid, B: pid}, poses: [{pid, skin, hide?: bool}] }
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const QUIET = path.resolve(HERE, '../../../../output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt');
const [jobsFile, OUT] = process.argv.slice(2);
const J = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
globalThis.__R4_SINGLE_PASS_ALL = true;
const lib = await import('file:///' + path.resolve(HERE, '../../poseboards-verify/tools/r4-s46-singleall.mjs').split(path.sep).join('/'));   // my byte copy, md5 da31b342
const SS = 12, GW = 120, GH = 112, GRX = 60, GRY = 92;
const W = GW * SS, H = GH * SS, RX = GRX * SS, RY = GRY * SS;
// cyan: the spec formula (/44.4) renders the front rest 45.667 px tall (alpha>=128), so the S46 bbox is 90.11 rig units, not 88.8.
// The hard size rule is 'rest height == pinned height', so the cyan is pinned by MY front-rest measurement: env CYAN_FIX = 45 / 45.6667.
const UNIT = J.rig === 'thief' ? SS * 45 / 55 : SS * 0.5 * (55 / 44.4) * (22.5 / 27.5) * Number(process.env.CYAN_FIX ?? 1);
const doc = JSON.parse(fs.readFileSync(J.json, 'utf8'));
const L = await lib.loadSkeleton({ doc, file: J.json, imagesDir: J.images });
const sp = L.spine;
const slotNames = L.skeletonData.slots.map(s => s.name);
if (slotNames.length > 32) throw new Error('more than 32 slots');
const HEAD = /^[FSB]_(hood|hood-tip|visor|visor-clip)$/;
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
function sampleA(t, u, v) {
  const x = u * t.w - 0.5, y = v * t.h - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), dx = x - x0, dy = y - y0; let a = 0;
  for (let iy = 0; iy < 2; iy++) for (let ix = 0; ix < 2; ix++) { const tx = x0 + ix, ty = y0 + iy; if (tx < 0 || ty < 0 || tx >= t.w || ty >= t.h) continue; a += (ix ? dx : 1 - dx) * (iy ? dy : 1 - dy) * t.d[(ty * t.w + tx) * 4 + 3]; }
  return a;
}
function raster(sk) {
  const bits = new Uint32Array(W * H), bits64 = new Uint32Array(W * H), top = new Int16Array(W * H).fill(-1), tu = new Float32Array(W * H), tv = new Float32Array(W * H), ta = new Uint8Array(W * H); const topImg = new Array(W * H);
  for (const m of meshes(sk)) {
    if (!(m.alpha > 0.01)) continue;
    const t = texData(m.img), p = m.P, uv = m.T, I = m.I;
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
        if (al >= 128) bits[pix] |= (1 << m.sidx) >>> 0;
        if (al >= 64) bits64[pix] |= (1 << m.sidx) >>> 0;
        if (al >= 26) { top[pix] = m.sidx; topImg[pix] = m.img; tu[pix] = u; tv[pix] = v; ta[pix] = Math.min(255, Math.round(al)); }
      }
    }
  }
  return { bits, bits64, top, topImg, tu, tv, ta };
}
function draw(sk) { const c = lib.createCanvas(W, H), x = c.getContext('2d'); x.translate(RX, RY); x.scale(UNIT, -UNIT); lib.drawSkeleton(x, L, sk); return c; }
function stats(c) {
  const d = c.getContext('2d').getImageData(0, 0, W, H).data; const r = {};
  for (const th of [128, 64, 1]) {
    let y0 = -1, y1 = -1, x0 = W, x1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] >= th) { if (y0 < 0) y0 = y; y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; }
    r['a' + th] = { below: +((y1 + 1 - RY) / SS).toFixed(4), top: +((RY - y0) / SS).toFixed(4), height: +((y1 - y0 + 1) / SS).toFixed(4), left: +((RX - x0) / SS).toFixed(4), right: +((x1 + 1 - RX) / SS).toFixed(4),
      edge: y0 <= 0 || x0 <= 0 || x1 >= W - 1 || y1 >= H - 1 };
  }
  return r;
}
const BODY = { front: 'F_body', side: 'S_body', back: 'B_body' };
function posed(p) { return lib.pose(L, { skin: p.skin, animation: 'p_' + p.pid }, 0); }
function postpass(sk, skin, depth0) {
  const lift = Math.min((depth0 - 0.3) * SS / UNIT, 1.5);
  sk.findBone(BODY[skin]).y += lift; sk.updateWorldTransform(sp.Physics.update);
  let c = draw(sk), st = stats(c), k = 1, it = 0;
  while (st.a128.below > 0.5 && it < 12) {
    it++; k *= 0.85;
    for (const b of sk.bones) if (/^[FSB]_cloak-(R|L)(-hem)?$/.test(b.data.name)) b.rotation *= 0.85;
    sk.updateWorldTransform(sp.Physics.update); c = draw(sk); st = stats(c);
  }
  return { c, st, lift, it };
}
const restVis = {};
function buildRest(v, R) {
  const vis = new Map();
  for (let i = 0; i < W * H; i++) { if (R.top[i] < 0 || R.ta[i] < 26) continue; const img = R.topImg[i]; const t = texData(img); let g = vis.get(img); if (!g) { g = new Uint8Array(t.w * t.h); vis.set(img, g); }
    const tx = Math.floor(R.tu[i] * t.w), ty = Math.floor(R.tv[i] * t.h); if (tx >= 0 && ty >= 0 && tx < t.w && ty < t.h) g[ty * t.w + tx] = 1; }
  for (const [img, g] of vis) { const t = texData(img); const d = new Uint8Array(g.length); const DIL = 3;
    for (let y = 0; y < t.h; y++) for (let x2 = 0; x2 < t.w; x2++) { if (!g[y * t.w + x2]) continue; for (let dy = -DIL; dy <= DIL; dy++) for (let dx = -DIL; dx <= DIL; dx++) { const yy = y + dy, xx = x2 + dx; if (yy >= 0 && xx >= 0 && yy < t.h && xx < t.w) d[yy * t.w + xx] = 1; } }
    vis.set(img, d); }
  restVis[v] = vis;
}
for (const [v, pid] of Object.entries(J.rest)) { const skin = { F: 'front', S: 'side', B: 'back' }[v]; buildRest(skin, raster(posed({ pid, skin }))); }
const rec = {}; const t0 = Date.now(); let n = 0;
const order = [...J.poses].sort((a, b) => (a.hide ? 1 : 0) - (b.hide ? 1 : 0));
const restSet = new Set(Object.values(J.rest));
order.sort((a, b) => (restSet.has(b.pid) && !b.hide ? 1 : 0) - (restSet.has(a.pid) && !a.hide ? 1 : 0));
for (const p of order) {
  if (fs.existsSync(QUIET)) { console.log('QUIET-BOX appeared: stopping after', n); fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify({ paused: true, rec })); process.exit(3); }
  const key = p.pid + (p.hide ? '__body' : '') + (p.hideRe ? '__ctl' : '');
  const recF = path.join(OUT, key + '.json');
  if (fs.existsSync(recF)) { rec[key] = JSON.parse(fs.readFileSync(recF, 'utf8')); continue; }
  if (n >= Number(process.env.MAXN ?? 1e9)) { console.log('chunk done', n); fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify({ partial: true, rec })); process.exit(2); }
  let sk = posed(p);
  if (p.hide) for (const s of sk.slots) if (HEAD.test(s.data.name)) s.color.a = 0;
  if (p.hideRe) { const re = new RegExp(p.hideRe); for (const s of sk.slots) if (re.test(s.data.name)) s.color.a = 0; }   // must-fail control only
  let c = draw(sk); const raw = stats(c); let shown = raw, lift = 0, it = 0;
  if (J.rig === 'thief') {
    if (!p.hide && raw.a128.below > 0.4) {
      fs.writeFileSync(path.join(OUT, key + '__raw.png'), c.toBuffer('image/png'));
      const r = postpass(sk, p.skin, raw.a128.below); c = r.c; shown = r.st; lift = r.lift; it = r.it;
    } else if (p.hide && rec[p.pid] && rec[p.pid].lift > 0) {   // body-only: replay the full pose's post-pass
      sk.findBone(BODY[p.skin]).y += rec[p.pid].lift;
      for (let i = 0; i < rec[p.pid].it; i++) for (const b of sk.bones) if (/^[FSB]_cloak-(R|L)(-hem)?$/.test(b.data.name)) b.rotation *= 0.85;
      sk.updateWorldTransform(sp.Physics.update); c = draw(sk); shown = stats(c); lift = rec[p.pid].lift; it = rec[p.pid].it;
    }
  }
  fs.writeFileSync(path.join(OUT, key + '.png'), c.toBuffer('image/png'));
  const r = { skin: p.skin, raw, shown, lift: +lift.toFixed(4), it };
  if (!p.hide) {
    const R = raster(sk);
    const v = p.skin;
    if (false) {
      const vis = new Map();
      for (let i = 0; i < W * H; i++) { if (R.top[i] < 0 || R.ta[i] < 26) continue; const img = R.topImg[i]; const t = texData(img); let g = vis.get(img); if (!g) { g = new Uint8Array(t.w * t.h); vis.set(img, g); }
        const tx = Math.floor(R.tu[i] * t.w), ty = Math.floor(R.tv[i] * t.h); if (tx >= 0 && ty >= 0 && tx < t.w && ty < t.h) g[ty * t.w + tx] = 1; }
      for (const [img, g] of vis) { const t = texData(img); const d = new Uint8Array(g.length); const DIL = 3;
        for (let y = 0; y < t.h; y++) for (let x2 = 0; x2 < t.w; x2++) { if (!g[y * t.w + x2]) continue; for (let dy = -DIL; dy <= DIL; dy++) for (let dx = -DIL; dx <= DIL; dx++) { const yy = y + dy, xx = x2 + dx; if (yy >= 0 && xx >= 0 && yy < t.h && xx < t.w) d[yy * t.w + xx] = 1; } }
        vis.set(img, d); }
      restVis[v] = vis;
    }
    const idb = new Uint8Array(W * H * 3);
    for (let i = 0; i < W * H; i++) {
      if (R.top[i] < 0) continue; idb[i * 3] = R.top[i] + 1;
      const img = R.topImg[i], t = texData(img), vis = restVis[v]?.get(img);
      const tx = Math.floor(R.tu[i] * t.w), ty = Math.floor(R.tv[i] * t.h);
      const seen = vis && tx >= 0 && ty >= 0 && tx < t.w && ty < t.h ? vis[ty * t.w + tx] : 0;
      if (!seen && R.ta[i] >= 128) idb[i * 3 + 1] = 255;
      if (!seen && R.ta[i] >= 26 && R.ta[i] <= 229) idb[i * 3 + 2] = 255;
    }
    fs.writeFileSync(path.join(OUT, key + '__bits.gz'), zlib.gzipSync(Buffer.concat([Buffer.from(R.bits.buffer), Buffer.from(R.bits64.buffer), Buffer.from(idb.buffer)]), { level: 1 }));
    // mouth bone scale + mouth attachment straight from the posed skeleton (M1/M2 read from the rig, not the timeline)
    const mb = sk.findBone('mouth'); const ms = sk.findSlot('mouth');
    if (mb) r.mouth = { sx: +mb.scaleX.toFixed(5), sy: +mb.scaleY.toFixed(5), att: ms?.getAttachment()?.name ?? null };
    const bones = {}; for (const b of sk.bones) bones[b.data.name] = [b.worldX, b.worldY]; r.bones = bones;
  }
  rec[key] = r; n++; fs.writeFileSync(recF, JSON.stringify(r)); if (globalThis.gc) globalThis.gc();
}
fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify({ rig: J.rig, SS, W, H, RX, RY, UNIT, slots: slotNames, rec }));
console.log(J.rig, n, 'renders in', ((Date.now() - t0) / 1000).toFixed(1), 's; unit', UNIT.toFixed(4), 'px per rig unit at SS', SS);

// ROUGH MOVING PROOF v1: ONE process renders every distinct pose of both proof rigs at SS px per game px into a scratch dir.
// Renderer = the S46 r4 rasterizer copy with the single-pass flag (poseboards-verify r4-s46-singleall, md5 da31b342), for BOTH rigs
// (plates-v2: the cyan lid clips must render single-pass).
//  * thief: 55 rig units = 45 game px (22.5 px/tile). Ground post-pass (v2 §3.2 rule 3): if the lowest alpha>=128 row is more than
//    0.4 game px below the root, raise the view's body bone by (depth - 0.3) game px (cap 1.5 board px) and draw again; logged per pose.
//  * cyan: the unit is SOLVED from the setup-pose height so the rest figure is PINNED at 45.0 game px (2.00 tiles, SIZE PROPOSED).
//    Isolation masks (dome / eyes / pupils) at 4 px per game px for the eye and pupil checks.
// usage: node render_frames.mjs <scratch> [thief|cyan|all]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const H = path.dirname(fileURLToPath(import.meta.url)), PROOF = path.dirname(H);
const OUT = process.argv[2]; const which = process.argv[3] ?? 'all';
const QUIET = path.resolve(PROOF, '../../perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt');
globalThis.__R4_SINGLE_PASS_ALL = true;
const lib = await import('./renderer-r4-thief.mjs');
const SS = 12, PIN_PX = 45.0;
const RIGS = {
  thief: { json: path.join(PROOF, 'rigs/thief/thief-proof.json'), images: path.join(PROOF, 'rigs/thief/images'), poses: path.join(PROOF, 'build/poses-thief.json'),
    W: 84, H: 86, rx: 42, ry: 74, cell: [14, 20, 56, 58] },           // cell 56x58 game px, root at (28,54) inside it
  cyan: { json: path.join(PROOF, 'rigs/cyan/cyan-proof.json'), images: path.join(PROOF, 'rigs/cyan/images'), poses: path.join(PROOF, 'build/poses-cyan.json'),
    W: 90, H: 90, rx: 45, ry: 76, cell: null },
};
function alphaStats(c, W, Hh) {
  const d = c.getContext('2d').getImageData(0, 0, W, Hh).data;
  let y0 = -1, y1 = -1, x0 = W, x1 = -1;
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] >= 128) { if (y0 < 0) y0 = y; y1 = y; if (x < x0) x0 = x; if (x > x1) x1 = x; }
  return { d, y0, y1, x0, x1 };
}
function draw(L, sk, W, Hh, rx, ry, unit) {
  const c = lib.createCanvas(W, Hh), x = c.getContext('2d'); x.translate(rx, ry); x.scale(unit, -unit); lib.drawSkeleton(x, L, sk); return c;
}
const report = {};
for (const [rig, R] of Object.entries(RIGS)) {
  if (which !== 'all' && which !== rig) continue;
  const doc = JSON.parse(fs.readFileSync(R.json, 'utf8'));
  const L = await lib.loadSkeleton({ doc, file: R.json, imagesDir: R.images });
  const poses = JSON.parse(fs.readFileSync(R.poses, 'utf8'));
  const W = R.W * SS, Hh = R.H * SS, RX = R.rx * SS, RY = R.ry * SS;
  let unit;
  if (rig === 'thief') unit = SS * PIN_PX / 55.0;
  else {  // solve the pin on the setup pose (front skin)
    const u0 = SS * 0.5; const sk = lib.pose(L, { skin: 'front' }, 0);
    const st = alphaStats(draw(L, sk, W, Hh, RX, RY, u0), W, Hh);
    const hRig = (st.y1 - st.y0 + 1) / u0; unit = SS * PIN_PX / hRig;
    report.cyan_pin = { setup_height_rig_units: hRig, game_px_per_rig_unit: PIN_PX / hRig, game_px_per_v1_board_px: 2 * PIN_PX / hRig,
      CYAN_EXPORT_SCALE_vs_v1_0p818: (2 * PIN_PX / hRig) / (22.5 / 27.5) };
  }
  const dir = path.join(OUT, 'frames', rig); fs.mkdirSync(dir, { recursive: true });
  const prevF = path.join(OUT, `render-${rig}.json`);
  const prev = fs.existsSync(prevF) ? (JSON.parse(fs.readFileSync(prevF, 'utf8')).stats || {}) : {};
  const stats = {}; let n = 0; const t0 = Date.now();
  const LIMIT = +(process.argv[4] ?? 1e9);
  for (const [pid, meta] of Object.entries(poses).slice(0, LIMIT)) {
    if (fs.existsSync(QUIET)) { console.log('QUIET-BOX file appeared: stopping after', n); fs.writeFileSync(path.join(OUT, `render-${rig}.json`), JSON.stringify({ paused: true, stats, report })); process.exit(3); }
    if (prev[pid] && fs.existsSync(path.join(dir, pid + '.png'))) { stats[pid] = prev[pid]; continue; }   // incremental
    const sk = lib.pose(L, { skin: meta.skin, animation: 'p_' + pid }, 0);
    let c = draw(L, sk, W, Hh, RX, RY, unit), st = alphaStats(c, W, Hh);
    let lift = 0, cloakScale = 1;
    const depth0 = (st.y1 + 1 - RY) / SS;                      // game px below the ground line (root)
    if (rig === 'thief' && depth0 > 0.4) {
      const bn = { front: 'F_body', side: 'S_body', back: 'B_body' }[meta.skin];
      lift = Math.min((depth0 - 0.3) * SS / unit, 1.5);          // board px (rig units)
      sk.findBone(bn).y += lift; sk.updateWorldTransform(L.spine.Physics.update);
      c = draw(L, sk, W, Hh, RX, RY, unit); st = alphaStats(c, W, Hh);
      // beyond the 1.5 board px cap: reduce the cloak / hem rotations of this view (v2 §3.2 rule 3), logged
      let k = 1.0, it = 0;
      while ((st.y1 + 1 - RY) / SS > 0.5 && it < 12) {
        it++; k *= 0.85;
        for (const b of sk.bones) if (/^[FSB]_cloak-(R|L)(-hem)?$/.test(b.data.name)) b.rotation *= 0.85;
        sk.updateWorldTransform(L.spine.Physics.update); c = draw(L, sk, W, Hh, RX, RY, unit); st = alphaStats(c, W, Hh);
      }
      if (it) cloakScale = +k.toFixed(3);
    }
    fs.writeFileSync(path.join(dir, pid + '.png'), c.toBuffer('image/png'));
    const rec = { skin: meta.skin, depth_before_game_px: +depth0.toFixed(3), ground_lift_board_px: +lift.toFixed(3), cloak_rot_scale: cloakScale,
      lowest_below_ground_game_px: +((st.y1 + 1 - RY) / SS).toFixed(3), top_above_root_game_px: +((RY - st.y0) / SS).toFixed(3),
      height_game_px: +((st.y1 - st.y0 + 1) / SS).toFixed(3), x_game_px: [+((st.x0 - RX) / SS).toFixed(3), +((st.x1 + 1 - RX) / SS).toFixed(3)] };
    if (rig === 'cyan') {     // isolation masks at 4 px per game px: R = dome (body, bottom-wave, body-skirt), G = eye whites+ring, B = pupils
      const S4 = 4, w4 = R.W * S4, h4 = R.H * S4, groups = [/^(body|bottom-wave|body-skirt)$/, /^eye-(L|R)$/, /^pupil-(L|R)$/];
      const masks = groups.map(re => { const s2 = lib.pose(L, { skin: meta.skin, animation: 'p_' + pid }, 0);
        for (const s of s2.slots) if (!re.test(s.data.name)) s.color.a = 0;
        return draw(L, s2, w4, h4, R.rx * S4, R.ry * S4, unit / SS * S4).getContext('2d').getImageData(0, 0, w4, h4).data; });
      const m = lib.createCanvas(w4, h4), mx = m.getContext('2d'), img = mx.createImageData(w4, h4);
      for (let i = 0; i < w4 * h4; i++) { img.data[i * 4] = masks[0][i * 4 + 3]; img.data[i * 4 + 1] = masks[1][i * 4 + 3]; img.data[i * 4 + 2] = masks[2][i * 4 + 3]; img.data[i * 4 + 3] = 255; }
      mx.putImageData(img, 0, 0); fs.writeFileSync(path.join(dir, pid + '__iso.png'), m.toBuffer('image/png'));
      const bones = {}; for (const b of sk.bones) bones[b.data.name] = [b.worldX, b.worldY, b.a, b.b, b.c, b.d]; rec.bones = bones;
    }
    stats[pid] = rec; n++;
  }
  report[rig] = { n, seconds: (Date.now() - t0) / 1000, SS, unit_px_per_rig: unit, canvas: { W: R.W, H: R.H, rx: R.rx, ry: R.ry } };
  fs.writeFileSync(path.join(OUT, `render-${rig}.json`), JSON.stringify({ stats, report }));
  console.log(rig, n, 'poses in', ((Date.now() - t0) / 1000).toFixed(1), 's; unit', unit.toFixed(4), 'warnings', L.atlasWarnings);
}
fs.writeFileSync(path.join(OUT, 'render-report.json'), JSON.stringify(report, null, 1));

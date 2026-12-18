// PROOF ROUND 3 · R2 LANES ONLY: a byte copy of proof-r2/tools/render_frames.mjs pointed at proof-r2's OWN files (read-only) so the R2 lanes
// of the R2 | R3 comparison are R2's frames exactly, post-pass included (spec v4 §3: 'the R2 lanes are re-rendered from proof-r2's own
// files and post-pass, read-only'). It writes only into <scratch>. The R3 lanes never use this file (render_frames.mjs has no post-pass).
// Original header: PROOF ROUND 2: ONE process renders every distinct pose (r2 rigs + the v1 poses the side-by-side panels need) at SS px per game px.
// = proof-v1 render_frames.mjs (same renderer md5 da31b342, same single pass, same ground post-pass, same cyan pin) plus:
//   * rig 'thief_v1' / 'cyan_v1': proof-v1's own Spine files + pose lists (READ-ONLY), only the pids the R2 timelines show;
//   * rig 'thief_body': head slots hidden (hood, hood-tip, visor, visor clip) for the LA-off identity pixel check;
//   * thief bone world transforms dumped per pose (stub tip / hood-tip / lean diagnostics).
// usage: node render_frames.mjs <scratch> [rig ...]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const H = path.dirname(fileURLToPath(import.meta.url)), PROOF = path.resolve(H, '../../proof-r2'), V1 = path.resolve(PROOF, '../proof-v1');   // R3: READ-ONLY proof-r2 files
const OUT = process.argv[2]; const only = process.argv.slice(3);
const QUIET = path.resolve(PROOF, '../../perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt');
globalThis.__R4_SINGLE_PASS_ALL = true;
const lib = await import('./renderer-r4-thief.mjs');
const SS = 12, PIN_PX = 45.0;
const TL = JSON.parse(fs.readFileSync(path.join(PROOF, 'build/timeline.json'), 'utf8'));
const FACE = JSON.parse(fs.readFileSync(path.join(PROOF, 'build/face-card-poses.json'), 'utf8'));
const REST = JSON.parse(fs.readFileSync(path.join(PROOF, 'build/rest-pids.json'), 'utf8'));
const IDENT = JSON.parse(fs.readFileSync(path.join(PROOF, 'build/la-identity.json'), 'utf8'));
function usedPids(rig) {
  const s = new Set();
  for (const t of Object.values(TL)) for (const fr of Object.values(t.panels)) for (const r of fr) if (r.rig === rig && r.pid) s.add(r.pid);
  return s;
}
const bodyPids = new Set(); for (const v of Object.values(IDENT)) for (const [, a, b] of v.pairs) { bodyPids.add(a); bodyPids.add(b); }
const HEAD = /^[FSB]_(hood|hood-tip|visor|visor-clip)$/;
const T = { W: 84, H: 86, rx: 42, ry: 74 }, C = { W: 90, H: 90, rx: 45, ry: 76 };
const RIGS = {
  thief: { json: path.join(PROOF, 'rigs/thief/thief-proof.json'), images: path.join(PROOF, 'rigs/thief/images'), poses: path.join(PROOF, 'build/poses-thief.json'), ...T, bones: true },
  cyan: { json: path.join(PROOF, 'rigs/cyan/cyan-proof.json'), images: path.join(PROOF, 'rigs/cyan/images'), poses: path.join(PROOF, 'build/poses-cyan.json'), ...C, iso: true },
  thief_v1: { json: path.join(V1, 'rigs/thief/thief-proof.json'), images: path.join(V1, 'rigs/thief/images'), poses: path.join(V1, 'build/poses-thief.json'), ...T, filter: usedPids('thief_v1') },
  cyan_v1: { json: path.join(V1, 'rigs/cyan/cyan-proof.json'), images: path.join(V1, 'rigs/cyan/images'), poses: path.join(V1, 'build/poses-cyan.json'), ...C, filter: usedPids('cyan_v1') },
  thief_body: { json: path.join(PROOF, 'rigs/thief/thief-proof.json'), images: path.join(PROOF, 'rigs/thief/images'), poses: path.join(PROOF, 'build/poses-thief.json'), ...T, filter: bodyPids, hide: HEAD },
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
  if (only.length && !only.includes(rig)) continue;
  const doc = JSON.parse(fs.readFileSync(R.json, 'utf8'));
  const L = await lib.loadSkeleton({ doc, file: R.json, imagesDir: R.images });
  const poses = JSON.parse(fs.readFileSync(R.poses, 'utf8'));
  const W = R.W * SS, Hh = R.H * SS, RX = R.rx * SS, RY = R.ry * SS;
  let unit;
  if (rig.startsWith('thief')) unit = SS * PIN_PX / 55.0;
  else {
    const u0 = SS * 0.5; const sk = lib.pose(L, { skin: 'front' }, 0);
    const st = alphaStats(draw(L, sk, W, Hh, RX, RY, u0), W, Hh);
    const hRig = (st.y1 - st.y0 + 1) / u0; unit = SS * PIN_PX / hRig;
    report[rig + '_pin'] = { setup_height_rig_units: hRig, game_px_per_rig_unit: PIN_PX / hRig };
  }
  const dir = path.join(OUT, 'frames', rig); fs.mkdirSync(dir, { recursive: true });
  const prevF = path.join(OUT, `render-${rig}.json`);
  const prev = fs.existsSync(prevF) ? (JSON.parse(fs.readFileSync(prevF, 'utf8')).stats || {}) : {};
  const stats = {}; let n = 0; const t0 = Date.now();
  for (const [pid, meta] of Object.entries(poses)) {
    if (R.filter && !R.filter.has(pid)) continue;
    if (fs.existsSync(QUIET)) { console.log('QUIET-BOX file appeared: stopping after', n); fs.writeFileSync(prevF, JSON.stringify({ paused: true, stats, report })); process.exit(3); }
    if (prev[pid] && fs.existsSync(path.join(dir, pid + '.png'))) { stats[pid] = prev[pid]; continue; }
    const sk = lib.pose(L, { skin: meta.skin, animation: 'p_' + pid }, 0);
    const hideSlots = () => { if (R.hide) for (const s of sk.slots) if (R.hide.test(s.data.name)) s.color.a = 0; };
    hideSlots();
    let c = draw(L, sk, W, Hh, RX, RY, unit), st = alphaStats(c, W, Hh);
    let lift = 0, cloakScale = 1;
    const depth0 = (st.y1 + 1 - RY) / SS;
    if (rig.startsWith('thief') && depth0 > 0.4 && !R.hide) {
      const bn = { front: 'F_body', side: 'S_body', back: 'B_body' }[meta.skin];
      lift = Math.min((depth0 - 0.3) * SS / unit, 1.5);
      sk.findBone(bn).y += lift; sk.updateWorldTransform(L.spine.Physics.update);
      c = draw(L, sk, W, Hh, RX, RY, unit); st = alphaStats(c, W, Hh);
      let k = 1.0, it = 0;
      while ((st.y1 + 1 - RY) / SS > 0.5 && it < 12) {
        it++; k *= 0.85;
        for (const b of sk.bones) if (/^[FSB]_cloak-(R|L)(-hem)?$/.test(b.data.name)) b.rotation *= 0.85;
        sk.updateWorldTransform(L.spine.Physics.update); c = draw(L, sk, W, Hh, RX, RY, unit); st = alphaStats(c, W, Hh);
      }
      if (it) cloakScale = +k.toFixed(3);
    }
    if (R.hide) {   // the body-only render must use the SAME post-pass as the full pose: replay it from the full pose's record
      const full = JSON.parse(fs.readFileSync(path.join(OUT, 'render-thief.json'), 'utf8')).stats[pid];
      if (full.ground_lift_board_px > 0) {
        const bn = { front: 'F_body', side: 'S_body', back: 'B_body' }[meta.skin];
        sk.findBone(bn).y += full.ground_lift_board_px;
        const m = Math.round(Math.log(full.cloak_rot_scale) / Math.log(0.85));
        for (const b of sk.bones) if (/^[FSB]_cloak-(R|L)(-hem)?$/.test(b.data.name)) b.rotation *= Math.pow(0.85, m);
        sk.updateWorldTransform(L.spine.Physics.update); hideSlots();
        c = draw(L, sk, W, Hh, RX, RY, unit); st = alphaStats(c, W, Hh);
      }
    }
    fs.writeFileSync(path.join(dir, pid + '.png'), c.toBuffer('image/png'));
    const rec = { skin: meta.skin, depth_before_game_px: +depth0.toFixed(3), ground_lift_board_px: +lift.toFixed(3), cloak_rot_scale: cloakScale,
      lowest_below_ground_game_px: +((st.y1 + 1 - RY) / SS).toFixed(3), top_above_root_game_px: +((RY - st.y0) / SS).toFixed(3),
      height_game_px: +((st.y1 - st.y0 + 1) / SS).toFixed(3), x_game_px: [+((st.x0 - RX) / SS).toFixed(3), +((st.x1 + 1 - RX) / SS).toFixed(3)] };
    if (R.iso && meta.skin !== 'back') {
      const S4 = 4, w4 = R.W * S4, h4 = R.H * S4, groups = [/^(body|bottom-wave|body-skirt)$/, /^eye-(L|R)$/, /^pupil-(L|R)$/];
      const masks = groups.map(re => { const s2 = lib.pose(L, { skin: meta.skin, animation: 'p_' + pid }, 0);
        for (const s of s2.slots) if (!re.test(s.data.name)) s.color.a = 0;
        return draw(L, s2, w4, h4, R.rx * S4, R.ry * S4, unit / SS * S4).getContext('2d').getImageData(0, 0, w4, h4).data; });
      const m = lib.createCanvas(w4, h4), mx = m.getContext('2d'), img = mx.createImageData(w4, h4);
      for (let i = 0; i < w4 * h4; i++) { img.data[i * 4] = masks[0][i * 4 + 3]; img.data[i * 4 + 1] = masks[1][i * 4 + 3]; img.data[i * 4 + 2] = masks[2][i * 4 + 3]; img.data[i * 4 + 3] = 255; }
      mx.putImageData(img, 0, 0); fs.writeFileSync(path.join(dir, pid + '__iso.png'), m.toBuffer('image/png'));
    }
    if (R.bones || R.iso) { const bones = {}; for (const b of sk.bones) bones[b.data.name] = [b.worldX, b.worldY, b.a, b.b, b.c, b.d]; rec.bones = bones; }
    stats[pid] = rec; n++;
  }
  report[rig] = { n, seconds: (Date.now() - t0) / 1000, SS, unit_px_per_rig: unit, canvas: { W: R.W, H: R.H, rx: R.rx, ry: R.ry } };
  fs.writeFileSync(prevF, JSON.stringify({ stats, report }));
  console.log(rig, n, 'poses in', ((Date.now() - t0) / 1000).toFixed(1), 's; unit', unit.toFixed(4), 'warnings', L.atlasWarnings);
}
fs.writeFileSync(path.join(OUT, 'render-report.json'), JSON.stringify(report, null, 1));

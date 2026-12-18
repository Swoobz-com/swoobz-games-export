/**
 * gateotty v2 runtime gates: V30 / V31 / V32 + beat sheet, spine-core 4.3.13 (own install), own schedulers.
 * S1 = WIRING.md v2 order (update(dt) -> start due clips with trackTime = now - S -> apply).
 * S3 = wrong order (start + trackTime BEFORE update(dt)); S2 = no trackTime fix. Both must fail.
 * Queue entries become visible only after the timer push (fireAt - 60 + lateness), like cannon.js.
 * Writes verify/numbers_gateotty_v2_runtime.json. Never writes to the rig.
 */
import fs from 'fs';
import path from 'path';
import { S, HERE, loadData, makeInstance, pose, poseDiff } from './lib2.mjs';

const out = { runtime: '@esotericsoftware/spine-core 4.3.13 (own install)', files: {} };
function lcg(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function clock(kind, endMs, seed = 7) {
  const r = lcg(seed); const ticks = [0, 3.1]; let t = 3.1;
  while (t < endMs) {
    let dt;
    if (kind === 'steady60') dt = 1000 / 60;
    else if (kind === 'steady30') dt = 1000 / 30;
    else if (kind === 'steady144') dt = 1000 / 144;
    else dt = r() < 0.05 ? 50 : 8 + r() * 25;
    t += dt; ticks.push(t);
  }
  return ticks;
}
const MUZ = ['muzzle_a', 'muzzle_b'];
/** mode normal|turbo|reduced; ks = shot indices (all on this gun); base ms */
function shotsFor(mode, ks, base = 0, lateFn = () => 0) {
  const ev = []; let n = 0;
  for (const k of ks) {
    const step = mode === 'normal' || mode === 'reduced_n' ? 340 : 150;
    const first = mode === 'normal' || mode === 'reduced_n' ? 60 : 40;
    const fireAt = base + first + k * step;
    const push = fireAt - 60 + lateFn();
    if (mode.startsWith('reduced')) { ev.push({ S: fireAt, push, track: 0, anim: 'fire_reduced', shot: ev.length }); continue; }
    const turbo = mode === 'turbo';
    ev.push({ S: fireAt - (turbo ? 40 : 60), push, track: 0, anim: turbo ? 'fire_turbo' : 'fire', fireAt });
    const kk = n++ % 2;
    ev.push({ S: fireAt, push, track: 1 + kk, anim: MUZ[kk], fireAt });
  }
  return ev;
}
function run(data, ev, ticks, sched, mix = 0) {
  const { sk, st } = makeInstance(data); st.data.defaultMix = mix;
  const dur = {}; for (const a of data.animations) dur[a.name] = a.duration;
  const queue = []; const pending = ev.slice().sort((a, b) => a.push - b.push);
  const owner = [null, null, null];
  let maxDev = 0, am = 0, trunc = 0, cmp = 0; let prev = ticks[0];
  const seen = new Map(); // fireAt -> set of muzzle attachment names displayed
  const startDue = (now) => {
    for (let i = 0; i < queue.length;) {
      const q = queue[i];
      if (q.S <= now) {
        const cur = st.tracks[q.track];
        if (cur && cur.trackTime < dur[cur.animation.name] - 1e-9) trunc++;
        const e = st.setAnimation(q.track, q.anim, false);
        if (sched !== 'S2') e.trackTime = (now - q.S) / 1000;
        owner[q.track] = q; queue.splice(i, 1);
      } else i++;
    }
  };
  for (let i = 1; i < ticks.length; i++) {
    const now = ticks[i]; const dt = (now - prev) / 1000; prev = now;
    while (pending.length && pending[0].push <= now - 1e-9 + (i === 1 ? 0 : 0)) queue.push(pending.shift());
    if (sched === 'S3') { startDue(now); st.update(dt); } else { st.update(dt); startDue(now); }
    st.apply(sk); sk.updateWorldTransform(S.Physics.update);
    const p = pose(sk);
    const ref = makeInstance(data); let any = false;
    for (let tr = 0; tr < 3; tr++) if (owner[tr]) { const en = ref.st.setAnimation(tr, owner[tr].anim, false); en.trackTime = (now - owner[tr].S) / 1000; any = true; }
    if (!any) continue;
    ref.st.apply(ref.sk); ref.sk.updateWorldTransform(S.Physics.update);
    const d = poseDiff(p, pose(ref.sk)); cmp++; maxDev = Math.max(maxDev, d.m); am += d.am;
    for (const sn of ['muzzle_a', 'muzzle_b']) {
      const sl = sk.findSlot(sn); const o = owner[sn === 'muzzle_a' ? 1 : 2];
      if (o && sl.appliedPose.attachment && sl.appliedPose.color.a > 0) { if (!seen.has(o.fireAt)) seen.set(o.fireAt, new Set()); seen.get(o.fireAt).add(sl.appliedPose.attachment.name); }
    }
  }
  const muzzleShots = ev.filter(e => e.track > 0);
  const missing = muzzleShots.filter(e => !seen.has(e.fireAt) || seen.get(e.fireAt).size < 3).length;
  return { maxDeviationUnits: +maxDev.toExponential(3), attachmentMismatchTicks: am, truncatedClips: trunc, ticks: cmp, shotsWithAnUnseenMuzzleFrame: missing, shots: muzzleShots.length || ev.length };
}

for (const g of ['bl', 'br', 'phone']) {
  const file = `cannon_${g}.json`; const data = loadData(file);
  const F = out.files[file] = { durations: Object.fromEntries(data.animations.map(a => [a.name, a.duration])) };
  // ---------------- beat sheet on the runtime, 0.1 ms
  F.beats = {};
  for (const an of ['fire', 'fire_turbo', 'fire_reduced']) {
    const { sk, st } = makeInstance(data); let shotAt = null;
    st.addListener({ event: (e, ev) => { if (shotAt === null) shotAt = ev.time; } });
    st.setAnimation(0, an, false); const D = data.findAnimation(an).duration;
    const rest = (() => { const m = makeInstance(data); const b = m.sk.findBone('mouth').appliedPose, c = m.sk.findBone('carriage').appliedPose; return { mx: b.worldX, my: b.worldY, cx: c.worldX, cy: c.worldY }; })();
    const barrelLen = (() => { const m = makeInstance(data); const f = m.sk.findBone('frame').appliedPose; return Math.hypot(f.a, f.c) * 100; })();
    const tr = []; let prevT = 0;
    for (let t = 0; t <= D + 0.05 + 1e-9; t += 0.0001) {
      st.update(t - prevT); prevT = t; st.apply(sk); sk.updateWorldTransform(S.Physics.update);
      const c = sk.findBone('carriage').appliedPose, b = sk.findBone('barrel').appliedPose, m = sk.findBone('mouth').appliedPose;
      const ma = sk.findSlot('muzzle_a').appliedPose.attachment;
      const bw = Math.atan2(b.c, b.a) * 180 / Math.PI; // world angle of barrel x axis (y-up)
      tr.push({ t: t * 1000, x: c.x, rot: b.rotation - sk.findBone('barrel').data.setupPose.rotation, dispPx: Math.hypot(c.worldX - rest.cx, c.worldY - rest.cy) * Math.sign(c.x || 1), mouthDy: m.worldY - rest.my, bw, ma: ma ? ma.name : null });
    }
    const fireMs = (shotAt ?? 0) * 1000; const rel = r => +(r.t - fireMs).toFixed(1);
    let mi = 0; tr.forEach((r, i) => { if (r.x < tr[mi].x) mi = i; });
    let oi = mi; for (let i = mi; i < tr.length; i++) if (tr[i].x > tr[oi].x) oi = i;
    let si = null; for (let i = oi; i < tr.length; i++) if (tr.slice(i).every(r => Math.abs(r.x) < 1e-6 && Math.abs(r.rot) < 1e-6)) { si = i; break; }
    let ri = 0; tr.forEach((r, i) => { if (r.rot > tr[ri].rot) ri = i; });
    const atFire = tr.find(r => r.t >= fireMs - 1e-6);
    const changes = []; for (let i = 1; i < tr.length; i++) if (tr[i].ma !== tr[i - 1].ma) changes.push([rel(tr[i]), tr[i].ma]);
    F.beats[an] = { clipMs: D * 1000, shotEventMs: fireMs, barrelLengthUnitsPx: +barrelLen.toFixed(2),
      atFire: { xPctL: +atFire.x.toFixed(3), barrelDeg: +atFire.rot.toFixed(3) },
      recoilPeak: { msFromFire: rel(tr[mi]), xPctL: +tr[mi].x.toFixed(3), platePx: +(tr[mi].x / 100 * barrelLen).toFixed(2), barrelDeg: +tr[mi].rot.toFixed(3) },
      barrelKickMax: { msFromFire: rel(tr[ri]), deg: +tr[ri].rot.toFixed(3), worldAngleRestToPeak: [+tr[0].bw.toFixed(2), +tr[ri].bw.toFixed(2)] },
      overshoot: { msFromFire: rel(tr[oi]), xPctL: +tr[oi].x.toFixed(3) },
      settleMsFromFire: si === null ? null : rel(tr[si]),
      muzzleAChangesMsFromFire: changes };
  }
  // muzzle clip timing on its own track, 0.1 ms
  {
    const { sk, st } = makeInstance(data); st.setAnimation(1, 'muzzle_a', false); let prevT = 0; const ch = []; let last = null; const alph = [];
    for (let t = 0; t <= 0.35; t += 0.0001) { st.update(t - prevT); prevT = t; st.apply(sk); sk.updateWorldTransform(S.Physics.update);
      const p = sk.findSlot('muzzle_a').appliedPose; const nm = p.attachment && p.color.a > 0 ? p.attachment.name : null;
      if (nm !== last) { ch.push([+(t * 1000).toFixed(1), nm]); last = nm; }
      if (Math.abs((t * 1000) % 20.8333) < 0.05) alph.push([+(t * 1000).toFixed(1), nm, +p.color.a.toFixed(3), +sk.findBone('muzzle_a').appliedPose.scaleX.toFixed(3)]); }
    F.muzzleA_visible_changes_ms = ch; F.muzzleA_alpha_scale_samples = alph;
  }
  // ---------------- V32
  F.V32 = {};
  const setup = makeInstance(data);
  for (const a of data.animations) {
    const { sk, st } = makeInstance(data); const track = a.name.startsWith('muzzle') ? 1 : 0;
    st.setAnimation(track, a.name, false);
    st.update(a.duration); st.apply(sk); sk.updateWorldTransform(S.Physics.update); const pE = pose(sk);
    st.update(0.5); st.apply(sk); sk.updateWorldTransform(S.Physics.update); const pL = pose(sk);
    const fx = sk.slots.filter(s => s.data.name.startsWith('muzzle') && s.appliedPose.attachment && s.appliedPose.color.a > 0).map(s => s.data.name);
    const gb = ['carriage', 'barrel'].map(n => { const p = sk.findBone(n).appliedPose, q = setup.sk.findBone(n).appliedPose; return Math.max(Math.abs(p.worldX - q.worldX), Math.abs(p.worldY - q.worldY), Math.abs(p.a - q.a), Math.abs(p.c - q.c)); });
    const dd = poseDiff(pE, pL);
    F.V32[a.name] = { static: dd.m === 0 && dd.am === 0, gunOffSetup: Math.max(...gb), fxVisibleAtEnd: fx };
  }
  // ---------------- V30
  F.V30 = {};
  const all10 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const lr = lcg(99); const late = () => lr() * 35;
  const scen = {
    normal_10_same_gun: shotsFor('normal', all10),
    normal_3rounds: [...shotsFor('normal', all10, 0), ...shotsFor('normal', [0, 3, 4, 8], 5000), ...shotsFor('normal', [1, 2, 5, 6, 7, 9], 10000)],
    turbo_10_same_gun: shotsFor('turbo', all10),
    turbo_3rounds: [...shotsFor('turbo', all10, 0), ...shotsFor('turbo', [0, 3, 4, 8], 3000), ...shotsFor('turbo', [1, 2, 5, 6, 7, 9], 6000)],
    turbo_10_late_timer_0_35ms: shotsFor('turbo', all10, 0, late),
    normal_10_late_timer_0_35ms: shotsFor('normal', all10, 0, late),
    reduced_normal_spacing: shotsFor('reduced_n', all10),
    reduced_turbo_spacing: shotsFor('reduced_t', all10),
  };
  for (const [name, ev] of Object.entries(scen)) {
    F.V30[name] = {};
    const end = Math.max(...ev.map(e => e.S)) + 900;
    for (const ck of ['steady60', 'steady30', 'steady144', 'jitter']) for (const sc of ['S1', 'S2', 'S3']) F.V30[name][`${ck}_${sc}`] = run(data, ev, clock(ck, end, 11), sc);
  }
  F.V30.CONTROL_defaultMix_0p1 = run(data, scen.normal_10_same_gun, clock('jitter', 4400, 11), 'S1', 0.1);
  F.V30.CONTROL_fire_clip_at_150ms = run(data, shotsFor('turbo', all10).map(e => e.anim === 'fire_turbo' ? { ...e, anim: 'fire' } : e), clock('steady60', 2500, 11), 'S1');
  console.error('done', file);
}
// animations byte identity
{
  const md = g => JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, '..', `cannon_${g}.json`), 'utf8')).animations);
  out.animationsIdentical = md('bl') === md('br') && md('bl') === md('phone');
}
// ---------------- impact V31 / V32 / layer windows
{
  const file = 'impact.json'; const data = loadData(file); const F = out.files[file] = {};
  F.V32 = {};
  for (const a of data.animations) {
    const { sk, st } = makeInstance(data); st.setAnimation(0, a.name, false);
    st.update(a.duration); st.apply(sk); sk.updateWorldTransform(S.Physics.update); const pE = pose(sk);
    st.update(0.5); st.apply(sk); sk.updateWorldTransform(S.Physics.update); const pL = pose(sk);
    const vis = sk.slots.filter(s => s.data.name !== 'bounds_anchor' && s.appliedPose.attachment && s.appliedPose.color.a > 0).map(s => s.data.name);
    const dd = poseDiff(pE, pL); F.V32[a.name] = { static: dd.m === 0 && dd.am === 0, fxVisibleAtEnd: vis };
  }
  F.layers = {};
  for (const an of ['hit', 'splash']) {
    const { sk, st } = makeInstance(data); st.setAnimation(0, an, false); const win = {}; let prevT = 0;
    for (let t = 0; t <= data.findAnimation(an).duration + 0.02; t += 0.0001) {
      st.update(t - prevT); prevT = t; st.apply(sk); sk.updateWorldTransform(S.Physics.update);
      for (const s of sk.slots) { const p = s.appliedPose; if (s.data.name === 'bounds_anchor') continue;
        if (p.attachment && p.color.a > 0.5 / 255) { const k = s.data.name + ':' + p.attachment.name; const w = win[k] ??= [1e9, -1]; w[0] = Math.min(w[0], t * 1000); w[1] = Math.max(w[1], t * 1000); } }
    }
    F.layers[an] = Object.fromEntries(Object.entries(win).map(([k, v]) => [k, [+v[0].toFixed(1), +v[1].toFixed(1)]]));
  }
  function runImpact(history, ck, spacing) {
    const { sk, st } = makeInstance(data); const ev = history.map((a, i) => ({ S: i * spacing, anim: a }));
    const ticks = clock(ck, ev.length * spacing + 500, 5); let ei = 0, prev = ticks[0], owner = null, maxDev = 0, am = 0, trunc = 0;
    for (let i = 1; i < ticks.length; i++) {
      const now = ticks[i]; st.update((now - prev) / 1000); prev = now;
      while (ei < ev.length && ev[ei].S <= now) { const e = ev[ei++]; const cur = st.tracks[0]; if (cur && cur.trackTime < cur.animation.duration - 1e-9) trunc++; const en = st.setAnimation(0, e.anim, false); en.trackTime = (now - e.S) / 1000; owner = e; }
      st.apply(sk); sk.updateWorldTransform(S.Physics.update); if (!owner) continue;
      const r = makeInstance(data); const en = r.st.setAnimation(0, owner.anim, false); en.trackTime = (now - owner.S) / 1000; r.st.apply(r.sk); r.sk.updateWorldTransform(S.Physics.update);
      const d = poseDiff(pose(sk), pose(r.sk)); maxDev = Math.max(maxDev, d.m); am += d.am;
    }
    return { maxDev, am, trunc };
  }
  F.V31 = {};
  const H = { hit1: ['hit'], hit10: Array(10).fill('hit'), hit_splash_hit: ['hit', 'splash', 'hit'], x50_like: ['hit', 'hit', 'splash', 'hit', 'hit', 'hit', 'hit', 'hit', 'hit', 'hit'] };
  for (const [k, h] of Object.entries(H)) for (const ck of ['steady60', 'steady30', 'steady144', 'jitter']) F.V31[`${k}_${ck}_same_cell_400ms`] = runImpact(h, ck, 400);
  F.inputs = { events: data.events.map(e => e.name), skins: data.skins.map(s => s.name), constraints: (data.constraints ?? []).length };
}
fs.writeFileSync(path.join(HERE, 'numbers_gateotty_v2_runtime.json'), JSON.stringify(out, null, 1));
console.error('written');

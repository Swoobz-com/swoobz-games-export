/**
 * gateotty runtime gates: V30 / V31 / V32 + beat-sheet key timing, on spine-core 4.3.13.
 * Own scheduler simulation (three integrator variants), own clocks, own reference. Writes
 * verify/numbers_gateotty_runtime.json. Never writes to the rig.
 */
import fs from 'fs';
import path from 'path';
import { S, HERE, loadData, makeInstance, pose, poseDiff, refPose } from './lib_rig.mjs';

const CANNONS = ['tl', 'tr', 'bl', 'br', 'left', 'right'];
const out = { runtime: '@esotericsoftware/spine-core 4.3.13 (own install)', files: {} };

// ---------------------------------------------------------------- clocks (ms tick times)
function lcg(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function clock(kind, endMs, seed = 7) {
  const r = lcg(seed); const ticks = [0]; let t = 0;
  // phase offset so the shot grid never coincides with the tick grid by accident
  t = 3.1; ticks.push(t);
  while (t < endMs) {
    let dt;
    if (kind === 'steady60') dt = 1000 / 60;
    else if (kind === 'steady30') dt = 1000 / 30;
    else if (kind === 'steady144') dt = 1000 / 144;
    else if (kind === 'jitter') dt = r() < 0.05 ? 50 : 8 + r() * 25; // 8-33 ms, 5 % dropped-frame 50 ms
    t += dt; ticks.push(t);
  }
  return ticks;
}

// ---------------------------------------------------------------- one gun, one run
/** shots: [{T (clip start ms), anim, lead}], scheduler 'S1' (WIRING: update->start+trackTime fix->apply),
 *  'S2' naive (start at tick, no fix), 'S3' (start+fix BEFORE update(dt)). */
function runGun(file, data, shots, ticks, scheduler, mix = 0) {
  const { sk, st } = makeInstance(data);
  st.data.defaultMix = mix;
  const puffNames = ['puff_a', 'puff_b', 'puff_c'];
  // event list: fire clips on track 0 at T, puffs at T+lead on track 1+(n%3)
  const ev = [];
  shots.forEach((s, n) => {
    ev.push({ T: s.T, track: 0, anim: s.anim, shot: n });
    ev.push({ T: s.T + s.lead, track: 1 + (n % 3), anim: puffNames[n % 3], shot: n });
  });
  ev.sort((a, b) => a.T - b.T);
  const owner = [null, null, null, null]; // ideal start per track
  let ei = 0, prev = ticks[0];
  let maxDev = 0, attMis = 0, trunc = 0, cmp = 0; const truncDetail = [];
  const perShot = shots.map(() => ({ samples: [] }));
  const durations = {}; for (const a of data.animations) durations[a.name] = a.duration;
  const dur = n => durations[n];
  const start = (now) => {
    while (ei < ev.length && ev[ei].T <= now) {
      const e = ev[ei++];
      const cur = st.tracks[e.track];
      if (cur && cur.trackTime < dur(cur.animation.name) - 1e-9) { trunc++; truncDetail.push({ track: e.track, anim: cur.animation.name, at: +(cur.trackTime * 1000).toFixed(2) }); }
      const entry = st.setAnimation(e.track, e.anim, false);
      if (scheduler !== 'S2') entry.trackTime = (now - e.T) / 1000;
      owner[e.track] = e;
    }
  };
  for (let i = 1; i < ticks.length; i++) {
    const now = ticks[i]; const dt = (now - prev) / 1000; prev = now;
    if (scheduler === 'S3') { start(now); st.update(dt); }
    else { st.update(dt); start(now); }
    st.apply(sk); sk.updateWorldTransform(S.Physics.update);
    const p = pose(sk);
    // reference: fresh instance, every owned track at its IDEAL local time
    const ref = makeInstance(data);
    let any = false;
    for (let tr = 0; tr < 4; tr++) if (owner[tr]) { const en = ref.st.setAnimation(tr, owner[tr].anim, false); en.trackTime = (now - owner[tr].T) / 1000; any = true; }
    if (!any) continue;
    ref.st.apply(ref.sk); ref.sk.updateWorldTransform(S.Physics.update);
    const q = pose(ref.sk);
    const d = poseDiff(p, q); cmp++;
    maxDev = Math.max(maxDev, d.m); attMis += d.am;
    // displayed trace of the current fire clip (track 0)
    const o = owner[0];
    if (o) {
      const tau = now - o.T;
      const c = sk.findBone('carriage').appliedPose; const b = sk.findBone('barrel').appliedPose;
      const m = sk.findSlot('muzzle').appliedPose.attachment;
      perShot[o.shot].samples.push([+tau.toFixed(2), c.x, b.rotation, m ? m.name : null]);
    }
  }
  return { maxDev, attMis, trunc, truncDetail: truncDetail.slice(0, 5), cmp, perShot };
}

function shotSummary(perShot, lead) {
  // per shot: displayed min carriage x (peak recoil, %L), max x after min (overshoot), muzzle frames tick counts
  const rows = perShot.filter(s => s.samples.length).map(s => {
    const xs = s.samples; let mi = 0; xs.forEach((r, i) => { if (r[1] < xs[mi][1]) mi = i; });
    let ov = -1e9; for (let i = mi; i < xs.length; i++) ov = Math.max(ov, xs[i][1]);
    const mf = { muzzle_0: 0, muzzle_1: 0, muzzle_2: 0 };
    for (const r of xs) if (r[3]) mf[r[3]]++;
    const firstFlash = xs.find(r => r[3]);
    return { peak: xs[mi][1], peakTauFromFire: xs[mi][0] - lead, overshoot: ov, mf, flashLatency: firstFlash ? firstFlash[0] - lead : null };
  });
  const rng = k => [Math.min(...rows.map(r => r[k])), Math.max(...rows.map(r => r[k]))];
  const missing = rows.filter(r => !r.mf.muzzle_0 || !r.mf.muzzle_1 || !r.mf.muzzle_2).length;
  const mfr = ['muzzle_0', 'muzzle_1', 'muzzle_2'].map(n => [Math.min(...rows.map(r => r.mf[n])), Math.max(...rows.map(r => r.mf[n]))]);
  return { shots: rows.length, displayedPeakPctL: rng('peak'), displayedOvershootPctL: rng('overshoot'), flashLatencyMs: rng('flashLatency'), shotsMissingAMuzzleFrame: missing, muzzleTicksPerFrame_min_max: mfr };
}

// ---------------------------------------------------------------- per cannon
for (const c of CANNONS) {
  const file = `cannon_${c}.json`; const data = loadData(file);
  const F = out.files[file] = { anims: Object.fromEntries(data.animations.map(a => [a.name, a.duration])) };
  // ---- beat sheet on the runtime (0.1 ms resolution, fresh instance)
  F.beats = {};
  const root = data.bones.find(b => b.name === 'root');
  const L = Math.abs(root.setupPose.scaleX) * 100; // plate px per 100 units = barrel length
  F.barrelLengthPlatePx = L;
  for (const an of ['fire', 'fire_turbo', 'fire_reduced']) {
    const { sk, st } = makeInstance(data);
    let shotAt = null;
    st.addListener({ event: (e, ev) => { if (ev.data.name === "shot" && shotAt === null) shotAt = ev.time; } });
    const ent = st.setAnimation(0, an, false);
    const D = data.findAnimation(an).duration;
    const tr = [];
    let prevT = 0;
    for (let t = 0; t <= D + 0.05 + 1e-9; t += 0.0001) {
      st.update(t - prevT); prevT = t; st.apply(sk); sk.updateWorldTransform(S.Physics.update);
      const cb = sk.findBone('carriage').appliedPose, bb = sk.findBone('barrel').appliedPose;
      const m = sk.findSlot('muzzle').appliedPose.attachment;
      // muzzle mouth world (point x=66.706 on the barrel axis, carried by the barrel bone) vs muzzle bone world
      const mb = sk.findBone('muzzle').appliedPose; const bw = bb;
      const lx = sk.findBone('muzzle').data.setupPose.x;
      const mouthX = bw.a * lx + bw.worldX, mouthY = bw.c * lx + bw.worldY;
      tr.push({ t: +(t * 1000).toFixed(1), x: cb.x, rot: bb.rotation, m: m ? m.name : null, gap: Math.hypot(mouthX - mb.worldX, mouthY - mb.worldY) });
    }
    const fireMs = (shotAt ?? 0) * 1000;
    const rel = r => +(r.t - fireMs).toFixed(1);
    const changes = []; for (let i = 1; i < tr.length; i++) if (tr[i].m !== tr[i - 1].m) changes.push([rel(tr[i]), tr[i].m]);
    let mi = 0; tr.forEach((r, i) => { if (r.x < tr[mi].x) mi = i; });
    let oi = mi; for (let i = mi; i < tr.length; i++) if (tr[i].x > tr[oi].x) oi = i;
    let si = null; for (let i = oi; i < tr.length; i++) { if (tr.slice(i).every(r => Math.abs(r.x) < 1e-6 && Math.abs(r.rot) < 1e-6)) { si = i; break; } }
    const atFire = tr.find(r => r.t >= fireMs - 1e-6);
    const gapDuringFlash = tr.filter(r => r.m).map(r => r.gap);
    F.beats[an] = {
      clipMs: D * 1000, fireEventMs: fireMs, anticipationMs: fireMs,
      atFire: { xPctL: atFire.x, barrelDeg: atFire.rot },
      muzzleChangesMsFromFire: changes,
      recoilPeak: { msFromFire: rel(tr[mi]), xPctL: tr[mi].x, barrelDeg: tr[mi].rot },
      overshoot: { msFromFire: rel(tr[oi]), xPctL: tr[oi].x },
      settleMsFromFire: si === null ? null : rel(tr[si]),
      mouthToFlashGapPlatePx: gapDuringFlash.length ? [Math.min(...gapDuringFlash), Math.max(...gapDuringFlash)] : null,
    };
  }
  // ---- V32: every clip non-looping ends static; end pose == setup for gun bones; FX hidden
  F.V32 = {};
  const setup = makeInstance(data); const setupPose = pose(setup.sk);
  for (const a of data.animations) {
    const { sk, st } = makeInstance(data); const tr = a.name.startsWith('puff') ? 1 : 0;
    st.setAnimation(tr, a.name, false);
    st.update(a.duration); st.apply(sk); sk.updateWorldTransform(S.Physics.update); const pEnd = pose(sk);
    st.update(0.5); st.apply(sk); sk.updateWorldTransform(S.Physics.update); const pLate = pose(sk);
    const fxVisible = sk.slots.filter(s => s.data.name !== 'bounds_anchor' && s.data.name !== 'gun' && s.appliedPose.attachment && s.appliedPose.color.a > 0).map(s => s.data.name);
    const gb = ['carriage', 'barrel'].map(n => { const p = sk.findBone(n).appliedPose, q = setup.sk.findBone(n).appliedPose; return Math.max(Math.abs(p.worldX - q.worldX), Math.abs(p.worldY - q.worldY), Math.abs(p.a - q.a), Math.abs(p.c - q.c)); });
    const lastKey = Math.max(...JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, '..', file), 'utf8')).animations[a.name]).match(/"time":([0-9.]+)/g).map(s => +s.split(':')[1]));
    F.V32[a.name] = { durationS: a.duration, lastKeyS: lastKey, staticAfterEnd: poseDiff(pEnd, pLate).m === 0 && poseDiff(pEnd, pLate).am === 0, gunOffSetupPlatePx: Math.max(...gb), fxVisibleAtEnd: fxVisible };
  }
  // ---- V30 scenarios
  F.V30 = {};
  const mk = (idx, step, lead, anim, base = 0) => idx.map(k => ({ T: base + k * step, anim, lead }));
  const scen = {
    normal_10_same_gun: mk([0,1,2,3,4,5,6,7,8,9], 340, 60, 'fire'),
    normal_3rounds: [...mk([0,1,2,3,4,5,6,7,8,9], 340, 60, 'fire', 0), ...mk([0,3,4,8], 340, 60, 'fire', 5000), ...mk([1,2,5,6,7,9], 340, 60, 'fire', 10000)],
    turbo_10_same_gun: mk([0,1,2,3,4,5,6,7,8,9], 150, 40, 'fire_turbo'),
    turbo_3rounds: [...mk([0,1,2,3,4,5,6,7,8,9], 150, 40, 'fire_turbo', 0), ...mk([0,3,4,8], 150, 40, 'fire_turbo', 3000), ...mk([1,2,5,6,7,9], 150, 40, 'fire_turbo', 6000)],
    CONTROL_fire_at_turbo_spacing: mk([0,1,2,3,4,5,6,7,8,9], 150, 60, 'fire'),
  };
  for (const [name, shots] of Object.entries(scen)) {
    F.V30[name] = {};
    const end = shots[shots.length - 1].T + 900;
    for (const ck of ['steady60', 'steady30', 'steady144', 'jitter']) {
      for (const sch of ['S1', 'S2', 'S3']) {
        if (name.startsWith('CONTROL') && sch !== 'S1') continue;
        const r = runGun(file, data, shots, clock(ck, end, 11), sch);
        const lead = shots[0].lead;
        F.V30[name][`${ck}_${sch}`] = { maxAbsDiff: r.maxDev, attachmentMismatchTicks: r.attMis, truncatedClips: r.trunc, truncDetail: r.truncDetail, comparisons: r.cmp, displayed: shotSummary(r.perShot, lead) };
      }
    }
  }
  const r = runGun(file, data, scen.normal_10_same_gun, clock('jitter', 4300, 11), 'S1', 0.1);
  F.V30.CONTROL_defaultMix_0p1 = { maxAbsDiff: r.maxDev, attachmentMismatchTicks: r.attMis };
  console.error('done', file);
}

// ---------------------------------------------------------------- impact: V31 + V32 + beats
{
  const file = 'impact.json'; const data = loadData(file);
  const F = out.files[file] = { anims: Object.fromEntries(data.animations.map(a => [a.name, a.duration])) };
  // V32
  F.V32 = {};
  for (const a of data.animations) {
    const { sk, st } = makeInstance(data); st.setAnimation(0, a.name, false);
    st.update(a.duration); st.apply(sk); sk.updateWorldTransform(S.Physics.update); const pEnd = pose(sk);
    st.update(0.5); st.apply(sk); sk.updateWorldTransform(S.Physics.update); const pLate = pose(sk);
    const vis = sk.slots.filter(s => s.data.name !== 'bounds_anchor' && s.appliedPose.attachment && s.appliedPose.color.a > 0).map(s => s.data.name);
    F.V32[a.name] = { durationS: a.duration, staticAfterEnd: poseDiff(pEnd, pLate).m === 0 && poseDiff(pEnd, pLate).am === 0, fxVisibleAtEnd: vis };
  }
  // per-layer visibility windows on the runtime (alpha>0 and attachment set), 0.1 ms
  F.layers = {};
  for (const an of ['hit', 'splash']) {
    const { sk, st } = makeInstance(data); st.setAnimation(0, an, false);
    const D = data.findAnimation(an).duration; const win = {}; let prevT = 0;
    for (let t = 0; t <= D + 0.02; t += 0.0001) {
      st.update(t - prevT); prevT = t; st.apply(sk); sk.updateWorldTransform(S.Physics.update);
      for (const s of sk.slots) {
        const on = !!s.appliedPose.attachment && s.appliedPose.color.a > 0.5 / 255;
        if (on) { const w = win[s.data.name] ??= [1e9, -1]; w[0] = Math.min(w[0], t * 1000); w[1] = Math.max(w[1], t * 1000); }
      }
    }
    F.layers[an] = Object.fromEntries(Object.entries(win).map(([k, v]) => [k, [+v[0].toFixed(1), +v[1].toFixed(1)]]));
  }
  // V31: histories x clocks, S1 scheduling, compare to reference
  function runImpact(history, ck) {
    const { sk, st } = makeInstance(data);
    const events = []; let T = 0;
    for (const h of history) { events.push({ T, anim: h }); T += 400; } // one landing per 400 ms on this cell's instance
    const ticks = clock(ck, T + 500, 5); let ei = 0, prev = ticks[0], owner = null, maxDev = 0, am = 0, trunc = 0, cmp = 0;
    const lastHitTraces = [];
    for (let i = 1; i < ticks.length; i++) {
      const now = ticks[i]; st.update((now - prev) / 1000); prev = now;
      while (ei < events.length && events[ei].T <= now) {
        const e = events[ei++]; const cur = st.tracks[0];
        if (cur && cur.trackTime < cur.animation.duration - 1e-9) trunc++;
        const en = st.setAnimation(0, e.anim, false); en.trackTime = (now - e.T) / 1000; owner = e;
      }
      st.apply(sk); sk.updateWorldTransform(S.Physics.update);
      if (!owner) continue;
      const q = refPose(file, data, owner.anim, (now - owner.T) / 1000);
      const d = poseDiff(pose(sk), q); maxDev = Math.max(maxDev, d.m); am += d.am; cmp++;
    }
    return { maxAbsDiff: maxDev, attachmentMismatchTicks: am, truncated: trunc, comparisons: cmp };
  }
  F.V31 = {};
  const H = {
    hit1_fresh: ['hit'],
    hit10_after_9_hits: Array(10).fill('hit'),
    hit_after_splash: ['splash', 'hit'],
    mixed_round_1x_like: ['splash', 'splash', 'hit', 'splash', 'hit'],
    mixed_round_50x_like: ['hit', 'hit', 'hit', 'splash', 'hit', 'hit', 'hit', 'hit', 'hit', 'hit'],
  };
  for (const [k, h] of Object.entries(H)) for (const ck of ['steady60', 'steady30', 'jitter']) F.V31[`${k}_${ck}`] = runImpact(h, ck);
  // API surface: does anything in the rig read a parameter? (events, IK/transform/physics constraints, skins)
  F.inputs = { events: data.events.map(e => e.name), constraints: (data.constraints ?? []).length, skins: data.skins.map(s => s.name) };
}
fs.writeFileSync(path.join(HERE, 'numbers_gateotty_runtime.json'), JSON.stringify(out, null, 1));
console.error('written');

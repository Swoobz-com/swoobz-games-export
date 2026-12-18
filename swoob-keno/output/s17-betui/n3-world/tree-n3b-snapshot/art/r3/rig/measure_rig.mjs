/**
 * Trace instrument for the SWOOB KENO r3 rigs on the REAL web runtime core
 * (@esotericsoftware/spine-core 4.3.13 — the core under spine-webgl / spine-canvas / spine-player 4.3).
 * rigotty's self-check, not a verification.
 *
 *   npm i @esotericsoftware/spine-core@4.3.13   (in any folder; point SPINE_CORE at its dist/index.js)
 *   SPINE_CORE=<...>/node_modules/@esotericsoftware/spine-core/dist/index.js node measure_rig.mjs
 *
 * What each number is:
 *  load        every JSON reads through SkeletonJson + AtlasAttachmentLoader(swoob_rig.atlas) with NO missing region
 *  V30         max |pose(t) - clip(t - t_shot)| over every tick of simulated rounds (bone world a,b,c,d,x,y in base-plate
 *              px + slot attachment name + slot alpha), same gun firing back-to-back / sparse / turbo, exact and
 *              jittered (13-20 ms) frame clocks. 0 = every shot's trace is the clip's trace.
 *  V31         same for the impact rig: hit on a fresh instance vs hit on an instance that played splash before,
 *              hit #1 vs hit #10 of a round, jittered clock.
 *  V32         every clip, loop=false: pose at end == pose at end+0.5 s (static), gun bones at their setup pose,
 *              every FX slot hidden (attachment null or alpha 0).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CORE = process.env.SPINE_CORE;
if (!CORE) { console.error('set SPINE_CORE to spine-core 4.3.x dist/index.js'); process.exit(2); }
const S = await import(pathToFileURL(CORE).href);
const atlasText = fs.readFileSync(path.join(HERE, 'swoob_rig.atlas'), 'utf8');

function loadData(file) {
  const atlas = new S.TextureAtlas(atlasText);
  const loader = new S.AtlasAttachmentLoader(atlas, false);  // missing region = throw
  const json = new S.SkeletonJson(loader);
  return json.readSkeletonData(JSON.parse(fs.readFileSync(path.join(HERE, file), 'utf8')));
}

function snapshot(sk, boneNames, slotNames) {
  sk.updateWorldTransform(S.Physics.update);
  const v = [];
  for (const b of boneNames) {
    const p = sk.findBone(b).appliedPose;
    v.push(p.a, p.b, p.c, p.d, p.worldX, p.worldY);
  }
  const att = [];
  for (const s of slotNames) {
    const p = sk.findSlot(s).appliedPose;
    const a = p.attachment;
    att.push(a ? a.name : null);
    v.push(a ? p.color.a : 0);
  }
  return { v, att };
}
function diff(p, q) {
  let m = 0;
  for (let i = 0; i < p.v.length; i++) m = Math.max(m, Math.abs(p.v[i] - q.v[i]));
  const attMismatch = p.att.some((a, i) => a !== q.att[i]);
  return { m, attMismatch };
}

// reference pose of ONE clip at local time tau (fresh skeleton, one update, no history)
function refPose(data, anim, tau, bones, slots) {
  const sk = new S.Skeleton(data); sk.setupPose();
  const st = new S.AnimationState(new S.AnimationStateData(data));
  st.setAnimation(0, anim, false);
  st.update(tau); st.apply(sk);
  return snapshot(sk, bones, slots);
}

/** Simulate a schedule on one skeleton instance. events: [{t, track, anim}] (seconds, clip start times).
 *  clock: 'exact' (1/600 s ticks, every event on a tick) or 'jitter' (13..20 ms frames, events late by < 1 frame and
 *  corrected with trackTime = now - t, as a game scheduled off one origin would). Returns the worst deviation of every
 *  tracked part from its own clip's reference trace. */
function simulate(data, events, horizon, clock, parts, seed = 7, defaultMix = 0) {
  const sk = new S.Skeleton(data); sk.setupPose();
  const sd = new S.AnimationStateData(data); sd.defaultMix = defaultMix;
  const st = new S.AnimationState(sd);   // default mix 0 unless a control asks otherwise
  // truncation: a clip restarted on its track before its own duration elapsed = that shot's trace was cut
  let truncated = 0;
  const byTrack = {};
  for (const e of [...events].sort((x, y) => x.t - y.t)) {
    const prev = byTrack[e.track];
    if (prev && e.t < prev.t + data.findAnimation(prev.anim).duration - 1e-9) truncated++;
    byTrack[e.track] = e;
  }
  let rnd = seed; const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  const pending = [...events].sort((a, b) => a.t - b.t);
  const active = {};              // part name -> {anim, t}
  let now = 0, worst = 0, attBad = 0, n = 0, tick = 0;
  const firstBad = [];
  while (now <= horizon + 1e-9) {
    while (pending.length && pending[0].t <= now + 1e-9) {
      const e = pending.shift();
      const entry = st.setAnimation(e.track, e.anim, false);
      entry.trackTime = now - e.t;      // late-by-less-than-a-frame correction
      for (const p of parts) if (p.tracks.includes(e.track) && p.owns(e.anim)) active[p.name] = { anim: e.anim, t: e.t };
    }
    st.apply(sk);
    for (const p of parts) {
      const a = active[p.name];
      if (!a) continue;
      const got = snapshot(sk, p.bones, p.slots);
      const ref = refPose(data, a.anim, now - a.t, p.bones, p.slots);
      const d = diff(got, ref);
      worst = Math.max(worst, d.m); n++;
      if (d.attMismatch) { attBad++; if (firstBad.length < 3) firstBad.push({ t: +now.toFixed(5), anim: a.anim, got: got.att, ref: ref.att }); }
    }
    if (clock === 'exact') { tick++; const nn = tick / 600; st.update(nn - now); now = nn; }   // integer ticks, no drift
    else { const dt = 0.013 + 0.007 * rand(); st.update(dt); now += dt; }
  }
  if (firstBad.length) console.error('attachment mismatch', JSON.stringify(firstBad));
  return { maxAbsDiff: +worst.toExponential(3), attachmentMismatches: attBad, truncatedClips: truncated, comparisons: n };
}

const out = { runtime: '@esotericsoftware/spine-core 4.3.13', files: {} };
const CORNERS = ['tl', 'tr', 'bl', 'br', 'left', 'right'];
const animHash = {};
const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(16); };

for (const c of CORNERS) {
  const file = `cannon_${c}.json`;
  const doc = JSON.parse(fs.readFileSync(path.join(HERE, file), 'utf8'));
  animHash[c] = hash(JSON.stringify(doc.animations));
  const data = loadData(file);
  const r = { load: 'ok', durations: Object.fromEntries(data.animations.map(a => [a.name, +a.duration.toFixed(4)])) };
  const gunPart = { name: 'gun', tracks: [0], owns: a => a.startsWith('fire'), bones: ['carriage', 'barrel', 'muzzle'], slots: ['muzzle'] };
  const puffParts = ['puff_a', 'puff_b', 'puff_c'].map((p, i) => ({ name: p, tracks: [1 + i], owns: a => a === p, bones: [p], slots: [p] }));
  const parts = [gunPart, ...puffParts];
  const sched = (shots, step, fireAnim, ant) => {
    const ev = []; shots.forEach((k, n) => {
      ev.push({ t: k * step, track: 0, anim: fireAnim });
      ev.push({ t: k * step + ant, track: 1 + (n % 3), anim: ['puff_a', 'puff_b', 'puff_c'][n % 3] });
    }); return ev;
  };
  const rounds = {
    normal_all10_same_gun: sched([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0.34, 'fire', 0.06),
    normal_sparse_0_3_4_8: sched([0, 3, 4, 8], 0.34, 'fire', 0.06),
    normal_sparse_1_2_5_6_7_9: sched([1, 2, 5, 6, 7, 9], 0.34, 'fire', 0.06),
    turbo_all10_same_gun: sched([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0.15, 'fire_turbo', 0.04),
    turbo_sparse_0_1_4_5_6: sched([0, 1, 4, 5, 6], 0.15, 'fire_turbo', 0.04),
  };
  r.V30 = {};
  for (const [k, ev] of Object.entries(rounds)) {
    r.V30[k] = { exact: simulate(data, ev, 4.0, 'exact', parts), jitter: simulate(data, ev, 4.0, 'jitter', parts) };
  }
  // MUST-FAIL controls: the instrument has to see a broken schedule
  r.V30_controls = {
    normal_fire_played_at_turbo_150ms_spacing: simulate(data, sched([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0.15, 'fire', 0.06), 2.0, 'exact', parts),
    fire_with_defaultMix_0_1s: simulate(data, rounds.normal_all10_same_gun, 4.0, 'exact', parts, 7, 0.1),
  };
  // recoil in base-plate px along the barrel axis, from the bone world transform (not pixels)
  const rest = refPose(data, 'fire', 0, ['carriage'], []), L = +(doc.bones[0].scaleX * 100).toFixed(3);
  const rootRot = (doc.bones[0].rotation || 0) * Math.PI / 180, ux = Math.cos(rootRot), uy = Math.sin(rootRot);
  const along = tau => { const p = refPose(data, 'fire', tau, ['carriage'], []); return ((p.v[4] - rest.v[4]) * ux + (p.v[5] - rest.v[5]) * uy); };
  const alongT = tau => { const p = refPose(data, 'fire_turbo', tau, ['carriage'], []); return ((p.v[4] - rest.v[4]) * ux + (p.v[5] - rest.v[5]) * uy); };
  r.recoil = {
    L_plate_px: L,
    fire_peak_px_at_140ms: +along(0.14).toFixed(3), fire_peak_pct_of_L: +(100 * along(0.14) / L).toFixed(3),
    fire_overshoot_pct_at_260ms: +(100 * along(0.26).toFixed(6) / L).toFixed(3),
    fire_anticipation_pct_at_60ms: +(100 * along(0.06) / L).toFixed(3),
    turbo_peak_pct_at_80ms: +(100 * alongT(0.08) / L).toFixed(3),
    turbo_overshoot_pct_at_115ms: +(100 * alongT(0.115) / L).toFixed(3),
  };
  // muzzle attachment at the 30 fps samples of each fire clip
  const muz = (anim, dur) => { const o = []; for (let f = 0; f * (1 / 30) < dur + 1e-9; f++) o.push(refPose(data, anim, f / 30, [], ['muzzle']).att[0] || '-'); return o.join(' '); };
  r.muzzle_by_30fps_frame = { fire: muz('fire', 0.32), fire_turbo: muz('fire_turbo', 0.145), fire_reduced: muz('fire_reduced', 0.32) };
  // V32
  r.V32 = {};
  const allBones = ['carriage', 'barrel', 'muzzle', 'puff_a', 'puff_b', 'puff_c'];
  const allSlots = ['gun', 'muzzle', 'puff_a', 'puff_b', 'puff_c'];
  const setupSk = new S.Skeleton(data); setupSk.setupPose();
  const setup = snapshot(setupSk, ['carriage', 'barrel'], []);
  for (const a of data.animations) {
    const end = refPose(data, a.name, a.duration, allBones, allSlots);
    const later = refPose(data, a.name, a.duration + 0.5, allBones, allSlots);
    const gunAtEnd = refPose(data, a.name, a.duration, ['carriage', 'barrel'], []);
    const fxHidden = end.att.slice(1).every((n, i) => n === null || end.v[allBones.length * 6 + 1 + i] === 0);
    r.V32[a.name] = { static_after_end: diff(end, later).m === 0 && !diff(end, later).attMismatch,
                      gun_at_setup_pose_at_end: diff(gunAtEnd, setup).m < 1e-9, fx_hidden_at_end: fxHidden };
  }
  // idle must be static over its whole duration
  let idleMax = 0; const i0 = refPose(data, 'idle', 0, allBones, allSlots);
  for (let t = 0; t <= 1.0; t += 1 / 60) idleMax = Math.max(idleMax, diff(refPose(data, 'idle', t, allBones, allSlots), i0).m);
  r.idle_max_pose_change = idleMax;
  out.files[file] = r;
}
out.V30_animation_blocks_identical_across_6_corner_files = new Set(Object.values(animHash)).size === 1;
out.animation_block_hash = animHash;

// ---- impact ----
{
  const data = loadData('impact.json');
  const r = { load: 'ok', durations: Object.fromEntries(data.animations.map(a => [a.name, +a.duration.toFixed(4)])) };
  const bones = ['splash', 'spray', 'burst', 'ring', 'shard_0', 'shard_1', 'shard_2', 'shard_3', 'shard_4'];
  const slots = ['splash', 'spray', 'burst_L0', 'burst_L1', 'burst_L2', 'burst_S0', 'burst_S1', 'burst_S2', 'ring',
    'shard_0', 'shard_1', 'shard_2', 'shard_3', 'shard_4'];
  const part = { name: 'impact', tracks: [0], owns: () => true, bones, slots };
  // one cell instance over three rounds: hit, splash, hit (pool reuse), plus a fresh instance
  const reuse = [{ t: 0, track: 0, anim: 'hit' }, { t: 5.0, track: 0, anim: 'splash' }, { t: 10.0, track: 0, anim: 'hit' }];
  r.V31 = {
    reuse_hit_splash_hit_exact: simulate(data, reuse, 11.0, 'exact', [part]),
    reuse_hit_splash_hit_jitter: simulate(data, reuse, 11.0, 'jitter', [part]),
    fresh_hit_jitter: simulate(data, [{ t: 0.0123, track: 0, anim: 'hit' }], 1.0, 'jitter', [part], 99),
  };
  // hit #1 vs hit #10 of one round are separate cell instances started at different landing times (0.38, 3.44 s)
  const t1 = [], t10 = [];
  for (let j = 0; j <= 60; j++) { const tau = j / 240; t1.push(refPose(data, 'hit', tau, bones, slots)); }
  const sim10 = (start) => {
    const sk = new S.Skeleton(data); sk.setupPose();
    const st = new S.AnimationState(new S.AnimationStateData(data));
    // 1/600 s integer ticks; both landing times (0.38 s, 3.44 s) sit on that grid, so sample j of each is the same tau
    let tick = 0; const tr = []; let started = false; const t0 = Math.round(start * 600);
    while (tick <= t0 + 150) {
      if (!started && tick >= t0) { st.setAnimation(0, 'hit', false); started = true; }
      st.apply(sk);
      if (started) tr.push({ tau: (tick - t0) / 600, p: snapshot(sk, bones, slots) });
      st.update(1 / 600); tick++;
    }
    return tr;
  };
  const a = sim10(0.38), b = sim10(3.44);
  let w = 0, am = 0; for (let j = 0; j < Math.min(a.length, b.length); j++) { const d = diff(a[j].p, b[j].p); w = Math.max(w, d.m); if (d.attMismatch) am++; }
  r.V31.hit1_vs_hit10 = { maxAbsDiff: w, attachmentMismatches: am, samples: Math.min(a.length, b.length), note: 'two instances, landings 0.38 s and 3.44 s, 1/600 s ticks, 0-250 ms' };
  r.V31.inputs = 'the rig has no parameter, event payload, skin or slot colour set by the game: the only inputs are (animation name, start time), so a 1.00x and a 50x round cannot differ';
  // V32 + removal times
  r.V32 = {};
  for (const an of data.animations) {
    const end = refPose(data, an.name, an.duration, bones, slots);
    const later = refPose(data, an.name, an.duration + 0.5, bones, slots);
    const hidden = end.att.every((n, i) => n === null || end.v[bones.length * 6 + i] === 0);
    r.V32[an.name] = { static_after_end: diff(end, later).m === 0 && !diff(end, later).attMismatch, all_fx_hidden_at_end: hidden };
  }
  const visibleUntil = (anim, slotPrefix) => {
    let last = -1;
    for (let j = 0; j <= 400; j++) {
      const tau = j / 1000; const p = refPose(data, anim, tau, [], slots);
      const vis = slots.some((s, i) => s.startsWith(slotPrefix) && p.att[i] !== null && p.v[i] > 0.004);
      if (vis) last = tau;
    }
    return +(last * 1000).toFixed(0);
  };
  r.last_visible_ms = {
    hit_burst: visibleUntil('hit', 'burst'), hit_ring: visibleUntil('hit', 'ring'), hit_shards: visibleUntil('hit', 'shard'),
    splash_rings: visibleUntil('splash', 'splash'), splash_spray: visibleUntil('splash', 'spray'),
  };
  out.files['impact.json'] = r;
}
fs.writeFileSync(path.join(HERE, 'numbers_runtime.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));

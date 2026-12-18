/**
 * rigotty's runtime self-check for the SWOOB KENO rigs v2 on the REAL web-runtime core
 * (@esotericsoftware/spine-core 4.3.13, the core under spine-webgl / spine-canvas / spine-player 4.3). Not a verification.
 *
 *   SPINE_CORE=<...>/node_modules/@esotericsoftware/spine-core/dist/index.js node measure_v2.mjs
 *
 * What each number is (units: desktop = backdrop px of desktop-d14.png, phone = bastion px, impact = 1/100 cell):
 *  load      every json reads through SkeletonJson + AtlasAttachmentLoader(swoob_rig_v2.atlas), missing region = throw
 *  beats     bone poses sampled every 0.5 ms on a fresh skeleton: carriage travel along the carriage axis in % of L,
 *            barrel elevation change in degrees (+ = muzzle up on screen), attachment intervals per slot
 *  mouth     distance between the muzzle bones and the barrel plate's own mouth pixel carried by the barrel REGION
 *            (computeWorldVertices), every 0.5 ms of fire / fire_turbo: 0 = the flash is glued to the barrel
 *  V30       the game flow simulated end to end: cannon.js calls rig.fire() from a timer at fireAt - leadMs (+0..12 ms
 *            late); the WIRING scheduler queues {start S, clip, track}; the rAF tick does update(dt) -> start every
 *            queued clip with S <= now and trackTime = now - S -> apply. Max |pose - fresh clip at (now - S)| over every
 *            tick, bones (a,b,c,d,x,y) + slot attachment + slot alpha. Clocks 60/144/30 Hz and a jittered 8-33 ms clock
 *            with 5 % dropped 50 ms frames. Must-fail controls: S2 (no trackTime), S3 (trackTime set in the timer,
 *            before update), defaultMix 0.1, normal `fire` at the turbo spacing.
 *  V31/V32   as in round 1: impact identity across instances/history; every clip ends static with FX hidden
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath, pathToFileURL } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CORE = process.env.SPINE_CORE;
if (!CORE) { console.error('set SPINE_CORE to spine-core 4.3.x dist/index.js'); process.exit(2); }
const S = await import(pathToFileURL(CORE).href);
const atlasText = fs.readFileSync(path.join(HERE, 'swoob_rig_v2.atlas'), 'utf8');
const GEO = JSON.parse(fs.readFileSync(path.join(HERE, 'geometry_v2.json'), 'utf8'));

function loadData(file) {
  const atlas = new S.TextureAtlas(atlasText);
  const loader = new S.AtlasAttachmentLoader(atlas, false);
  return new S.SkeletonJson(loader).readSkeletonData(JSON.parse(fs.readFileSync(path.join(HERE, file), 'utf8')));
}
function snapshot(sk, bones, slots) {
  sk.updateWorldTransform(S.Physics.update);
  const v = [], att = [];
  for (const b of bones) { const p = sk.findBone(b).appliedPose; v.push(p.a, p.b, p.c, p.d, p.worldX, p.worldY); }
  for (const s of slots) { const p = sk.findSlot(s).appliedPose; att.push(p.attachment ? p.attachment.name : null); v.push(p.attachment ? p.color.a : 0); }
  return { v, att };
}
function diff(p, q) {
  let m = 0; for (let i = 0; i < p.v.length; i++) m = Math.max(m, Math.abs(p.v[i] - q.v[i]));
  return { m, att: p.att.some((a, i) => a !== q.att[i]) };
}
const refCache = new Map();
function refPose(data, anim, tau, bones, slots) {
  const sk = new S.Skeleton(data); sk.setupPose();
  const st = new S.AnimationState(new S.AnimationStateData(data));
  st.setAnimation(0, anim, false); st.update(tau); st.apply(sk);
  return snapshot(sk, bones, slots);
}
function freshSkel(data, anim, tau) {
  const sk = new S.Skeleton(data); sk.setupPose();
  const st = new S.AnimationState(new S.AnimationStateData(data));
  st.setAnimation(0, anim, false); st.update(tau); st.apply(sk); sk.updateWorldTransform(S.Physics.update);
  return sk;
}

// ------------------------------------------------------------------ beats + mouth (per cannon file)
const out = { runtime: '@esotericsoftware/spine-core 4.3.13', files: {} };
const md5 = s => crypto.createHash('md5').update(s).digest('hex').slice(0, 12);
const animHash = {};
const MOUTH_PLATE_PX = { bl: [205.4, 20.8], br: [12.8, 22.1], phone: [205.4, 20.8] };

function attIntervals(data, anim, slot, dur) {
  const iv = []; let cur, t0 = 0;
  for (let j = 0; j <= Math.round(dur * 2000) + 40; j++) {
    const t = j / 2000; const sk = freshSkel(data, anim, t);
    const p = sk.findSlot(slot).appliedPose; const n = p.attachment ? `${p.attachment.name}@a${p.color.a.toFixed(2)}` : null;
    const key = p.attachment ? p.attachment.name : null;
    if (key !== cur) { if (cur !== undefined) iv.push([cur, +(t0 * 1000).toFixed(1), +(t * 1000).toFixed(1)]); cur = key; t0 = t; }
  }
  iv.push([cur, +(t0 * 1000).toFixed(1), 'end']);
  return iv.filter(r => r[0] !== null);
}

function cannonBeats(kind, data, doc) {
  const g = GEO[kind];
  const L = g.L;
  const rest = freshSkel(data, 'fire', 0);
  const frame = rest.findBone('frame').appliedPose;
  const ux = frame.a / Math.hypot(frame.a, frame.c), uy = frame.c / Math.hypot(frame.a, frame.c);   // carriage axis (world, y-up)
  const car0 = rest.findBone('carriage').appliedPose;
  const mouthDir = sk => { const m = sk.findBone('mouth').appliedPose, t = sk.findBone('barrel').appliedPose;
    return Math.atan2(m.worldY - t.worldY, m.worldX - t.worldX) * 180 / Math.PI; };
  const dir0 = mouthDir(rest);
  const facingRight = Math.cos(dir0 * Math.PI / 180) > 0 ? 1 : -1;
  const series = (anim, dur) => {
    const s = [];
    for (let j = 0; j <= Math.round(dur * 2000); j++) {
      const t = j / 2000, sk = freshSkel(data, anim, t), c = sk.findBone('carriage').appliedPose;
      s.push({ t, pct: 100 * ((c.worldX - car0.worldX) * ux + (c.worldY - car0.worldY) * uy) / L,
               up: facingRight * (mouthDir(sk) - dir0) });
    }
    return s;
  };
  const beats = (anim, ant, dur) => {
    const s = series(anim, dur);
    const at = ms => s[Math.round((ant + ms / 1000) * 2000)];
    const peak = s.reduce((a, b) => (b.pct < a.pct ? b : a));
    const after = s.filter(x => x.t > peak.t);
    const over = after.reduce((a, b) => (b.pct > a.pct ? b : a));
    const settle = s.find(x => x.t > over.t && s.filter(y => y.t >= x.t).every(y => Math.abs(y.pct) < 0.01 && Math.abs(y.up) < 0.01));
    const kick = s.reduce((a, b) => (b.up > a.up ? b : a));
    return {
      anticipation_at_FIRE: { pct_L: +at(0).pct.toFixed(3), barrel_up_deg: +at(0).up.toFixed(3) },
      recoil_peak: { ms_from_FIRE: +((peak.t - ant) * 1000).toFixed(1), pct_L: +peak.pct.toFixed(3), plate_px: +(peak.pct * L / 100).toFixed(2) },
      kick_max: { ms_from_FIRE: +((kick.t - ant) * 1000).toFixed(1), barrel_up_deg: +kick.up.toFixed(3) },
      overshoot: { ms_from_FIRE: +((over.t - ant) * 1000).toFixed(1), pct_L: +over.pct.toFixed(3) },
      settle_static_ms_from_FIRE: settle ? +((settle.t - ant) * 1000).toFixed(1) : null,
      clip_start_ms_from_FIRE: -ant * 1000, clip_end_ms_from_FIRE: +((dur - ant) * 1000).toFixed(1),
    };
  };
  const r = {};
  r.fire = beats('fire', 0.06, data.findAnimation('fire').duration);
  r.fire_turbo = beats('fire_turbo', 0.04, data.findAnimation('fire_turbo').duration);
  r.fire_reduced_max_travel_pct_L = Math.max(...series('fire_reduced', 0.1).map(x => Math.abs(x.pct)));
  r.muzzle_a_attachments_ms_from_FIRE = attIntervals(data, 'muzzle_a', 'muzzle_a', data.findAnimation('muzzle_a').duration);
  r.fire_reduced_muzzle_ms_from_FIRE = attIntervals(data, 'fire_reduced', 'muzzle_a', 0.1);
  // muzzle alpha / scale samples on the 24 fps frame midpoints
  r.muzzle_a_alpha_scale_24fps_mid = [];
  for (let k = 0; k < 8; k++) { const t = (k + 0.5) / 24; const sk = freshSkel(data, 'muzzle_a', t); const sl = sk.findSlot('muzzle_a').appliedPose; const b = sk.findBone('muzzle_a').appliedPose;
    r.muzzle_a_alpha_scale_24fps_mid.push([+(t * 1000).toFixed(1), sl.attachment ? sl.attachment.name : null, +sl.color.a.toFixed(3), +Math.hypot(b.a, b.c).toFixed(4)]); }
  // mouth glue: the barrel REGION's world quad carries the plate's mouth pixel; compare with the muzzle bones
  const mp = MOUTH_PLATE_PX[kind];
  let worst = 0;
  for (const [anim, dur] of [['fire', 0.32], ['fire_turbo', 0.145]]) {
    for (let j = 0; j <= Math.round(dur * 2000); j++) {
      const sk = freshSkel(data, anim, j / 2000), slot = sk.findSlot('barrel'), att = slot.appliedPose.attachment;
      const w = new Float64Array(8); att.computeWorldVertices(slot, att.getOffsets(slot.appliedPose), w, 0, 2);
      // region vertex order: BL, UL, UR, BR of the image (v flipped): map plate px (x, y-down) bilinearly
      const W_ = att.width, H_ = att.height, u = mp[0] / W_, v = mp[1] / H_;
      const BL = [w[0], w[1]], UL = [w[2], w[3]], UR = [w[4], w[5]];
      const px = UL[0] + u * (UR[0] - UL[0]) + v * (BL[0] - UL[0]);
      const py = UL[1] + u * (UR[1] - UL[1]) + v * (BL[1] - UL[1]);
      for (const b of ['mouth', 'muzzle_a', 'muzzle_b']) { const bp = sk.findBone(b).appliedPose; worst = Math.max(worst, Math.hypot(bp.worldX - px, bp.worldY - py)); }
    }
  }
  r.mouth_bone_to_barrel_plate_mouth_px_max = +worst.toExponential(3);
  return r;
}

// ------------------------------------------------------------------ V30: the game flow with the WIRING scheduler
function clockTicks(kind, horizon, seed) {
  const ticks = [0]; let t = 0, rnd = seed;
  const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  const hz = { '60Hz': 60, '144Hz': 144, '30Hz': 30 }[kind];
  let k = 0;
  while (t < horizon) {
    if (hz) { k++; t = k / hz; }
    else { const dt = rand() < 0.05 ? 0.050 : 0.008 + 0.025 * rand(); t += dt; }
    ticks.push(t);
  }
  return ticks;
}
/** shots: [{fireAt, gun-local index n}], mode normal|turbo|reduced. order: 'wiring' | 'S2_no_tracktime' | 'S3_before_update' */
function simulateGame(data, shots, mode, clock, order = 'wiring', defaultMix = 0, seed = 11) {
  const sk = new S.Skeleton(data); sk.setupPose();
  const sd = new S.AnimationStateData(data); sd.defaultMix = defaultMix;
  const st = new S.AnimationState(sd);
  const LEAD = 0.060;
  const fireClip = { normal: 'fire', turbo: 'fire_turbo', reduced: 'fire_reduced' }[mode];
  const ANT = { normal: 0.060, turbo: 0.040, reduced: 0.0 }[mode];
  let rnd = seed; const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  // timer callbacks: rig.fire(...) at fireAt - LEAD, late by 0..12 ms
  const calls = shots.map(s => ({ at: s.fireAt - LEAD + 0.012 * rand(), shot: s })).sort((a, b) => a.at - b.at);
  const queue = [];
  const parts = mode === 'reduced'
    ? [{ name: 'gun', tracks: [0], bones: ['carriage', 'barrel', 'muzzle_a'], slots: ['muzzle_a'] }]
    : [{ name: 'gun', tracks: [0], bones: ['carriage', 'barrel'], slots: [] },
       { name: 'muzzle_a', tracks: [1], bones: ['muzzle_a'], slots: ['muzzle_a'] },
       { name: 'muzzle_b', tracks: [2], bones: ['muzzle_b'], slots: ['muzzle_b'] }];
  const active = {};
  const horizon = Math.max(...shots.map(s => s.fireAt)) + 0.6;
  const ticks = clockTicks(clock, horizon, seed);
  let now = ticks[0], worst = 0, attBad = 0, n = 0, truncated = 0;
  const shown = new Map();     // shot id -> set of muzzle attachment names displayed
  const lastStart = {};
  const start = (it, tNow, trackTime) => {
    const e = st.setAnimation(it.track, it.clip, false);
    if (trackTime !== null) e.trackTime = trackTime;
    const dur = data.findAnimation(it.clip).duration;
    if (lastStart[it.track] && it.S < lastStart[it.track].S + lastStart[it.track].dur - 1e-9) truncated++;
    lastStart[it.track] = { S: it.S, dur, clip: it.clip };
    for (const p of parts) if (p.tracks.includes(it.track)) active[p.name] = { clip: it.clip, S: it.S, id: it.id };
  };
  const enqueue = (c, callNow) => {
    const s = c.shot;
    const items = [{ S: s.fireAt - ANT, clip: fireClip, track: 0, id: s.id }];
    if (mode !== 'reduced') items.push({ S: s.fireAt, clip: s.n % 2 ? 'muzzle_b' : 'muzzle_a', track: 1 + (s.n % 2), id: s.id });
    for (const it of items) {
      if (order === 'S3_before_update') start(it, callNow, callNow - it.S);        // started in the timer: next update adds dt
      else queue.push(it);
    }
  };
  for (let i = 1; i < ticks.length; i++) {
    const t = ticks[i];
    // timers that fired since the last frame (JS runs them between frames)
    while (calls.length && calls[0].at <= t) { const c = calls.shift(); enqueue(c, c.at); }
    st.update(t - now); now = t;                                                     // 1. update(dt)
    for (let q = 0; q < queue.length;) {                                              // 2. start due clips
      const it = queue[q];
      if (order === 'S2_no_tracktime' ? true : it.S <= now + 1e-12) { start(it, now, order === 'S2_no_tracktime' ? null : now - it.S); queue.splice(q, 1); }
      else q++;
    }
    st.apply(sk);                                                                     // 3. apply (then draw)
    // reference: a FRESH skeleton with every track's latest clip at its ideal local time (now - intended start S).
    // The muzzle bones are children of the recoiling barrel, so the tracks must be composed, not compared alone.
    const act = Object.values(active);
    if (act.length) {
      const rs = new S.Skeleton(data); rs.setupPose();
      const rst = new S.AnimationState(new S.AnimationStateData(data));
      for (const [trk, a] of Object.entries(lastStart)) {
        const tau = now - a.S; if (tau < 0) continue;
        const e = rst.setAnimation(+trk, a.clip, false); e.trackTime = tau;
      }
      rst.apply(rs);
      const B = ['frame', 'carriage', 'barrel', 'mouth', 'muzzle_a', 'muzzle_b'], SL = ['muzzle_a', 'muzzle_b'];
      const got = snapshot(sk, B, SL), ref = snapshot(rs, B, SL);
      const d = diff(got, ref); worst = Math.max(worst, d.m); n++; if (d.att) attBad++;
      for (const p of parts) {
        const a = active[p.name]; if (!a || !p.name.startsWith('muzzle')) continue;
        const nm = got.att[SL.indexOf(p.name)];
        if (nm) { if (!shown.has(a.id)) shown.set(a.id, new Set()); shown.get(a.id).add(nm); }
      }
    }
  }
  const missing = mode === 'reduced' ? 0 : shots.filter(s => (shown.get(s.id)?.size || 0) < 3).length;
  return { maxDeviation_units: +worst.toExponential(3), attachmentMismatches: attBad, truncatedClips: truncated, ticksCompared: n,
           shots: shots.length, shots_missing_a_muzzle_frame_on_screen: missing };
}
function round(pattern, step, first) {   // pattern: indices of shots (0..9) this gun fires; n counts this gun's shots
  return pattern.map((k, n) => ({ fireAt: first + k * step, n, id: k }));
}

const CANNONS = ['bl', 'br', 'phone'];
for (const kind of CANNONS) {
  const file = `cannon_${kind}.json`;
  const doc = JSON.parse(fs.readFileSync(path.join(HERE, file), 'utf8'));
  animHash[kind] = md5(JSON.stringify(doc.animations));
  const data = loadData(file);
  const r = { load: 'ok', durations_s: Object.fromEntries(data.animations.map(a => [a.name, +a.duration.toFixed(4)])),
              frames_at_30fps: Object.fromEntries(data.animations.map(a => [a.name, Math.round(a.duration * 30)])) };
  Object.assign(r, cannonBeats(kind, data, doc));
  if (kind === 'bl' || kind === 'phone') {
    const rounds = {
      normal_all10_same_gun: ['normal', round([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0.34, 0.5)],
      normal_sparse_0_3_4_8: ['normal', round([0, 3, 4, 8], 0.34, 0.5)],
      turbo_all10_same_gun: ['turbo', round([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0.15, 0.5)],
      turbo_sparse_1_2_5_6_7: ['turbo', round([1, 2, 5, 6, 7], 0.15, 0.5)],
      reduced_turbo_all10: ['reduced', round([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0.15, 0.5)],
    };
    r.V30 = {};
    for (const [k, [mode, shots]] of Object.entries(rounds)) {
      r.V30[k] = {};
      for (const clock of ['60Hz', '144Hz', '30Hz', 'jitter']) r.V30[k][clock] = simulateGame(data, shots, mode, clock);
    }
    r.V30_controls_must_fail = {
      S2_start_in_tick_without_trackTime_turbo_jitter: simulateGame(data, rounds.turbo_all10_same_gun[1], 'turbo', 'jitter', 'S2_no_tracktime'),
      S3_trackTime_set_in_timer_before_update_turbo_60Hz: simulateGame(data, rounds.turbo_all10_same_gun[1], 'turbo', '60Hz', 'S3_before_update'),
      S3_trackTime_set_in_timer_before_update_normal_jitter: simulateGame(data, rounds.normal_all10_same_gun[1], 'normal', 'jitter', 'S3_before_update'),
      defaultMix_0_1_normal_60Hz: simulateGame(data, rounds.normal_all10_same_gun[1], 'normal', '60Hz', 'wiring', 0.1),
      normal_fire_at_turbo_spacing_60Hz: (() => { const s = round([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0.15, 0.5); return simulateGame(data, s, 'normal', '60Hz'); })(),
    };
  }
  // V32
  const allBones = ['frame', 'carriage', 'barrel', 'mouth', 'muzzle_a', 'muzzle_b'];
  const allSlots = ['muzzle_a', 'muzzle_b'];
  const setup = (() => { const sk = new S.Skeleton(data); sk.setupPose(); return snapshot(sk, ['carriage', 'barrel'], []); })();
  r.V32 = {};
  for (const a of data.animations) {
    const end = refPose(data, a.name, a.duration, allBones, allSlots), later = refPose(data, a.name, a.duration + 0.5, allBones, allSlots);
    const gun = refPose(data, a.name, a.duration, ['carriage', 'barrel'], []);
    const d = diff(end, later);
    r.V32[a.name] = { static_after_end: d.m === 0 && !d.att, gun_at_setup_at_end: diff(gun, setup).m < 1e-9,
                      fx_hidden_at_end: end.att.every(x => x === null) };
  }
  out.files[file] = r;
}
out.animation_blocks_identical_bl_br_phone = new Set(Object.values(animHash)).size === 1;
out.animation_block_md5 = animHash;

// ------------------------------------------------------------------ impact
{
  const data = loadData('impact.json');
  const r = { load: 'ok', durations_s: Object.fromEntries(data.animations.map(a => [a.name, +a.duration.toFixed(4)])) };
  const bones = ['splash', 'spray', 'fire'], slots = ['splash', 'spray', 'fire', 'core'];
  r.hit_fire_ms = attIntervals(data, 'hit', 'fire', 0.25);
  r.hit_core_ms = attIntervals(data, 'hit', 'core', 0.25);
  r.hit_scale_alpha_24fps_mid = [];
  for (let k = 0; k < 7; k++) { const t = (k + 0.5) / 24, sk = freshSkel(data, 'hit', t), b = sk.findBone('fire').appliedPose, sl = sk.findSlot('fire').appliedPose;
    r.hit_scale_alpha_24fps_mid.push([+(t * 1000).toFixed(1), sl.attachment ? sl.attachment.name : null, +Math.hypot(b.a, b.c).toFixed(3), +sl.color.a.toFixed(3)]); }
  r.hit_attachment_diameter_cells_at_scale_1 = (() => { const a = data.defaultSkin.getAttachment(data.findSlot('fire').index, 'fire_hit_1'); return +(a.width * a.scaleX / 100).toFixed(4); })();
  r.splash_ms = attIntervals(data, 'splash', 'splash', 0.3);
  // V31: one cell instance over its life (pool reuse) + two instances started at different landing times
  const sim = (events, clock, horizon) => {
    const sk = new S.Skeleton(data); sk.setupPose(); const st = new S.AnimationState(new S.AnimationStateData(data));
    const ticks = clockTicks(clock, horizon, 5); let now = 0, worst = 0, bad = 0, active = null; const ev = [...events];
    for (let i = 1; i < ticks.length; i++) { const t = ticks[i]; st.update(t - now); now = t;
      while (ev.length && ev[0].t <= now) { const e = ev.shift(); const en = st.setAnimation(0, e.anim, false); en.trackTime = now - e.t; active = e; }
      st.apply(sk);
      if (active) { const d = diff(snapshot(sk, bones, slots), refPose(data, active.anim, now - active.t, bones, slots)); worst = Math.max(worst, d.m); if (d.att) bad++; } }
    return { maxDeviation: +worst.toExponential(3), attachmentMismatches: bad };
  };
  const reuse = [{ t: 0.4, anim: 'hit' }, { t: 3.0, anim: 'splash' }, { t: 6.0, anim: 'hit' }];
  r.V31 = { reuse_hit_splash_hit: {}, hit1_at_0_38_vs_hit10_at_3_44: {} };
  for (const c of ['60Hz', '144Hz', '30Hz', 'jitter']) r.V31.reuse_hit_splash_hit[c] = sim(reuse, c, 7);
  for (const c of ['60Hz', 'jitter']) { r.V31.hit1_at_0_38_vs_hit10_at_3_44[c] = { hit1: sim([{ t: 0.38, anim: 'hit' }], c, 1), hit10: sim([{ t: 3.44, anim: 'hit' }], c, 4) }; }
  r.V31.inputs = 'the impact rig has one skin, 0 events, 0 constraints and no parameter: its only inputs are (animation name, start time)';
  r.V32 = {};
  for (const a of data.animations) { const end = refPose(data, a.name, a.duration, bones, slots), later = refPose(data, a.name, a.duration + 0.5, bones, slots), d = diff(end, later);
    r.V32[a.name] = { static_after_end: d.m === 0 && !d.att, fx_hidden_at_end: end.att.every(x => x === null) }; }
  out.files['impact.json'] = r;
}
fs.writeFileSync(path.join(HERE, 'numbers_v2_runtime.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, (k, v) => (k === 'V30' ? Object.fromEntries(Object.entries(v).map(([a, b]) => [a, Object.fromEntries(Object.entries(b).map(([c, d]) => [c, `${d.maxDeviation_units}|att${d.attachmentMismatches}|cut${d.truncatedClips}|miss${d.shots_missing_a_muzzle_frame_on_screen}`]))])) : v), 1));

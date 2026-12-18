/**
 * gateotty v2: dump world quads (spine-core 4.3.13 poses) for my own python rasteriser.
 * One fresh instance per sample time; every track set to its local time directly (ideal schedule, V30 proves runtime == ideal).
 * Writes verify/quads/<seq>.json. Never touches the rig.
 */
import fs from 'fs';
import path from 'path';
import { S, HERE, loadData, makeInstance, regionQuads } from './lib3.mjs';
const OUT = path.join(HERE, 'quads'); fs.mkdirSync(OUT, { recursive: true });
const grid = (endMs, fps) => { const t = []; for (let i = 0; i * 1000 / fps <= endMs + 1e-6; i++) t.push(+(i * 1000 / fps).toFixed(4)); return t; };
function seq(name, file, tracks, times) {
  const data = loadData(file); const frames = [];
  for (const t of times) {
    const { sk, st } = makeInstance(data);
    for (const tr of tracks) if (t >= tr.T) { const e = st.setAnimation(tr.track, tr.anim, false); e.trackTime = (t - tr.T) / 1000; }
    st.apply(sk); sk.updateWorldTransform(S.Physics.update);
    const bones = {}; for (const b of ['carriage', 'barrel', 'mouth']) { const bb = sk.findBone(b); if (bb) { const p = bb.appliedPose; bones[b] = [p.a, p.b, p.c, p.d, p.worldX, p.worldY]; } }
    frames.push({ t, quads: regionQuads(sk, s => s === 'bounds_anchor'), bones });
  }
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(frames));
}
for (const g of ['bl', 'br', 'phone']) {
  const f = `cannon_${g}.json`;
  seq(`rest_${g}`, f, [], [0]);
  // clip times from clip start; FIRE = +60 normal, +40 turbo
  seq(`normal_${g}`, f, [{ track: 0, anim: 'fire', T: 0 }, { track: 1, anim: 'muzzle_a', T: 60 }], grid(420, 120));
  seq(`turbo_${g}`, f, [{ track: 0, anim: 'fire_turbo', T: 0 }, { track: 1, anim: 'muzzle_a', T: 40 }], grid(400, 120));
  // turbo round: two shots, 150 ms apart, round-robin muzzles (2nd shot starts while 1st smoke lives)
  seq(`turbo2_${g}`, f, [{ track: 0, anim: 'fire_turbo', T: 0 }, { track: 1, anim: 'muzzle_a', T: 40 }, { track: 0, anim: 'fire_turbo', T: 150 }, { track: 2, anim: 'muzzle_b', T: 190 }], grid(560, 120));
}
const t24 = [0, 1, 2, 3, 4, 5, 6].map(k => (k + 0.5) * 1000 / 24).concat([292.5]);
seq('hit24', 'impact.json', [{ track: 0, anim: 'hit', T: 0 }], t24);
seq('hit120', 'impact.json', [{ track: 0, anim: 'hit', T: 0 }], grid(320, 120));
seq('splash120', 'impact.json', [{ track: 0, anim: 'splash', T: 0 }], grid(320, 120));
console.error('quads written');

/**
 * gateotty isolation renders (own rasteriser over spine-core 4.3.13 poses; fixed camera, no bounds centring).
 * Output: verify/r/<seq>/<layer>_<ms*10>.png (transparent) — never touches the rig.
 */
import fs from 'fs';
import path from 'path';
import { S, HERE, RIG, loadData, makeInstance, regionQuads, drawQuads, createCanvas } from './lib_rig.mjs';

const OUT = path.join(HERE, 'r');
const FPS = 120;
const times = (endMs) => { const t = []; for (let i = 0; i * 1000 / FPS <= endMs + 1e-6; i++) t.push(i * 1000 / FPS); return t; };
const layerSets = {
  cannon: { all: () => false, gun: s => s !== 'gun', muzzle: s => s !== 'muzzle', puff: s => !s.startsWith('puff') },
  impact: { all: () => false, burst: s => !s.startsWith('burst'), ring: s => s !== 'ring', shards: s => !s.startsWith('shard'), splash: s => s !== 'splash', spray: s => s !== 'spray' },
};
async function renderSeq(name, file, tracks, endMs, view, W, H, layers) {
  const data = loadData(file); const dir = path.join(OUT, name); fs.mkdirSync(dir, { recursive: true });
  for (const t of times(endMs)) {
    const { sk, st } = makeInstance(data);
    for (const tr of tracks) if (t >= tr.T) { const e = st.setAnimation(tr.track, tr.anim, false); e.trackTime = (t - tr.T) / 1000; }
    st.apply(sk); sk.updateWorldTransform(S.Physics.update);
    for (const [ln, skip] of Object.entries(layers)) {
      const cv = createCanvas(W, H); const ctx = cv.getContext('2d');
      await drawQuads(ctx, regionQuads(sk, skip), view);
      fs.writeFileSync(path.join(dir, `${ln}_${String(Math.round(t * 10)).padStart(5, '0')}.png`), cv.toBuffer('image/png'));
    }
  }
}
const geo = {};
for (const c of ['tl', 'tr', 'bl', 'br', 'left', 'right']) {
  const d = JSON.parse(fs.readFileSync(path.join(RIG, `cannon_${c}.json`), 'utf8'));
  const L = Math.abs(d.bones[0].scaleX) * 100; const R = Math.ceil(1.4 * L);
  geo[c] = { L, R };
  const view = [1, 0, 0, -1, R, R];
  await renderSeq(`fire_${c}`, `cannon_${c}.json`, [{ track: 0, anim: 'fire', T: 0 }, { track: 1, anim: 'puff_a', T: 60 }], 520, view, 2 * R, 2 * R, layerSets.cannon);
  await renderSeq(`turbo_${c}`, `cannon_${c}.json`, [{ track: 0, anim: 'fire_turbo', T: 0 }, { track: 1, anim: 'puff_a', T: 40 }], 500, view, 2 * R, 2 * R, { all: () => false, gun: s => s !== 'gun' });
  console.error('cannon', c);
}
// impact at analysis resolution: cell width 400 px, canvas 2 cells
{
  const Wc = 400, s = Wc / 100, C = Wc;
  const view = [s, 0, 0, -s, C, C];
  await renderSeq('hit_400', 'impact.json', [{ track: 0, anim: 'hit', T: 0 }], 320, view, 2 * C, 2 * C, layerSets.impact);
  await renderSeq('splash_400', 'impact.json', [{ track: 0, anim: 'splash', T: 0 }], 320, view, 2 * C, 2 * C, layerSets.impact);
}
fs.writeFileSync(path.join(OUT, 'geo.json'), JSON.stringify(geo));
console.error('done');

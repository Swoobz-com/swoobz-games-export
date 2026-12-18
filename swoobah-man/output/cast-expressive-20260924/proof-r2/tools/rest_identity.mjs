// Wiring check: the SETUP pose of the round-2 thief (hood-notip + separate hood-tip slot + patched side cloak-L) against the SETUP pose of
// proof-v1's thief (one hood mesh with the painted tip), per view, at 12 px per game px. Expected: front/back byte-identical; side differs only
// where plateotty patched the cloak (the teardrop ghost under the near stub) and within the tip's feathered overlap.
// usage: node rest_identity.mjs <scratch>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const H = path.dirname(fileURLToPath(import.meta.url)), PROOF = path.dirname(H), V1 = path.resolve(PROOF, '../proof-v1');
globalThis.__R4_SINGLE_PASS_ALL = true;
const lib = await import('./renderer-r4-thief.mjs');
const SS = 12, W = 84 * SS, Hh = 86 * SS, RX = 42 * SS, RY = 74 * SS, unit = SS * 45 / 55;
async function rest(dir, name) {
  const file = path.join(dir, 'rigs/thief', name);
  const L = await lib.loadSkeleton({ doc: JSON.parse(fs.readFileSync(file, 'utf8')), file, imagesDir: path.join(dir, 'rigs/thief/images') });
  const out = {};
  for (const skin of ['front', 'side', 'back']) {
    const sk = lib.pose(L, { skin }, 0);
    const c = lib.createCanvas(W, Hh), x = c.getContext('2d'); x.translate(RX, RY); x.scale(unit, -unit); lib.drawSkeleton(x, L, sk);
    out[skin] = c.getContext('2d').getImageData(0, 0, W, Hh).data;
    fs.writeFileSync(path.join(process.argv[2], `rest_${path.basename(dir)}_${skin}.png`), c.toBuffer('image/png'));
  }
  return out;
}
const a = await rest(V1, 'thief-structure.json'), b = await rest(PROOF, 'thief-structure.json');
const res = {};
for (const skin of ['front', 'side', 'back']) {
  let n = 0, nA = 0, mx = 0;
  for (let i = 0; i < a[skin].length; i += 4) {
    let d = 0; for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(a[skin][i + c] - b[skin][i + c]));
    if (d > 8) n++; if (Math.abs(a[skin][i + 3] - b[skin][i + 3]) > 25) nA++; mx = Math.max(mx, d);
  }
  res[skin] = { px_rgba_diff_gt8_game_px2: +(n / SS / SS).toFixed(2), px_alpha_diff_gt25_game_px2: +(nA / SS / SS).toFixed(2), max_abs: mx };
}
fs.writeFileSync(path.join(PROOF, 'build/rest-identity-v1-vs-r2.json'), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));

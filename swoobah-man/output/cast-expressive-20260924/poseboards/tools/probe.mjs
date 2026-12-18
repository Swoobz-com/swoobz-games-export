// Read-only probe: render named (anim, skin) pairs of any thief-shaped json with the thief renderer at 16 px/game px.
// usage: node probe.mjs <json> <imagesDir> <outDir> anim:skin [anim:skin ...]
import fs from 'node:fs'; import path from 'node:path';
globalThis.__R4_SINGLE_PASS_ALL = true;
const lib = await import('./renderer-r4-thief.mjs');
const [json, imagesDir, out, ...pairs] = process.argv.slice(2);
const doc = JSON.parse(fs.readFileSync(json, 'utf8'));
const loaded = await lib.loadSkeleton({ doc, file: json, imagesDir });
fs.mkdirSync(out, { recursive: true });
const SS = 16, unit = SS * 45 / 55;
for (const p of pairs) {
  const [anim, skin] = p.split(':');
  const sk = lib.pose(loaded, anim === 'setup' ? { skin } : { skin, animation: anim }, 0);
  const c = lib.createCanvas(56 * SS, 58 * SS), x = c.getContext('2d');
  x.translate(28 * SS, 54 * SS); x.scale(unit, -unit); lib.drawSkeleton(x, loaded, sk);
  fs.writeFileSync(path.join(out, `${anim}__${skin}.png`), c.toBuffer('image/png'));
}
console.log('probe', pairs.length);

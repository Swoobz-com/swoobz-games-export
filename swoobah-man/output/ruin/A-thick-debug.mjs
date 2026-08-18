import { pathToFileURL } from 'node:url';
const src = process.argv[2];
const minT = Number(process.argv[3] || 8);
const mod = await import(pathToFileURL(src).href);
const { W, H, LAYOUT } = mod.default;
const solid = (c, r) => !(r >= 0 && r < H && c >= 0 && c < W) || LAYOUT[r][c] === '#' || LAYOUT[r][c] === '~';
const thickness = (c, r) => {
  let hw = 1, vw = 1;
  for (let x = c - 1; !solid(x, r); x--) hw++;
  for (let x = c + 1; !solid(x, r); x++) hw++;
  for (let y = r - 1; !solid(c, y); y--) vw++;
  for (let y = r + 1; !solid(c, y); y++) vw++;
  return Math.min(hw, vw);
};
const hits = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
  if (solid(c, r)) continue;
  const t = thickness(c, r);
  if (t >= minT) hits.push([c, r, t]);
}
console.log('tiles with thickness >=', minT, ':', hits.length);
console.log(hits);

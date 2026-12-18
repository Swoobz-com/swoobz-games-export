// v3dims.mjs: line 1/e. For every <dir>/_img/<tier>/<n>.webp compare its pixel size with <dir>/<n>.png (IHDR vs VP8/VP8L/VP8X header). node v3dims.mjs <root>
import fs from 'node:fs'; import path from 'node:path';
const root = process.argv[2]; const stat = {};
function pngSize(b) { return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20); }
function webpSize(b) {
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') return 'notwebp';
  const t = b.toString('latin1', 12, 16);
  if (t === 'VP8X') return (1 + b.readUIntLE(24, 3)) + 'x' + (1 + b.readUIntLE(27, 3));
  if (t === 'VP8L') { const v = b.readUInt32LE(21); return (1 + (v & 0x3fff)) + 'x' + (1 + ((v >> 14) & 0x3fff)); }
  if (t === 'VP8 ') return (b.readUInt16LE(26) & 0x3fff) + 'x' + (b.readUInt16LE(28) & 0x3fff);
  return 'unk:' + t;
}
const dims = JSON.parse(fs.readFileSync(path.join(root, 'assets/_img/sd-dims.json'), 'utf8'));
const bad = [], miss = [];
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'output') continue;
    const p = d + '/' + e.name;
    if (e.isDirectory()) { walk(p); continue; }
    const m = p.match(/^(.*)[/]_img[/]([^/]+)[/]([^/]+)[.]webp$/); if (!m) continue;
    const [, dir, tier, name] = m; const png = dir + '/' + name + '.png'; stat[tier] = (stat[tier] || 0) + 1;
    if (!fs.existsSync(png)) { miss.push(p); continue; }
    const ws = webpSize(fs.readFileSync(p)), ps = pngSize(fs.readFileSync(png));
    if (tier.startsWith('sd')) {
      const key = path.relative(root, png).split(path.sep).join('/'); const dd = dims[key];
      if (!dd || dd[0] + 'x' + dd[1] !== ps) bad.push(['sd-dims', key, dd, ps]);
    } else if (ws !== ps) bad.push([tier, p, ws, ps]);
  }
}
walk(root); console.log(JSON.stringify({ files: stat, mismatchOrNoPng: bad.length, missingPng: miss.length }));
for (const b of bad.slice(0, 10)) console.log(JSON.stringify(b));
for (const b of miss.slice(0, 5)) console.log('NO PNG', b);

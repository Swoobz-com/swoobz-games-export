// r3dims.mjs (load weight r3, 2026-11-14): the BUILD-TIME size proof the loader relies on. SwoobahImgTier hands a
// full-resolution tier file (ship, webp90/80/70) to the game in place of its PNG with no runtime size check, so every such
// file must have exactly its PNG's pixel size. Reads headers only (PNG IHDR; WebP VP8 / VP8L / VP8X), decodes nothing.
// sd tiers (sd90, sd80) are half size by design: their PNG size must be in assets/_img/sd-dims.json (the size the loader
// scales them back up to) and the file must be half of it (+-1 px); the one exception is the encoder's own rule for grey
// masks (r1/tools/lwencode.py:9: mode L is lossless at FULL resolution in every tier, sd included): a grey PNG (colour type
// 0 or 4) must then be exactly full size.
// Exit 1 on any mismatch, unreadable header, or tier file without its PNG.  usage: node r3dims.mjs <worktree> [--tiers=ship,webp90,...]
import fs from 'node:fs'; import path from 'node:path';
const W = process.argv[2];
const TIERS = ((process.argv.find((a) => a.startsWith('--tiers=')) || '--tiers=ship,webp90,webp80,webp70,sd90,sd80').slice(8)).split(',');
const SD = new Set(['sd90', 'sd80']);
const dims = JSON.parse(fs.readFileSync(path.join(W, 'assets/_img/sd-dims.json'), 'utf8'));
function pngSize(f) {
  const b = fs.readFileSync(f);
  if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47 || b.toString('ascii', 12, 16) !== 'IHDR') throw new Error('not a PNG');
  return [b.readUInt32BE(16), b.readUInt32BE(20), b[25]];
}
function webpSize(f) {
  const b = fs.readFileSync(f);
  if (b.length < 30 || b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') throw new Error('not a WebP');
  const tag = b.toString('ascii', 12, 16), d = 20;
  if (tag === 'VP8 ') { if (b[d + 3] !== 0x9d || b[d + 4] !== 0x01 || b[d + 5] !== 0x2a) throw new Error('VP8 start code'); return [b.readUInt16LE(d + 6) & 0x3fff, b.readUInt16LE(d + 8) & 0x3fff]; }
  if (tag === 'VP8L') { if (b[d] !== 0x2f) throw new Error('VP8L signature'); const v = b.readUInt32LE(d + 1); return [(v & 0x3fff) + 1, ((v >>> 14) & 0x3fff) + 1]; }
  if (tag === 'VP8X') return [(b.readUIntLE(d + 4, 3)) + 1, (b.readUIntLE(d + 7, 3)) + 1];
  throw new Error('unknown chunk ' + JSON.stringify(tag));
}
const found = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === '_img') { for (const t of TIERS) { const td = path.join(p, t); if (fs.existsSync(td)) for (const f of fs.readdirSync(td)) if (f.endsWith('.webp')) found.push({ tier: t, webp: path.join(td, f), png: path.join(dir, f.slice(0, -5) + '.png') }); } }
      else walk(p);
    }
  }
})(W);
const per = {}; let bad = 0; const lines = [];
for (const x of found) {
  const rel = path.relative(W, x.png).split(path.sep).join('/');
  per[x.tier] = per[x.tier] || { files: 0, ok: 0, bad: 0, greyFull: 0 };
  per[x.tier].files++;
  let msg = null;
  try {
    if (!fs.existsSync(x.png)) throw new Error('no PNG beside it');
    const P = pngSize(x.png), Q = webpSize(x.webp);
    if (SD.has(x.tier)) {
      const want = dims[rel];
      if (!want) msg = 'not in sd-dims.json';
      else if (want[0] !== P[0] || want[1] !== P[1]) msg = 'sd-dims ' + want.join('x') + ' != PNG ' + P.join('x');
      else if (P[2] === 0 || P[2] === 4) { if (Q[0] !== P[0] || Q[1] !== P[1]) msg = 'grey mask webp ' + Q.join('x') + ' != PNG ' + P[0] + 'x' + P[1]; else per[x.tier].greyFull++; }
      else if (Math.abs(Q[0] - P[0] / 2) > 1 || Math.abs(Q[1] - P[1] / 2) > 1) msg = 'webp ' + Q.join('x') + ' is not half of ' + P[0] + 'x' + P[1];
    } else if (Q[0] !== P[0] || Q[1] !== P[1]) msg = 'webp ' + Q.join('x') + ' != PNG ' + P[0] + 'x' + P[1];
  } catch (e) { msg = e.message; }
  if (msg) { bad++; per[x.tier].bad++; lines.push('MISMATCH ' + x.tier + ' ' + rel + ': ' + msg); } else per[x.tier].ok++;
}
for (const l of lines) console.log(l);
for (const t of TIERS) console.log((per[t] ? `${t.padEnd(7)} files ${per[t].files}  same size ${per[t].ok}  mismatch ${per[t].bad}` : `${t.padEnd(7)} no files`) + (SD.has(t) ? '  (half size vs sd-dims.json; ' + (per[t] ? per[t].greyFull : 0) + ' grey masks full size by the encoder rule)' : '  (full size vs PNG)'));
console.log(bad ? 'FAIL ' + bad + ' mismatch(es)' : 'PASS: every tier file has its PNG\'s size (' + found.length + ' files)');
process.exit(bad ? 1 : 0);

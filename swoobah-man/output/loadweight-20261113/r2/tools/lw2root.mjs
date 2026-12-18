// lw2root.mjs - r2 gate root (2026-11-14). The worktree is a sparse checkout without characterpacman/route-xl-tim-57x29.json,
// so the gates run from a scratch root: junctions into the worktree (assets, docs, tools, js, output/font, output/rope-preview),
// copies of boardxl.html + serve.mjs + the two plate PNGs, the route json from the main folder, and - new in r2 - a junction
// characterpacman/_img -> the worktree's, so the plate's tier copies (ship) are served like every other image.
// Creates only; never deletes. usage: node lw2root.mjs <root>
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const W = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man';
const M = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const R = process.argv[2];
if (!R) throw new Error('usage: node lw2root.mjs <root> [<alternative characterpacman/_img dir, for a plate A/B>]');
const PLATE_IMG = process.argv[3] || path.join(W, 'characterpacman', '_img');
const md5 = (f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
const junction = (from, to) => { if (!fs.existsSync(to)) fs.symlinkSync(from, to, 'junction'); };
fs.mkdirSync(path.join(R, 'output'), { recursive: true });
fs.mkdirSync(path.join(R, 'characterpacman'), { recursive: true });
for (const d of ['assets', 'docs', 'tools', 'js']) junction(path.join(W, d), path.join(R, d));
for (const d of ['font', 'rope-preview']) junction(path.join(W, 'output', d), path.join(R, 'output', d));
junction(PLATE_IMG, path.join(R, 'characterpacman', '_img'));
const copies = [[path.join(W, 'boardxl.html'), path.join(R, 'boardxl.html')], [path.join(W, 'serve.mjs'), path.join(R, 'serve.mjs')],
  [path.join(W, 'characterpacman', 'board-plate-XL.png'), path.join(R, 'characterpacman', 'board-plate-XL.png')],
  [path.join(W, 'characterpacman', 'board-plate-XL-ungraded.png'), path.join(R, 'characterpacman', 'board-plate-XL-ungraded.png')],
  [path.join(M, 'characterpacman', 'route-xl-tim-57x29.json'), path.join(R, 'characterpacman', 'route-xl-tim-57x29.json')]];
for (const [a, b] of copies) { if (!fs.existsSync(b)) fs.copyFileSync(a, b); if (md5(a) !== md5(b)) throw new Error('copy differs: ' + b); }
console.log('root ready', R);

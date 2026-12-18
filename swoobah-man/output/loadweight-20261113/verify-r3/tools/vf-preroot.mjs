// vf-preroot.mjs (verotty, 2026-11-14): scratch root with the PRE-ROUND-1 loader files. Creates only, never deletes.
// js/ is a real copy of the worktree js/ with the three *.pre-r1.* files swapped in; everything else mirrors lw2root.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const W = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man';
const M = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const R1 = M + '/output/loadweight-20261113/r1';
const R = process.argv[2]; if (!R) throw new Error('usage: node vf-preroot.mjs <root>');
const md5 = (f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
fs.mkdirSync(R + '/characterpacman', { recursive: true }); fs.mkdirSync(R + '/output', { recursive: true });
if (!fs.existsSync(R + '/js')) fs.cpSync(W + '/js', R + '/js', { recursive: true });
for (const [pre, dst] of [['boardxl.pre-r1.js', 'boardxl.js'], ['xlplay.pre-r1.js', 'xlplay.js'], ['envworld.pre-r1.js', 'envworld.js']]) fs.copyFileSync(R1 + '/' + pre, R + '/js/' + dst);
const junction = (from, to) => { if (!fs.existsSync(to)) fs.symlinkSync(from, to, 'junction'); };
for (const d of ['assets', 'docs', 'tools']) junction(W + '/' + d, R + '/' + d);
for (const d of ['font', 'rope-preview']) junction(W + '/output/' + d, R + '/output/' + d);
for (const [a, b] of [[W + '/boardxl.html', R + '/boardxl.html'], [W + '/serve.mjs', R + '/serve.mjs'], [W + '/characterpacman/board-plate-XL.png', R + '/characterpacman/board-plate-XL.png'], [W + '/characterpacman/board-plate-XL-ungraded.png', R + '/characterpacman/board-plate-XL-ungraded.png'], [M + '/characterpacman/route-xl-tim-57x29.json', R + '/characterpacman/route-xl-tim-57x29.json']]) { if (!fs.existsSync(b)) fs.copyFileSync(a, b); if (md5(a) !== md5(b)) throw new Error('copy differs ' + b); }
for (const f of ['boardxl.js', 'xlplay.js', 'envworld.js']) console.log(md5(R + '/js/' + f), f);

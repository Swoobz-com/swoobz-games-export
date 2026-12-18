// vf-plateroot.mjs (verotty): scratch root = shipped build, but characterpacman/_img/ship/board-plate-XL.webp is a variant from vf/plates.
// usage: node vf-plateroot.mjs <root> <variant.webp>. Creates only, never deletes.
import fs from 'node:fs'; import path from 'node:path';
const W = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man';
const [R, V] = process.argv.slice(2); if (!R || !V) throw new Error('usage: node vf-plateroot.mjs <root> <variant.webp>');
fs.mkdirSync(R + '/characterpacman/_img/ship', { recursive: true }); fs.mkdirSync(R + '/output', { recursive: true });
const junction = (from, to) => { if (!fs.existsSync(to)) fs.symlinkSync(from, to, 'junction'); };
for (const d of ['assets', 'docs', 'tools', 'js']) junction(W + '/' + d, R + '/' + d);
for (const d of ['font', 'rope-preview']) junction(W + '/output/' + d, R + '/output/' + d);
for (const f of ['boardxl.html', 'serve.mjs']) if (!fs.existsSync(R + '/' + f)) fs.copyFileSync(W + '/' + f, R + '/' + f);
const M = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
for (const f of ['board-plate-XL.png', 'board-plate-XL-ungraded.png', 'route-xl-tim-57x29.json']) if (!fs.existsSync(R + '/characterpacman/' + f)) fs.copyFileSync((fs.existsSync(W + '/characterpacman/' + f) ? W : M) + '/characterpacman/' + f, R + '/characterpacman/' + f);
fs.copyFileSync(V, R + '/characterpacman/_img/ship/board-plate-XL.webp');
console.log('root', R, 'plate', fs.statSync(R + '/characterpacman/_img/ship/board-plate-XL.webp').size);

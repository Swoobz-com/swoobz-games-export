/* Inline the board images + mapspec into the editor template.
 * Run from the swoobah-man root: node tools/mapeditor/build.mjs */
import { readFileSync, writeFileSync } from 'node:fs';

const DIR = 'tools/mapeditor/';
const frames = JSON.parse(readFileSync('output/boardxl/preview/frames.json', 'utf8'));
const mapspec = JSON.parse(readFileSync('characterpacman/mapspec-xl.json', 'utf8'));
/* Tim's authored board: the 40x22 lava map AND the 57x29 route he drew on it.
 * A fresh visitor should start from his work, not from an auto-trace. */
const timspec = JSON.parse(readFileSync('characterpacman/route-xl-tim-57x29.json', 'utf8'));

let s = readFileSync(DIR + 'mapeditor.template.html', 'utf8');
s = s.split('{{flat-plate}}').join(frames['flat-plate'].uri)
     .split('{{plate-raw}}').join(frames['plate-raw'].uri)
     .split('{{mapspec}}').join(JSON.stringify(mapspec))
     .split('{{timspec}}').join(JSON.stringify(timspec));

const left = s.match(/\{\{[a-z0-9-]+\}\}/);
if (left) throw new Error('unsubstituted token ' + left[0]);

/* The <head> is supplied by the artifact wrapper, so our own <meta charset>
 * would land too late to help. Entities outside the script and \uXXXX inside
 * it are charset-proof, and this is the check that keeps them that way. */
const bad = [...s].filter((c) => c.charCodeAt(0) > 127);
if (bad.length) throw new Error(bad.length + ' non-ASCII characters survived');

/* A $('id') with no matching element throws on boot and takes the whole page
 * with it -- a blank editor, no clue why. This caught exactly that once, so it
 * stays in the build. */
const cut = s.lastIndexOf('<script');
const have = new Set([...s.slice(0, cut).matchAll(/id="([A-Za-z0-9_-]+)"/g)].map((m) => m[1]));
const missing = [...new Set([...s.slice(cut).matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)].map((m) => m[1]))]
  .filter((id) => !have.has(id));
if (missing.length) throw new Error('script reaches for ids the markup does not have: ' + missing.join(', '));

writeFileSync(DIR + 'mapeditor.html', s);
console.log(`  wrote ${DIR}mapeditor.html  ${(s.length / 1024 / 1024).toFixed(2)} MB, pure ASCII`);

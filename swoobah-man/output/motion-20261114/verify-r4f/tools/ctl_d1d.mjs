/* must-fail control for D1d: delete one play-log entry and shift another by one frame in a copy of the data, the analyser has to report them */
import fs from 'node:fs';
const D = JSON.parse(fs.readFileSync('../data/d1dg_def_d1280.json', 'utf8'));
const r = D.rounds.s1_catch;
const i = r.pl.findIndex((e) => e[1] === 'playDot');
const j = r.pl.findIndex((e, k) => k > i && e[1] === 'playStep');
r.pl.splice(i, 1);                 // a dropped play
if (j > 0) r.pl[j - 1][0] += 1;    // a play one frame late (index shifted by splice)
fs.writeFileSync('../data/d1dg_mutated.json', JSON.stringify(D));

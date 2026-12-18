import fs from 'fs';
const j = JSON.parse(fs.readFileSync('../data/d3_overlap.json', 'utf8'));
for (const [k, v] of Object.entries(j)) {
  for (const st of ['idle', 'inRound']) {
    const s = v[st]; if (!s) { console.log(k, st, 'null'); continue; }
    console.log(k, st, 'sw', JSON.stringify(s.sw), s.pos, 'n', s.n, 'nearest', JSON.stringify(s.nearest.slice(0, 2)), 'overlaps', JSON.stringify(s.overlaps), 'cont', JSON.stringify(s.containerGaps.slice(0, 3)));
  }
  if (v.help) console.log(k, 'help', JSON.stringify(v.help));
}

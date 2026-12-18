import fs from 'node:fs';
const R = JSON.parse(fs.readFileSync('../data/f2.json', 'utf8'));
for (const k of Object.keys(R)) {
  if (k === 'cmp') continue; const c = R[k];
  const miss = c.ptsIdle.filter((q) => !q.hit).map((q) => `(${q.x},${q.y}) top=${q.top}`);
  const missT = c.taps ? c.taps.filter((t) => !t.toggled).map((t) => `(${t.x},${t.y}) efp=${t.hitByEFP}`) : null;
  const w = c.idle.sw;
  console.log(k.padEnd(14), 'sw', w.join('x').padEnd(28), 'gap idle', String(c.idle.minLeaf[1]).padStart(7), c.idle.minLeaf[0], '| round', String(c.round.minLeaf[1]).padStart(7), '| efp miss idle', JSON.stringify(miss), 'round', JSON.stringify(c.ptsRound.filter((q) => !q.hit).map((q) => q.top)), '| tap miss', JSON.stringify(missT));
}
console.log('CMP new vs old, idle rects of every body element (incl the switch):');
for (const [k, v] of Object.entries(R.cmp)) console.log(' ', k.padEnd(12), JSON.stringify(v));

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
const HERE = dirname(fileURLToPath(import.meta.url));
const r = JSON.parse(readFileSync(join(HERE, 'geom-audit.json'), 'utf8'));
const pad = (s, n) => String(s).padEnd(n);
for (const [id, d] of Object.entries(r)) {
  console.log('\n================ ' + id + '   faces:' + d.faces);
  console.log(pad('state/take', 22) + pad('file', 22) + pad('coded', 11) + pad('fps/frames', 12) +
    pad('cal h/bot/left', 24) + pad('f0 subjH', 9) + pad('feetY', 8) + pad('cx', 8) + pad('cornerA', 16) + pad('edgeGreen%', 11) + 'onPct');
  for (const row of d.rows) {
    if (row.error) { console.log(pad(row.state + '#' + row.idx, 22) + row.error); continue; }
    const f = row.samples.f0 || {};
    const sc = f.screen || {};
    console.log(
      pad(row.state + '#' + row.idx, 22) +
      pad(row.url.split('/').pop(), 22) +
      pad(row.vid.w + 'x' + row.vid.h, 11) +
      pad(row.vid.fps + ' ' + row.vid.frames, 12) +
      pad(row.cal.h + '/' + row.cal.bottom + '/' + row.cal.left, 24) +
      pad(sc.subjH ?? '-', 9) + pad(sc.feetY ?? '-', 8) + pad(sc.cxPct ?? '-', 8) +
      pad((f.corners || []).join(','), 16) + pad(f.edgeGreenPct ?? '-', 11) + (f.onPct ?? '-'));
  }
  // second sample point (contact / mid) for the full-depth subjects
  const has2 = d.rows.some((x) => x.samples && (x.samples.contact || x.samples.mid));
  if (has2) {
    console.log('  -- second sample (contact frame for attacks, midpoint otherwise) --');
    console.log('  ' + pad('state/take', 20) + pad('t(s)', 7) + pad('subjH', 8) + pad('feetY', 8) + pad('cx', 8) + pad('cornerA', 16) + pad('edgeGreen%', 11) + 'onPct');
    for (const row of d.rows) {
      const s = row.samples && (row.samples.contact || row.samples.mid);
      if (!s) continue;
      if (s.error) { console.log('  ' + pad(row.state + '#' + row.idx, 20) + 'ERR ' + s.error); continue; }
      const sc = s.screen || {};
      console.log('  ' + pad(row.state + '#' + row.idx, 20) + pad(s.tSec, 7) + pad(sc.subjH ?? '-', 8) +
        pad(sc.feetY ?? '-', 8) + pad(sc.cxPct ?? '-', 8) + pad((s.corners || []).join(','), 16) +
        pad(s.edgeGreenPct ?? '-', 11) + (s.onPct ?? '-'));
    }
  }
}

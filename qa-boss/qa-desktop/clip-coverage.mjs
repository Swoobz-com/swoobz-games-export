// Union of every character clip OBSERVED PLAYING across all report files, vs every .webm on disk,
// per new fighter. Names the clips that were never reached at runtime instead of implying full cover.
import { readFileSync, readdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const HERE = dirname(fileURLToPath(import.meta.url));
const PUB = join(HERE, '..', '..', 'public', 'assets', 'characters');
const NEW = ['gargoyle-spear', 'lich-scythe', 'oni-tetsubo'];
const files = process.argv.slice(2);
const seen = {}; NEW.forEach((n) => { seen[n] = new Map(); });
for (const f of files) {
  if (!existsSync(f)) { console.log('(missing report: ' + f + ')'); continue; }
  for (const r of JSON.parse(readFileSync(f, 'utf8'))) {
    for (const c of [...(r.clips || []), ...(r.hostClips || [])]) {
      if ((c.where && c.where !== 'fight') || !c.src) continue;
      const m = /^characters\/([^/]+)\/(.+)$/.exec(c.src);
      if (!m || !NEW.includes(m[1])) continue;
      const advanced = c.advanced !== undefined ? c.advanced : c.maxCT > 0.05;
      if (!advanced) continue;
      const cur = seen[m[1]].get(m[2]) || { slots: new Set(), maxCT: 0 };
      cur.slots.add(c.slot); cur.maxCT = Math.max(cur.maxCT, c.maxCT);
      seen[m[1]].set(m[2], cur);
    }
  }
}
for (const n of NEW) {
  const onDisk = readdirSync(join(PUB, n)).filter((f) => f.endsWith('.webm')).sort();
  const got = seen[n];
  console.log('\n=== ' + n + ' — ' + got.size + ' of ' + onDisk.length + ' shipped clips OBSERVED PLAYING');
  for (const f of onDisk) {
    const g = got.get(f);
    console.log('   ' + (g ? 'PLAYED' : ' ---- ') + '  ' + f.padEnd(24) +
      (g ? 'slots=' + [...g.slots].sort().join('+') + '  maxCurrentTime=' + g.maxCT.toFixed(3) + 's' : 'NEVER OBSERVED AT RUNTIME'));
  }
  const missing = onDisk.filter((f) => !got.has(f));
  if (missing.length) console.log('   -> NOT VERIFIED AT RUNTIME: ' + missing.join(', '));
}

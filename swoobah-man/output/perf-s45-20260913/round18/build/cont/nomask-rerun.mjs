import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, CONT, log, md5File } from './lib.mjs';
const R18MD5 = md5File(join(ROOT, 'js/xlplay.js'));
const n = Number(process.argv[2] || 2);
for (let k = 1; k <= n; k++) {
  const out = join(CONT, 'gates', 'dispagree-r18-nomask-rerun' + k); mkdirSync(out, { recursive: true });
  const r = spawnSync(process.execPath, [join(ROOT, 'tools/s45/_probe-dispagree.mjs'), '--port', String(5660 + k), '--out', out, '--control=nomask'],
    { cwd: ROOT, env: { ...process.env, VGAME: ROOT, VMD5: R18MD5 }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 900000 });
  writeFileSync(join(out, 'stdout.txt'), (r.stdout || '') + '\n--- stderr ---\n' + (r.stderr || '') + `\nEXIT=${r.status}\n`);
  const j = JSON.parse(readFileSync(join(out, 'dispagree-control-nomask.json'), 'utf8'));
  const c = j.casts.s41.cells || {};
  log(`ITEM2 nomask re-run ${k} tree=r18 served-md5-asserted=${R18MD5} (mutant ${j.launches[0].mutantMd5}) exit=${r.status} verdict=${j.verdict} chrome.exe=${j.launches.map(l=>l.chromeExeBeforeLaunch).join('/')} probedHz=${j.launches.map(l=>l.displayRefresh&&l.displayRefresh.hz).join('/')} coverage=${JSON.stringify(j.nomaskCoverage)} walked records=${c.records} cells=${c.cells} ge2=${c.ge2} refGe2=${c.refGe2} evictBy(end)=${JSON.stringify(j.casts.s41.census&&j.casts.s41.census.evictBy)}`);
  for (const f of j.failures) log('   | FAIL ' + f.slice(0, 300));
}

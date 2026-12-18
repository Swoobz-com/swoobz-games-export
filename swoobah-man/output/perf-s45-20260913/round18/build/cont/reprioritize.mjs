/* Round 18 continuation: on a saturated box the full Layer A order cannot finish before the stop mark.
 * When the running driver logs the A7 must-fail arm (end of phase a7), stop it by PID (command line read
 * back first), remove its HEAD tree junction-safe, and start a new driver for r1, a1extra, a5, a6. */
import { execSync, spawn } from 'node:child_process';
import { readFileSync, readdirSync, openSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CONT, ROOT, log, removeHeadTree } from './lib.mjs';
const LOGF = join(CONT, 'la-run.stdout.txt');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
while (!/LAYER-A A7-r13-main-mustfail/.test(readFileSync(LOGF, 'utf8'))) {
  if (/LAYER-A driver end/.test(readFileSync(LOGF, 'utf8'))) { console.log('driver ended by itself'); process.exit(0); }
  await sleep(5000);
}
const ps = execSync(`powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'round18.build.cont.(la-run|a5c-r18|a6c-r18)' } | ForEach-Object { '' + $_.ProcessId + '|' + $_.CommandLine }"`, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean);
for (const line of ps) {
  const [pid, cl] = line.split('|');
  if (!/swoobah-man|round18/.test(cl)) continue;
  try { execSync(`taskkill /PID ${pid} /T /F`); } catch { }
  console.log('killed', pid, cl.slice(-80));
}
await sleep(3000);
for (const d of readdirSync(CONT).filter((x) => x.startsWith('head-tree-la-'))) removeHeadTree(resolve(CONT, d));
log('REPRIORITIZE: saturated box - phase a7 finished, the first driver was stopped by PID before phase a5 (killed: ' + ps.map((l) => l.split('|')[0]).join(',') + '; any partial A5 arm has no row and is not reported); its HEAD tree removed junction-safe. New driver order: r1, a1extra, a5, a6 (R1 is a Tim-ruled fixed-sample clause; A5/A6 read zero on both trees in r17).');
const out = openSync(join(CONT, 'la-run2.stdout.txt'), 'w');
const child = spawn(process.execPath, [join(CONT, 'la-run.mjs'), 'r1,a1extra,a5,a6'], { cwd: ROOT, stdio: ['ignore', out, out], detached: false });
child.on('exit', (code) => { console.log('second driver exit', code); process.exit(0); });

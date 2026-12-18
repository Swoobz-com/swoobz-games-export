/* Round 19 gate battery driver. One server (or one probe-owned server) at a time, strict ports,
 * closed in finally; HEAD only as the LF archive in an IN-REPO worktree removed in the finally.
 * Usage: node gates-r19.mjs <run[,run...]>
 *   r19:<control>   dispagree on r19 (control '' = uncontrolled)
 *   head:<control>  dispagree on LF HEAD
 *   s44r19:<control> / s44head:<control>   S44 probe (control '' | noservice | require-symbol)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, CONT, log, md5File, makeHeadTree, removeHeadTree, startServer, servedMd5, chromeCount, cpuLoad, HEAD_LF_MD5 } from './lib.mjs';

const runs = (process.argv[2] || '').split(',').filter(Boolean);
const OUT = join(CONT, 'gates'); mkdirSync(OUT, { recursive: true });
const HEAD = join(CONT, 'head-tree-gates-' + Date.now());
const R19MD5 = md5File(join(ROOT, 'js/xlplay.js'));
let port = 5920 + Math.floor(Math.random() * 60);
let headMade = false;
try {
  for (const run of runs) {
    const [what, ctlRaw] = run.split(':'); const ctl = ctlRaw || '';
    const onHead = what.endsWith('head') || what === 'head';
    if (onHead && !headMade) { const m = makeHeadTree(HEAD); headMade = true; log(`HEAD LF worktree created ${HEAD} xlplay md5 ${m} (asserted ${HEAD_LF_MD5})`); }
    const game = onHead ? HEAD : ROOT, md5 = onHead ? HEAD_LF_MD5 : R19MD5;
    const tag = `${what}-${ctl || 'main'}-${Date.now()}`; const out = join(OUT, tag); mkdirSync(out, { recursive: true });
    const cpu = cpuLoad(), cc = chromeCount(); port += 1;
    const t0 = Date.now();
    let res;
    if (what === 'r19' || what === 'head') {
      const args = [join(ROOT, 'tools/s45/_probe-dispagree.mjs'), '--port', String(port), '--casts', ctl === 'both' ? 's41,s38' : (ctl.includes('s38') ? 's38' : 's41'), '--out', out];
      if (ctl && ctl !== 'both' && ctl !== 's38' && !ctl.startsWith('require')) args.push('--control=' + ctl);
      if (ctl.startsWith('require')) args.push('--require-symbol=window.__vero19Misdeclared');
      res = spawnSync(process.execPath, args, { cwd: ROOT, env: { ...process.env, VGAME: game, VMD5: md5 }, encoding: 'utf8', timeout: 900000 });
    } else {
      const srv = await startServer(game, port);
      try {
        const sm = await servedMd5(port);
        if (sm !== md5) throw new Error(`served ${sm} != ${md5}`);
        const args = [join(ROOT, 'tools/s41/_probe-s44.mjs')];
        if (ctl === 'noservice') args.push('--control=noservice');
        if (ctl.startsWith('require')) args.push('--require-symbol=window.__vero19Misdeclared');
        res = spawnSync(process.execPath, args, { cwd: game, env: { ...process.env, PORT_XL: String(port), VOUT: out + '/', VMD5: md5 }, encoding: 'utf8', timeout: 900000 });
      } finally { srv.kill(); }
    }
    const secs = ((Date.now() - t0) / 1000).toFixed(0);
    writeFileSync(join(out, 'stdout.txt'), (res.stdout || '') + '\n--- stderr ---\n' + (res.stderr || ''));
    const lines = (res.stdout || '').split(/\r?\n/);
    const keep = lines.filter((l) => /^(---|  FAIL|  N-A|N-A |WAIT-EXPIRED|nomask-control|lateshift-control|record-key arm:|record budget|all-cells:|late-cells:|phone arm:|phone resident rim|ITEM 6|twoghost|U1 |S44 checks|RED - |GREEN|FAIL |INVALID|ok  |PRESENT-AND-BROKEN)/.test(l)).map((l) => l.length > 400 ? l.slice(0, 400) + '...' : l);
    log(`GATE ${what}:${ctl || 'main'} tree=${onHead ? 'LF-HEAD' : 'r19'} served-md5=${md5} exit=${res.status}${res.error ? ' ERROR ' + res.error.message : ''} ${secs}s cpu=${cpu}% chrome.exe-before=${cc} out=${out}`);
    for (const l of keep) log(`   | ${l}`);
    const hz = lines.filter((l) => l.startsWith('LAUNCH')).map((l) => { try { const j = JSON.parse(l.slice(7)); return `${j.viewport}:cpu${j.cpuLoad}/chrome${j.chromeExeBeforeLaunch}/flags${j.chromeFlagsOk}`; } catch { return '?'; } });
    if (hz.length) log(`   | launches: ${hz.join(' ')}`);
    try { const fs = await import('node:fs'); const f = fs.readdirSync(out).find((n) => n.endsWith('.json')); if (f) { const j = JSON.parse(fs.readFileSync(join(out, f), 'utf8'));
      if (j.launches) log(`   | probed Hz per launch: ${j.launches.map((q) => `${q.viewport}=${q.displayRefresh ? q.displayRefresh.hz : 'n/a'}Hz(cpu${q.cpuLoad},chrome${q.chromeExeBeforeLaunch},flags${q.chromeFlagsOk})`).join(' ')}`);
      if (j.displayRefresh) log(`   | probed Hz ${j.displayRefresh.hz} cpu ${j.cpuLoad} chrome.exe ${j.chromeExeBeforeLaunch} flags ${JSON.stringify(j.chromeArgs)}`); } } catch (e) { log('   | (no report json: ' + e.message + ')'); }
  }
} finally {
  if (headMade) { removeHeadTree(HEAD); log(`HEAD LF worktree removed (exists after: ${existsSync(HEAD)})`); }
}

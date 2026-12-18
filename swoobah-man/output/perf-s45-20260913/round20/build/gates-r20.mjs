/* Round 20 gate battery driver (lineage: round19/build/gates-r19.mjs). One probe at a time (each probe
 * owns one strict-port server / Chrome, closed in its finally; the S44 server is started here and killed
 * in a finally); HEAD only as the LF archive in an IN-REPO worktree removed junction-safe in the finally.
 * PART B GATE: refuses to run unless round20/QUIET-BOX-CONFIRMED.txt exists. The probes measure the
 * LOADED law per launch themselves (LOAD lines); this driver logs them beside every verdict.
 * Usage: node gates-r20.mjs <run[,run...]>
 *   r20:<control>[:<casts>]   dispagree on r20 (control '' = uncontrolled; casts default s41,s38 when
 *                             uncontrolled, s41 under a control)
 *   head:<control>[:<casts>]  dispagree on LF HEAD
 *   s44r20:<control> / s44head:<control>   S44 (control '' | noservice | require)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, BUILD, log, md5File, makeHeadTree, removeHeadTree, startServer, servedMd5, chromeCount, HEAD_LF_MD5, STOP_MARK, assertQuietBox, nextFreePort } from './lib-r20.mjs';

const qb = assertQuietBox();
const runs = (process.argv[2] || '').split(',').filter(Boolean);
const OUT = join(BUILD, 'gates'); mkdirSync(OUT, { recursive: true });
const HEAD = join(BUILD, 'head-tree-gates-' + Date.now());
const R20MD5 = md5File(join(ROOT, 'js/xlplay.js'));
let port = 5880 + Math.floor(Math.random() * 60);
let headMade = false;
try {
  log(`GATES driver start runs=[${runs.join(',')}] QUIET-BOX-CONFIRMED md5 ${qb}; r20 md5 ${R20MD5}; probes dispagree ${md5File(join(ROOT, 'tools/s45/_probe-dispagree.mjs'))} S44 ${md5File(join(ROOT, 'tools/s41/_probe-s44.mjs'))}`);
  for (const run of runs) {
    const [what, ctlRaw, castsRaw] = run.split(':'); const ctl = ctlRaw || '';
    const onHead = what === 'head' || what === 's44head';
    const budgetMs = what.startsWith('s44') ? 420000 : (ctl === 'artnever' ? 900000 : 720000);
    if (Date.now() + budgetMs > STOP_MARK) { log(`GATE ${what}:${ctl || 'main'} NOT LAUNCHED (NOT REACHED): cannot finish before the 2 h 30 stop mark`); continue; }
    if (onHead && !headMade) { const m = makeHeadTree(HEAD); headMade = true; log(`HEAD LF worktree created ${HEAD.slice(ROOT.length + 1)} xlplay md5 ${m} (asserted ${HEAD_LF_MD5})`); }
    const game = onHead ? HEAD : ROOT, md5 = onHead ? HEAD_LF_MD5 : R20MD5;
    const tag = `${what}-${ctl || 'main'}-${Date.now()}`; const out = join(OUT, tag); mkdirSync(out, { recursive: true });
    const cc = chromeCount(); port = nextFreePort(port + 1);
    const t0 = Date.now();
    let res;
    if (what === 'r20' || what === 'head') {
      const casts = castsRaw || (ctl ? 's41' : 's41,s38');
      const args = [join(ROOT, 'tools/s45/_probe-dispagree.mjs'), '--port', String(port), '--casts', casts, '--out', out];
      if (ctl && ctl !== 'require') args.push('--control=' + ctl);
      if (ctl === 'require') args.push('--require-symbol=window.__vero20Misdeclared');
      res = spawnSync(process.execPath, args, { cwd: ROOT, env: { ...process.env, VGAME: game, VMD5: md5 }, encoding: 'utf8', timeout: budgetMs, maxBuffer: 256 * 1024 * 1024 });
    } else {
      const srv = await startServer(game, port);
      try {
        const sm = await servedMd5(port);
        if (sm !== md5) throw new Error(`served ${sm} != ${md5}`);
        const args = [join(ROOT, 'tools/s41/_probe-s44.mjs')];
        if (ctl === 'noservice') args.push('--control=noservice');
        if (ctl === 'require') args.push('--require-symbol=window.__vero20Misdeclared');
        res = spawnSync(process.execPath, args, { cwd: game, env: { ...process.env, PORT_XL: String(port), VOUT: out + '/', VMD5: md5 }, encoding: 'utf8', timeout: budgetMs, maxBuffer: 256 * 1024 * 1024 });
      } finally { srv.kill(); }
    }
    const secs = ((Date.now() - t0) / 1000).toFixed(0);
    writeFileSync(join(out, 'stdout.txt'), (res.stdout || '') + '\n--- stderr ---\n' + (res.stderr || ''));
    const lines = (res.stdout || '').split(/\r?\n/);
    const keep = lines.filter((l) => /^(---|  FAIL|  N-A|  LOADED|N-A |WAIT-EXPIRED|PATH-DOWN|LOAD |S44 LOAD|ITEM 2|demandwarm control|walkinpaint control|waitforeign control|artnever control|nomask-control|lateshift-control|record-key arm:|record budget|all-cells:|late-cells:|phone arm:|phone-body pixel|phone resident rim|ITEM 6|twoghost|U1 |S44 checks|S44 launched|RED - |GREEN|INVALID|FAIL |ok  |PRESENT-AND-BROKEN)/.test(l)).map((l) => l.length > 600 ? l.slice(0, 600) + '...' : l);
    log(`GATE ${what}:${ctl || 'main'} tree=${onHead ? 'LF-HEAD' : 'r20'} served-md5=${md5} exit=${res.status}${res.error ? ' ERROR ' + res.error.message : ''} ${secs}s chrome.exe-before=${cc} out=${out.slice(ROOT.length + 1)}`);
    for (const l of keep) log(`   | ${l}`);
    try { const f = readdirSync(out).find((n) => n.endsWith('.json')); if (f) { const j = JSON.parse(readFileSync(join(out, f), 'utf8'));
      if (j.launches) log(`   | per launch: ${j.launches.map((q) => `${q.cast}/${q.viewport}: ${q.displayRefresh ? q.displayRefresh.hz : 'n/a'}Hz chrome${q.chromeExeBeforeLaunch} argsFlags${q.chromeFlagsOk} launchedFlags${q.launchedFlagsOk} pre(sys${q.loadPre && q.loadPre.systemPct}/own${q.loadPre && q.loadPre.ownPct}/for${q.loadPre && q.loadPre.foreignPct}) arm(sys${q.loadArm && q.loadArm.systemPct}/own${q.loadArm && q.loadArm.ownPct}/for${q.loadArm && q.loadArm.foreignPct})${q.loaded ? ' LOADED' : ''}`).join(' ; ')}`);
      if (j.verdict) log(`   | verdict ${j.verdict} | ${j.loadedNote || ''}`); } } catch (e) { log('   | (no report json: ' + e.message + ')'); }
  }
} finally {
  if (headMade) { removeHeadTree(HEAD); log(`HEAD LF worktree removed (exists after: ${existsSync(HEAD)})`); }
}

/* Round 18 continuation: gating must-fails for items 1, 2, 3, 5, 8 (probe runs). Sequential, one
 * server at a time, LF HEAD tree created here and removed in the finally. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, CONT, log, md5File, makeHeadTree, removeHeadTree, startServer, servedMd5, chromeCount } from './lib.mjs';

const only = (process.argv[2] || '').split(',').filter(Boolean);
const HEAD = join(CONT, 'head-tree-gates');
const OUT = join(CONT, 'gates');
mkdirSync(OUT, { recursive: true });
const R18MD5 = md5File(join(ROOT, 'js/xlplay.js'));
let port = 5641;
const results = [];
function dispagree(tag, tree, args) {
  const game = tree === 'head' ? HEAD : ROOT;
  const vmd5 = tree === 'head' ? md5File(join(HEAD, 'js/xlplay.js')) : R18MD5;
  const out = join(OUT, tag); mkdirSync(out, { recursive: true });
  const p = port++;
  const cc = chromeCount();
  const began = Date.now();
  const r = spawnSync(process.execPath, [join(ROOT, 'tools/s45/_probe-dispagree.mjs'), '--port', String(p), '--out', out, ...args],
    { cwd: ROOT, env: { ...process.env, VGAME: game, VMD5: vmd5 }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 900000 });
  writeFileSync(join(out, 'stdout.txt'), (r.stdout || '') + '\n--- stderr ---\n' + (r.stderr || '') + `\nEXIT=${r.status} SIGNAL=${r.signal}\n`);
  const tail = (r.stdout || '').split(/\r?\n/).filter((l) => /^(---|  FAIL|SYMBOL|N-A|PRESENT-AND-BROKEN|nomask-control|all-cells|late-cells|phone|s41 keys|s38)/.test(l));
  let json = null; for (const f of ['dispagree.json', ...args.filter((a) => a.startsWith('--control=')).map((a) => 'dispagree-control-' + a.split('=')[1] + '.json')]) if (existsSync(join(out, f))) json = JSON.parse(readFileSync(join(out, f), 'utf8'));
  const hz = json ? (json.launches || []).map((l) => l.displayRefresh && l.displayRefresh.hz).join('/') : 'n/a';
  const cc2 = json ? (json.launches || []).map((l) => l.chromeExeBeforeLaunch).join('/') : cc;
  log(`GATE-PROBE dispagree ${tag} tree=${tree} served-md5-asserted=${vmd5} args=[${args.join(' ')}] exit=${r.status} verdict=${json ? json.verdict : 'NO-JSON'} secs=${((Date.now() - began) / 1000).toFixed(0)} chrome.exe(before launches)=${cc2} probedHz=${hz}`);
  for (const l of tail) log(`   | ${l.slice(0, 400)}`);
  results.push({ tag, tree, args, exit: r.status, verdict: json && json.verdict, json });
  return { r, json };
}
async function s44(tag, tree, args) {
  const game = tree === 'head' ? HEAD : ROOT;
  const vmd5 = tree === 'head' ? md5File(join(HEAD, 'js/xlplay.js')) : R18MD5;
  const out = join(OUT, tag); mkdirSync(out, { recursive: true });
  const p = port++;
  let srv;
  try {
    srv = await startServer(game, p);
    const sm = await servedMd5(p);
    if (sm !== vmd5) throw new Error(`served ${sm} != ${vmd5}`);
    const began = Date.now();
    const r = spawnSync(process.execPath, [join(ROOT, 'tools/s41/_probe-s44.mjs'), ...args],
      { cwd: ROOT, env: { ...process.env, PORT_XL: String(p), VOUT: out + '/', VMD5: vmd5 }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 600000 });
    writeFileSync(join(out, 'stdout.txt'), (r.stdout || '') + '\n--- stderr ---\n' + (r.stderr || '') + `\nEXIT=${r.status} SIGNAL=${r.signal}\n`);
    let json = null; if (existsSync(join(out, 's44-probe.json'))) json = JSON.parse(readFileSync(join(out, 's44-probe.json'), 'utf8'));
    const lines = (r.stdout || '').split(/\r?\n/);
    const tail = lines.filter((l) => /^(FAIL|GREEN|RED|N-A|SYMBOL|S44 served|S44 display|PAGEERROR)/.test(l));
    log(`GATE-PROBE s44 ${tag} tree=${tree} served-md5-asserted=${sm} args=[${args.join(' ')}] exit=${r.status} status=${json ? (json.status || (json.checks ? 'checks' : '?')) : 'NO-JSON'} secs=${((Date.now() - began) / 1000).toFixed(0)} chrome.exe(before launch)=${json && json.chromeExeBeforeLaunch} probedHz=${json && json.displayRefresh && json.displayRefresh.hz}`);
    for (const l of tail) log(`   | ${l.slice(0, 400)}`);
    results.push({ tag, tree, args, exit: r.status, json: json && { status: json.status, reason: json.reason } });
  } finally { if (srv) srv.kill(); }
}
function item5() {
  const out = join(OUT, 'item5-budget-control'); mkdirSync(out, { recursive: true });
  const r = spawnSync(process.execPath, [join(CONT, 'item5-budget-control.mjs')], { cwd: ROOT, env: { ...process.env, VGAME: ROOT, VMD5: R18MD5, VPORT: String(port++), VOUT: out }, encoding: 'utf8', timeout: 300000 });
  writeFileSync(join(out, 'stdout.txt'), (r.stdout || '') + '\n--- stderr ---\n' + (r.stderr || '') + `\nEXIT=${r.status}\n`);
  let j = null; try { j = JSON.parse(readFileSync(join(out, 'item5-budget-control.json'), 'utf8')); } catch { }
  log(`GATE-PROBE item5 budget control tree=r18 exit=${r.status} verdict=${j && j.verdict} served=${j && j.servedMd5} (mutant of ${R18MD5}) chrome.exe=${j && j.chromeExeBeforeLaunch} probedHz=${j && j.displayRefresh && j.displayRefresh.hz} control=${j && JSON.stringify(j.control)} failures=${j && JSON.stringify(j.failures)}`);
}
const want = (k) => !only.length || only.includes(k);
try {
  const hm = makeHeadTree(HEAD);
  log(`GATE-PROBES: LF HEAD tree created in-repo at ${HEAD.replace(ROOT + '\\', '').replace(ROOT + '/', '')} (git archive HEAD:swoobah-man, autocrlf=false eol=lf, node_modules junction) xlplay md5 ${hm} (asserted = 18650781923c1e7ad875167239c99625); r18 md5 ${R18MD5}`);
  if (want('main')) dispagree('dispagree-r18-main', 'r18', []);
  if (want('head')) dispagree('dispagree-head-main', 'head', []);
  if (want('nomask')) dispagree('dispagree-r18-nomask', 'r18', ['--control=nomask']);
  if (want('noservice')) dispagree('dispagree-r18-noservice', 'r18', ['--control=noservice', '--casts', 's41']);
  if (want('brokenwarm')) dispagree('dispagree-r18-brokenwarm', 'r18', ['--control=brokenwarm', '--casts', 's41']);
  if (want('misdecl')) { dispagree('dispagree-r18-misdeclared', 'r18', ['--require-symbol=window.__r18DeliberatelyMisdeclared', '--casts', 's38']); dispagree('dispagree-head-misdeclared', 'head', ['--require-symbol=window.__r18DeliberatelyMisdeclared', '--casts', 's41,s38']); }
  if (want('s44')) {
    await s44('s44-r18-main', 'r18', []);
    await s44('s44-head-main', 'head', []);
    await s44('s44-r18-noservice', 'r18', ['--control=noservice']);
    await s44('s44-r18-misdeclared', 'r18', ['--require-symbol=window.__r18DeliberatelyMisdeclared']);
    await s44('s44-head-misdeclared', 'head', ['--require-symbol=window.__r18DeliberatelyMisdeclared']);
  }
  if (want('item5')) item5();
} finally {
  removeHeadTree(HEAD);
  log(`GATE-PROBES: LF HEAD tree removed in finally (exists after: ${existsSync(HEAD)})`);
  writeFileSync(join(OUT, 'summary-' + Date.now() + '.json'), JSON.stringify(results.map((x) => ({ ...x, json: undefined, verdict: x.verdict })), null, 2));
}

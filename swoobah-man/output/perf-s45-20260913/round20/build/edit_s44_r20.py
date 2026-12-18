# Round 20 edit script for tools/s41/_probe-s44.mjs (items 4, 8 MINOR 6/7/10, LOADED law). Each replace asserts one anchor.
p = 'tools/s41/_probe-s44.mjs'
s = open(p, encoding='utf-8', newline='').read()


def rep(a, b):
    global s
    assert s.count(a) == 1, a[:80]
    s = s.replace(a, b)


rep(""" * Chrome flags law is in the launch args. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
""", """ * Chrome flags law is in the launch args. */
/* S45 ROUND 20 (BRIEF-R20 + USER-RULINGS-R20). Add-only except the lines each citing an item number:
 * ITEM 4 page.goto is a bounded wait with a named INVALID row (verifier MINOR 3); an expired wait is
 * N-A ONLY if every waited symbol is a declared js/xlplay.js product symbol (XLPLAY_WAIT_SYMBOLS) at
 * whole-token grep 0 on the served source, INVALID everywhere else (window.BOARD_XL_READY and
 * SwoobahBoardXL.pelletsReady belong to js/boardxl.js). ITEM 8 MINOR 6 the Chrome flags are read back
 * from the LAUNCHED browser (CDP Browser.getBrowserCommandLine); MINOR 7 the verdict token is
 * "GREEN (k scored) + n named N-A"; MINOR 10 typeof rows[0] is read only when rows is non-empty, else
 * a named INVALID row. LOADED LAW (criterion v7 section 2): system / own / foreign CPU over the 10 s
 * before launch and over the launch; foreign > 60 % marks the launch LOADED (a count clause: still
 * scored, marked LOADED). */
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { execFile } from 'node:child_process';
import { cpus } from 'node:os';
""")

rep("""console.log('S44 launch', JSON.stringify({ utc: new Date().toISOString(), cpuLoad, chromeArgs: LAUNCH_ARGS, chromeFlagsOk: CHROME_FLAGS.every((f) => LAUNCH_ARGS.includes(f)), osDisplays }));
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: [...LAUNCH_ARGS],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
});
""", r"""console.log('S44 launch', JSON.stringify({ utc: new Date().toISOString(), cpuLoad, chromeArgs: LAUNCH_ARGS, chromeFlagsOk: CHROME_FLAGS.every((f) => LAUNCH_ARGS.includes(f)), osDisplays }));
/* ---- ROUND 20: LOADED law meter (same instrument as tools/s45/_probe-dispagree.mjs) ---- */
const NCPU = cpus().length, LOADED_FOREIGN_PCT = 60;
const cpuTimes = () => cpus().reduce((m, c) => { const t = c.times; m.idle += t.idle; m.total += t.user + t.nice + t.sys + t.idle + t.irq; return m; }, { idle: 0, total: 0 });
function procTree(rootPid) {
  return new Promise((res) => {
    execFile('powershell.exe', ['-NoProfile', '-Command', 'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,KernelModeTime,UserModeTime | ConvertTo-Json -Compress'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true }, (err, out) => {
      if (err) return res(null);
      let rows; try { rows = JSON.parse(out); } catch (e) { return res(null); }
      const kids = new Map(), byPid = new Map();
      for (const r of rows) { byPid.set(r.ProcessId, r); if (!kids.has(r.ParentProcessId)) kids.set(r.ParentProcessId, []); kids.get(r.ParentProcessId).push(r.ProcessId); }
      const tree = new Map(), stack = [rootPid];
      while (stack.length) { const p = stack.pop(); if (tree.has(p)) continue; const r = byPid.get(p); if (!r) continue; tree.set(p, Number(r.KernelModeTime || 0) + Number(r.UserModeTime || 0)); for (const k of kids.get(p) || []) if (k !== p) stack.push(k); }
      res(tree);
    });
  });
}
class LoadMeter {
  async start() { this.c0 = cpuTimes(); this.w0 = Date.now(); this.base = (await procTree(process.pid)) || new Map(); this.last = new Map(this.base); this.samples = 1;
    this.timer = setInterval(() => { procTree(process.pid).then((t) => { if (!t) return; this.samples++; for (const [p, v] of t) this.last.set(p, v); }); }, 5000); return this; }
  async stop() { clearInterval(this.timer); const t = await procTree(process.pid); if (t) { this.samples++; for (const [p, v] of t) this.last.set(p, v); }
    const c1 = cpuTimes(), w1 = Date.now(), wallMs = Math.max(1, w1 - this.w0);
    const systemPct = 100 * (1 - (c1.idle - this.c0.idle) / Math.max(1, c1.total - this.c0.total));
    let own100ns = 0; for (const [p, v] of this.last) own100ns += Math.max(0, v - (this.base.get(p) || 0));
    const ownPct = 100 * own100ns / (wallMs * 1e4 * NCPU);
    return { wallMs, logicalCpus: NCPU, samples: this.samples, systemPct: +systemPct.toFixed(1), ownPct: +ownPct.toFixed(1), foreignPct: +(systemPct - ownPct).toFixed(1) }; }
}
const loadRow = { pre: null, arm: null, loaded: null, loadMeasured: false };
{ const m = await new LoadMeter().start(); await new Promise((r) => setTimeout(r, 10000)); loadRow.pre = await m.stop(); }
console.log('S44 LOAD pre-launch 10 s', JSON.stringify(loadRow.pre));
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: [...LAUNCH_ARGS],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
});
/* ROUND 20 MINOR 6: the flags as the LAUNCHED browser reports them (puppeteer merges every
 * --disable-features into ONE switch; the last one wins in Chrome) */
const launched = await (async () => { let le = null; for (const make of [() => browser.target().createCDPSession(), async () => (await browser.pages())[0].createCDPSession()]) { try { const s = await make(); const r = await s.send('Browser.getBrowserCommandLine'); await s.detach().catch(() => {}); return { cmd: r.arguments, error: null }; } catch (e) { le = String(e && e.message || e).split('\n')[0]; } } return { cmd: null, error: le }; })();
const launchedFlagsOk = (() => { const cmd = launched.cmd; if (!Array.isArray(cmd)) return false; const df = cmd.filter((a) => typeof a === 'string' && a.startsWith('--disable-features=')); const last = df.length ? df[df.length - 1].slice('--disable-features='.length).split(',') : [];
  return last.includes('CalculateNativeWinOcclusion') && ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'].every((f) => cmd.includes(f)); })();
console.log('S44 launched Chrome command line (CDP read-back)', JSON.stringify({ launchedFlagsOk, error: launched.error, cmd: launched.cmd }));
const armMeter = await new LoadMeter().start();
{ const realClose = browser.close.bind(browser); let billed = false;
  browser.close = async () => { if (!billed) { billed = true; try { loadRow.arm = await armMeter.stop(); } catch (e) { loadRow.arm = { error: String(e.message) }; }
    loadRow.loaded = !!((loadRow.pre && loadRow.pre.foreignPct > LOADED_FOREIGN_PCT) || (loadRow.arm && loadRow.arm.foreignPct > LOADED_FOREIGN_PCT));
    loadRow.loadMeasured = !!(loadRow.pre && typeof loadRow.pre.foreignPct === 'number' && loadRow.arm && typeof loadRow.arm.foreignPct === 'number');
    console.log('S44 LOAD', JSON.stringify({ chromeExeBeforeLaunch, ...loadRow, verdictNote: loadRow.loaded ? 'LOADED (foreign > 60 %): count clause, scored, marked LOADED' : 'not loaded' })); }
    return realClose(); }; }
if (!launchedFlagsOk) { writeFileSync(OUT + 's44-probe.json', JSON.stringify({ status: 'INVALID', reason: 'the LAUNCHED browser command line lacks the Chrome flags law (MINOR 6)', launched }, null, 2)); await browser.close(); console.log('INVALID launched Chrome flags', JSON.stringify(launched)); process.exit(1); }
/* ITEM 4: the product symbols js/xlplay.js OWNS that this probe waits on (BOARD_XL_READY and
 * pelletsReady are js/boardxl.js symbols: INVALID on expiry, never N-A) */
const XLPLAY_WAIT_SYMBOLS = ['__artReady', '__castS41', 'roundRunning'];
const tokenCount = (src, token) => { const esc = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return (src.match(new RegExp('(?<![A-Za-z0-9_$])' + esc + '(?![A-Za-z0-9_$])', 'g')) || []).length; };
""")

rep("""    const rows = (syms || []).map((q) => ({ symbol: q, grep: src.split(q).length - 1 }));
    const absentAll = rows.length > 0 && rows.every((q) => q.grep === 0);""",
    """    const rows = (syms || []).map((q) => ({ symbol: q, grep: src.split(q).length - 1, wholeTokenGrep: tokenCount(src, q), xlplayOwned: XLPLAY_WAIT_SYMBOLS.includes(q) }));   /* ITEM 4 */
    const absentAll = rows.length > 0 && rows.every((q) => q.wholeTokenGrep === 0 && q.xlplayOwned);   /* ITEM 4: N-A only for a declared xlplay symbol at whole-token grep 0 */""")

rep("""await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
""", r"""try { await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load', timeout: 180000 }); }   /* ITEM 4 (MINOR 3): bounded, named */
catch (e) { const row = { clause: 'navigation', expr: 'page.goto', timeoutMs: 180000, symbols: [], status: 'INVALID bounded wait expired (navigation)', error: String(e && e.message || e).split('\n')[0] }; waitRows.push(row); console.log('WAIT-EXPIRED', JSON.stringify(row));
  writeFileSync(OUT + 's44-probe.json', JSON.stringify({ status: 'INVALID', reason: 'bounded navigation failed', row, waitRows }, null, 2)); await browser.close(); process.exit(1); }
""")

rep("""    if (!perDrawSourceGrep) naRow(`B ${fig} idle: late-or-record service guard`,'displayServed',typeof rows[0].displayServed);""",
    """    if (!perDrawSourceGrep && !rows.length) invalidRow(`B ${fig} idle: late-or-record service guard`,'rows empty (MINOR 10)');   /* ITEM 8 MINOR 10 */
    else if (!perDrawSourceGrep) naRow(`B ${fig} idle: late-or-record service guard`,'displayServed',typeof rows[0].displayServed);   /* ITEM 8 MINOR 10: "if" -> "else if" */""")
rep("""    if (!perDrawSourceGrep) naRow(`C ${fig} move: late-or-record service guard`,'displayServed',typeof rows[0].displayServed);""",
    """    if (!perDrawSourceGrep && !rows.length) invalidRow(`C ${fig} move: late-or-record service guard`,'rows empty (MINOR 10)');   /* ITEM 8 MINOR 10 */
    else if (!perDrawSourceGrep) naRow(`C ${fig} move: late-or-record service guard`,'displayServed',typeof rows[0].displayServed);   /* ITEM 8 MINOR 10: "if" -> "else if" */""")

rep("""let fails = 0;
const check = (name, ok, detail) => {""", """let fails = 0;
/* ITEM 8 MINOR 10: a named INVALID row (counts as a failure, exit 1) */
const invalidRows = [];
const invalidRow = (clause, why) => { const row = { clause, status: 'INVALID', why }; invalidRows.push(row); fails++; console.log('INVALID', JSON.stringify(row)); return row; };
const check = (name, ok, detail) => {""")

rep("""console.log(fails ? `RED - ${fails} failure(s)` : (naRows.length ? 'GREEN-with-N-A' : 'GREEN') + ' - S44 engine evidence complete', '· pageerrors', errs.length);
await browser.close();""", """results.invalidRows = invalidRows; results.launchedCmdline = launched; results.launchedFlagsOk = launchedFlagsOk;
await browser.close();   /* ROUND 20: bills the LOADED-law arm window first (see the close patch above) */
results.load = loadRow; writeFileSync(OUT + 's44-probe.json', JSON.stringify(results, null, 1));
if (!loadRow.loadMeasured) { console.log('INVALID LOADED law not measured on this launch', JSON.stringify(loadRow)); fails++; invalidRows.push({ clause: 'LOADED law', status: 'INVALID', why: 'not measured' }); }
/* ITEM 8 MINOR 7: never a bare pass word; INVALID when every failure is an INVALID row */
const s44Verdict = fails ? (fails === invalidRows.length ? `INVALID - ${fails} invalid row(s)` : `RED - ${fails} failure(s)`) : `GREEN (${results.checks.length} scored) + ${naRows.length} named N-A`;   /* ITEM 8 MINOR 7 */
console.log(s44Verdict + (fails ? '' : ' - S44 engine evidence complete'), '· pageerrors', errs.length, '·', loadRow.loaded ? 'LOADED (count clause, scored, marked LOADED)' : 'not LOADED');""")

open(p, 'w', encoding='utf-8', newline='').write(s)
print('ok')

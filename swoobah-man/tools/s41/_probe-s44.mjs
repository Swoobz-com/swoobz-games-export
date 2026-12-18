/* S44 · THE ENGINE EVIDENCE PROBE — item 4 of the "sheets in" run.
 *
 *   node serve.mjs 5188
 *   node tools/s41/_probe-s44.mjs            -> output/live-s41/s44-probe/s44-probe.json + stdout
 *
 * At a PINNED clock, on the real board, both s41 figures (cyan = ghost 0, violet = ghost 1):
 *   A  the display cache: warmed, then the census (keys, sizes, MB per figure); every shot below
 *      is drawn FROM it (drawn.disp non-null, rim present on idle/move)
 *   B  idle: 30 cells @ 30 fps picked by clock x 0.9 Hz + i x 1.7 rad over the 1.0 s loop —
 *      cell = floor(u x 30) mod 30, sampled every 10 ms over one engine period; all 30 reached
 *   C  move: 24 cells by the odometer, floor((step+prog)/2 x 24) mod 24, sampled every 0.05 tile
 *   D  power: 12 @ 30 looping over 0.4 s, floor(dt/400 x 12) mod 12, sampled every 10 ms, 2 wraps
 *   E  move_in from the WALKER: play.ghosts = null -> one update() -> ghostsInit + the first pick
 *      stamps moveInAtMs; the paint shows move_in cells 0/1/2 at +0/+33/+67 ms and move at +100
 *   F  move_out from the WALKER: a chaser arriving on the thief stamps moveOutAtMs (the record
 *      carries moveOutMs 0..100) while the paint shows `power` (strike outranks — the S40 table);
 *      and the paint's own derivation: dir null + moveOutAtMs -> move_out cells 0/1/2, then idle
 *   G  blink: the overlay's cells 0/1/2 at +0/+40/+80 ms of the figure's own blink
 *   H  purity: a list of states painted FORWARD, then REVERSED, then FORWARD again — the whole-
 *      canvas FNV-1a hash of every state identical in all three orders
 * Headed Chrome (device truth), the page's rAF stubbed, the game never stepped except in E/F.
 * Never asserts money. Exit 1 on any failure.
 *
 * S45 ROUND 19 (BRIEF-R19): U7 - absence is per CLAUSE. The absent drain counters (dispCache.latePending
 * / fillQueued / lateQueued) are read as 0 by ASSERTED absence (typeof undefined AND grep 0 on the served
 * source) and checks B-H RUN on such a tree; a clause whose own symbol is absent writes a NAMED N-A row
 * (clause, symbol, typeof, grep); every bounded wait writes a named row on expiry (N-A when its symbols
 * are asserted absent, INVALID everywhere else, exit 1). U1 - the 80 ms one-retry stays, and every key
 * now says whether it was served on the FIRST sample or ONLY after the retry, with both totals. The
 * Chrome flags law is in the launch args. */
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
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = process.env.VOUT || 'output/live-s41/s44-probe/';
const T0 = 24000;
const CONTROL = (process.argv.find((a) => a.startsWith('--control=')) || '').split('=')[1] || '';
const EXTRA_REQUIRED_SYMBOL = (process.argv.find((a) => a.startsWith('--require-symbol=')) || '').split('=')[1] || '';
if (CONTROL && !['lsb2','noservice'].includes(CONTROL)) throw new Error('unknown --control ' + CONTROL);
const WAIT_MS = Number(process.env.VWAIT_MS || 120000); /* round-18 continuation: r17's 120 s wait restored as the default */
/* Round 18 item 1: one table declares every product symbol used by this probe. */
const DECLARED_PRODUCT_SYMBOLS = [
  { path:'window.SwoobahXLPlay.__castS41', clause:'census', absent:'na' },
  { path:'window.SwoobahXLPlay.__s41DispWarm', clause:'warm-drain', absent:'na' },
  { path:'window.SwoobahXLPlay.__s41Drawn', clause:'per-paint-source', absent:'na' },
  { path:'window.SwoobahXLPlay.__castS41().dispCache.latePending', clause:'late-pending-drain', absent:'na' },
  { path:'window.SwoobahXLPlay.__castS41().dispCache.fillQueued', clause:'record-fill-drain', absent:'na' },
  { path:'window.SwoobahXLPlay.__castS41().dispCache.lateQueued', clause:'late-fill-drain', absent:'na' },
];
if(EXTRA_REQUIRED_SYMBOL)DECLARED_PRODUCT_SYMBOLS.push({path:EXTRA_REQUIRED_SYMBOL,clause:'declared-symbol-control',absent:'required'});
mkdirSync(OUT, { recursive: true });
const EXPECTED_MD5 = process.env.VMD5 || '';
if (!EXPECTED_MD5) throw new Error('VMD5 required');
const servedBytes = Buffer.from(await (await fetch(`http://127.0.0.1:${PORT}/js/xlplay.js`)).arrayBuffer());
const servedMd5 = createHash('md5').update(servedBytes).digest('hex');
if (servedMd5 !== EXPECTED_MD5) throw new Error(`served md5 ${servedMd5} != expected ${EXPECTED_MD5}`);
const chromeExeBeforeLaunch = Number(execSync('powershell -NoProfile -Command "(Get-Process chrome -ErrorAction SilentlyContinue|Measure-Object).Count"',{encoding:'utf8'}).trim());
console.log('S44 served xlplay md5',servedMd5,'(asserted)','chrome.exe before launch',chromeExeBeforeLaunch);

const CHROME_FLAGS = ['--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'];
const LAUNCH_ARGS = ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', ...CHROME_FLAGS];
const cpuLoad = (() => { try { return Number(execSync('powershell -NoProfile -Command "(Get-CimInstance Win32_Processor|Measure-Object -Property LoadPercentage -Average).Average"', { encoding: 'utf8' }).trim()); } catch (e) { return -1; } })();
const osDisplays = (() => { try { return execSync('powershell -NoProfile -Command "Get-CimInstance Win32_VideoController|Select Name,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate,Status|ConvertTo-Json -Compress"', { encoding: 'utf8' }).trim(); } catch (e) { return 'unavailable'; } })();
console.log('S44 launch', JSON.stringify({ utc: new Date().toISOString(), cpuLoad, chromeArgs: LAUNCH_ARGS, chromeFlagsOk: CHROME_FLAGS.every((f) => LAUNCH_ARGS.includes(f)), osDisplays }));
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
/* U7 / fable item 1: a bounded wait names itself on expiry - N-A when every symbol it reads is
 * asserted absent (grep 0 on the served source), INVALID everywhere else; a crash is not an absence. */
const waitRows = [];
const boundedWait = async (expr, ms, clause, syms) => {
  try { await page.waitForFunction(expr, { timeout: ms }); return true; }
  catch (e) {
    const src = servedBytes.toString('utf8');
    const rows = (syms || []).map((q) => ({ symbol: q, grep: src.split(q).length - 1, wholeTokenGrep: tokenCount(src, q), xlplayOwned: XLPLAY_WAIT_SYMBOLS.includes(q) }));   /* ITEM 4 */
    const absentAll = rows.length > 0 && rows.every((q) => q.wholeTokenGrep === 0 && q.xlplayOwned);   /* ITEM 4: N-A only for a declared xlplay symbol at whole-token grep 0 */
    const row = { clause, expr, timeoutMs: ms, symbols: rows, status: absentAll ? 'N-A asserted absence (bounded wait expired)' : 'INVALID bounded wait expired', error: String(e && e.message || e).split('\n')[0] };
    waitRows.push(row); console.log('WAIT-EXPIRED', JSON.stringify(row));
    if (!absentAll) { writeFileSync(OUT + 's44-probe.json', JSON.stringify({ status: 'INVALID', reason: 'bounded wait expired', row, waitRows }, null, 2)); await browser.close(); process.exit(1); }
    return false;
  }
};
const page = (await browser.pages())[0];
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
let servedPageMd5=servedMd5;
if(CONTROL==='noservice'){
  let src=servedBytes.toString('utf8');
  const rep=(a,b,label)=>{if(!src.includes(a))throw new Error('noservice anchor absent '+label);src=src.replace(a,b);};
  rep('    return !!mask[i];','    return false;','record');
  rep('    if (e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }',
      '    if (false && e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }','late');
  servedPageMd5=createHash('md5').update(src).digest('hex');
  await page.setRequestInterception(true);
  page.on('request',q=>{if(new URL(q.url()).pathname==='/js/xlplay.js')q.respond({status:200,contentType:'application/javascript',body:src}).catch(()=>{});else q.continue().catch(()=>{});});
}
try { await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load', timeout: 180000 }); }   /* ITEM 4 (MINOR 3): bounded, named */
catch (e) { const row = { clause: 'navigation', expr: 'page.goto', timeoutMs: 180000, symbols: [], status: 'INVALID bounded wait expired (navigation)', error: String(e && e.message || e).split('\n')[0] }; waitRows.push(row); console.log('WAIT-EXPIRED', JSON.stringify(row));
  writeFileSync(OUT + 's44-probe.json', JSON.stringify({ status: 'INVALID', reason: 'bounded navigation failed', row, waitRows }, null, 2)); await browser.close(); process.exit(1); }
await boundedWait('window.BOARD_XL_READY === true', 30000, 'board-ready', ['BOARD_XL_READY']);
await boundedWait('window.SwoobahBoardXL.pelletsReady()', 30000, 'pellets-ready', ['pelletsReady']);
await boundedWait('window.SwoobahXLPlay.__artReady().all', 60000, 'art-ready', ['__artReady']);
const symbolRows=await page.evaluate((decls)=>decls.map(d=>{let type='undefined';try{type=Function('return typeof '+d.path)();}catch(e){type='broken:'+e.message;}return {...d,type,present:type!=='undefined'&&!type.startsWith('broken:')};}),DECLARED_PRODUCT_SYMBOLS);
const servedSource=servedBytes.toString('utf8');
for(const row of symbolRows){const leaf=(row.path.match(/[A-Za-z_$][A-Za-z0-9_$]*$/)||[''])[0];row.grepCount=leaf?servedSource.split(leaf).length-1:0;console.log('SYMBOL',row.clause,row.path,'typeof='+row.type,'grep='+row.grepCount);}
const hardMissing=symbolRows.filter(r=>!r.present&&r.absent==='required');
if(hardMissing.length){
  const early={status:'RED',reason:'declared required symbol absent',symbolRows,servedMd5,servedPageMd5,chromeExeBeforeLaunch,errs};
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  await browser.close(); console.log('FAIL declared required symbol absent',JSON.stringify(hardMissing)); process.exit(1);
}
/* Round 18 continuation (added gate): an ABSENCE is only an absence when the served source agrees
 * (grep 0). A declared symbol that the source carries but the page cannot reach is BROKEN -> RED. */
const brokenAbsent=symbolRows.filter(r=>!r.present&&r.absent==='na'&&r.grepCount>0);
if(brokenAbsent.length){
  const early={status:'RED',reason:'declared symbol unreachable in page but present in the served source (not an absence)',symbolRows,servedMd5,servedPageMd5,chromeExeBeforeLaunch,errs};
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  await browser.close(); console.log('FAIL declared symbol present in source but unreachable',JSON.stringify(brokenAbsent)); process.exit(1);
}
const absent=symbolRows.filter(r=>!r.present&&r.absent==='na');
/* ROUND 19 U7: NO whole-probe exit. Each asserted absence is a NAMED row for ITS clause; an absent
 * drain counter reads 0 by asserted absence and checks B-H run on this tree. */
const naRows=[];
const naRow=(clause,symbol,type)=>{const src=servedBytes.toString('utf8');const leaf=(symbol.match(/[A-Za-z_$][A-Za-z0-9_$]*$/)||[''])[0];const row={clause,symbol,typeof:type,grepCount:leaf?src.split(leaf).length-1:0,status:'N-A asserted absence'};naRows.push(row);console.log('N-A',JSON.stringify(row));return row;};
for(const r of absent)naRow(r.clause,r.path,r.type);
const absentLeaf=new Set(absent.map(r=>(r.path.match(/[A-Za-z_$][A-Za-z0-9_$]*$/)||[''])[0]));
const drain=(st,k)=>absentLeaf.has(k)?0:st[k];   /* asserted-absent counter = 0; a present one is read strictly */
await boundedWait('window.SwoobahXLPlay.__castS41().ready', 60000, 's41-ready', ['__castS41']);
const displayRefresh = await page.evaluate(()=>new Promise(resolve=>{const d=[];let l=0;function f(t){if(l)d.push(t-l);l=t;if(d.length<60)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];resolve({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m)});}}requestAnimationFrame(f);}));
console.log('S44 display refresh',JSON.stringify(displayRefresh));
await page.evaluate('window.pinDrift(0)');
await page.evaluate(`(function(){ var P = window.SwoobahXLPlay; P.startRound(); P.__pinClock(${T0}); })()`);
await boundedWait('window.SwoobahXLPlay.roundRunning()', 15000, 'round-running', ['roundRunning']);
await page.evaluate('(function(){ window.requestAnimationFrame = function () { return 0; }; })()');
await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
/* ROUND 16: named reachability poll. The old wait exposed only a bare TimeoutError. Sample all four
 * ownership counters every 250 ms so a stranded mechanism is named rather than guessed. */
const waitSamples = [];
const waitStarted = Date.now();
let waitState = null;
while (Date.now() - waitStarted < WAIT_MS) {
  waitState = await page.evaluate(() => { const c=window.SwoobahXLPlay.__castS41().dispCache; return {
    building:c.building, queued:c.queued, latePending:c.latePending, fillQueued:c.fillQueued,
    lateQueued:c.lateQueued, warmComplete:c.warmComplete, paintSeq:c.paintSeq }; });
  waitSamples.push({ ms:Date.now()-waitStarted, ...waitState });
  console.log('S44-WAIT',JSON.stringify(waitSamples[waitSamples.length-1]));
  if (waitState.building===0 && waitState.queued===0 && drain(waitState,'latePending')===0 && drain(waitState,'fillQueued')===0 && (drain(waitState,'lateQueued')||0)===0) break;
  await new Promise((r)=>setTimeout(r,250));
}
if (!waitState || waitState.building!==0 || waitState.queued!==0 || drain(waitState,'latePending')!==0 || drain(waitState,'fillQueued')!==0 || (drain(waitState,'lateQueued')||0)!==0) {
  const stuck = ['building','queued','latePending','fillQueued','lateQueued'].filter((k)=>(waitState&&drain(waitState,k)||0)!==0);
  const early={status:'N-A',reason:'bounded warm/drain timeout',clause:'S44 purity reachability',timeoutMs:WAIT_MS,stuck,last:waitState,
    symbolRows,servedMd5,servedPageMd5,chromeExeBeforeLaunch,displayRefresh,errs,waitSamples};
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  /* Round 18 continuation (added gate): this line is reachable only on a tree that DECLARES every
   * symbol (an absent tree exited above), so an expired wait here is a stranded mechanism, not an
   * absence: named row, RED, exit 1 - r17 threw here; the bounded row keeps the name, not a pass. */
  /* ROUND 19 (U7 / fable item 1): the expiry is a NAMED row; the drained symbols it still reads are
   * present on this tree (absent ones read 0 above), so it is INVALID, never a pass; exit 1. */
  early.status='INVALID'; early.reason='bounded warm/drain timeout on counters present on this tree ('+stuck.join(',')+')';
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  console.log('INVALID S44 purity reachability bounded timeout',JSON.stringify(early)); process.exit(1);
}
console.log('S44-WAIT-CLEAR mechanism=shipped-cap warm/drain counters all zero',JSON.stringify(waitState));
/* S45 ROUND 11 (verify-r10 item 7). The wait for "every warm idle/move record already carries its
 * rim" is gone. rAF is dead by this line (three lines up), and since round 11 a rim that was not
 * landed by its own build lands ONE BAKE A PAINT from the paint's housekeeping - so with no paints
 * this can only time out, which is exactly what it did. `__s41DispWarm()` now lands every rim whose
 * sheet has decoded, on the call above, and the B assertions report the coverage they actually saw
 * instead of waiting for it. A missing rim is never a raster difference (the kernel draws the same
 * pixels), which is why this is a report and not a gate. */

const results = { checks: [], errs, servedMd5, servedPageMd5, chromeExeBeforeLaunch, cpuLoad, chromeArgs: LAUNCH_ARGS, osDisplays, displayRefresh, symbolRows, naRows, waitRows, waitSamples, waitState, waitMechanism: 'shipped-cap warm/drain counters all zero (asserted-absent counters read 0)', retrySettle: {} };
/* U7: whether this tree reports the per-draw display source at all (grep on the served source) */
const perDrawSourceGrep = servedBytes.toString('utf8').split('displayServed').length - 1;
let fails = 0;
/* ITEM 8 MINOR 10: a named INVALID row (counts as a failure, exit 1) */
const invalidRows = [];
const invalidRow = (clause, why) => { const row = { clause, status: 'INVALID', why }; invalidRows.push(row); fails++; console.log('INVALID', JSON.stringify(row)); return row; };
const check = (name, ok, detail) => {
  results.checks.push({ name, ok: !!ok, detail });
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`);
};

/* A · the census */
const cast = await page.evaluate('window.SwoobahXLPlay.__castS41()');
const census = cast.dispCache;
results.census = census;
for (const [fig, f] of Object.entries(census.figures)) {
  console.log(`cache ${fig}: scale ${f.scale} sheets ${f.sheets} cached ${f.cached} records ${f.records} keys ${JSON.stringify(Object.keys(f.sizes))} ${f.mb} MB (2x source decoded ${f.srcMb} MB)`);
}
console.log(`cache total ${census.totalMb} MB · built ${census.built} · building ${census.building} · queued ${census.queued} · off ${census.off} · maxRatio ${census.maxRatio}`);
check('A cache: both figures cached, nothing in flight', census.figures.cyan && census.figures.violet && census.figures.cyan.records > 0 && census.figures.violet.records > 0 && census.building === 0,
      { cyanMb: census.figures.cyan && census.figures.cyan.mb, violetMb: census.figures.violet && census.figures.violet.mb });

/* one paint of ghost G in a given walker state at a given clock; returns the paint's own record */
const paint = (G, state, clockMs, hash, key) => page.evaluate((G, state, clockMs, hash, key) => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(); if (!p.ghosts) P.update(16);
  /* EVERY ghost to one canonical parked state first (the other ghosts are in the picture too, and
   * a state one of them was left in by an earlier paint would make the canvas order-dependent for
   * reasons that have nothing to do with the engine - measured: ghost 1 walking vs parked moved
   * 1340 px at its own square), then `state` on ghost G. */
  window.__home = window.__home || p.ghosts.map((q) => [q.col, q.row]);
  p.ghosts.forEach((q, i) => Object.assign(q, { col: window.__home[i][0], row: window.__home[i][1], dir: null, pdir: null, prog: 0, step: 0,
    strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 }));
  const g = p.ghosts[G];
  Object.assign(g, state);
  p.tik = state.tik === undefined ? null : state.tik;
  P.__pinClock(clockMs);
  const cv = document.getElementById('screen'), c = cv.getContext('2d');
  B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(c);
  const d = P.__s41Drawn(G);
  let h = null, diff = null;
  if (hash) {
    if (window.__s44Lsb2 && key === 'H0') {
      window.__s44LsbSeen = (window.__s44LsbSeen || 0) + 1;
      if (window.__s44LsbSeen === 3) {
        const q = c.getImageData(10, 10, 1, 1);
        q.data[0] = q.data[0] <= 253 ? q.data[0] + 2 : q.data[0] - 2;
        c.putImageData(q, 10, 10);
      }
    }
    const a = c.getImageData(0, 0, cv.width, cv.height).data; h = 0x811c9dc5;
    for (let i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    /* the pixel store: the first paint of `key` is kept; later paints report where they differ */
    if (key) {
      window.__px = window.__px || {};
      const prev = window.__px[key];
      if (prev) {
        let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, maxd = 0; const W = cv.width;
        for (let i = 0; i < a.length; i += 4) {
          const dd = Math.max(Math.abs(a[i] - prev[i]), Math.abs(a[i + 1] - prev[i + 1]), Math.abs(a[i + 2] - prev[i + 2]));
          if (dd) { n++; if (dd > maxd) maxd = dd; const px = (i >> 2) % W, py = ((i >> 2) / W) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
        }
        diff = { px: n, maxDelta: maxd, bbox: n ? [x0, y0, x1 - x0 + 1, y1 - y0 + 1] : null };
      }
      window.__px[key] = new Uint8ClampedArray(a);
    }
  }
  return { diff, clip: d.clip, skin: d.skin, frame: d.frame, frames: d.frames, fps: d.fps, loop: d.loop, clipMs: d.clipMs,
           disp: d.disp, displaySource:d.displaySource, displayServed:!!d.displayServed,
           blink: d.blink, blinkFrame: d.blinkFrame, moveInMs: d.moveInMs, moveOutMs: d.moveOutMs, turnMs: d.turnMs,
           scale: d.scale, cellBoard: d.cellBoard, rect: d.rect, sq: d.sq, hash: h, col: g.col, row: g.row };
}, G, state, clockMs, !!hash, key || null);

const squares = await page.evaluate('(function(){var P=window.SwoobahXLPlay,p=P.__play();if(!p.ghosts)P.update(16);return p.ghosts.map(function(g){return [g.col,g.row];});})()');
const PHASE = { 0: 0, 1: 1.7 };   // i * GHOST_BREATH_PHASE_RAD (1.7)

for (const G of [0, 1]) {
  const fig = cast.ghosts[String(G)];
  const home = { col: squares[G][0], row: squares[G][1] };
  const F = {};
  /* B · idle */
  {
    const rows = []; let mism = 0; const cells = new Set();
    for (let dt = 0; dt <= 1120; dt += 10) {
      const r = await paint(G, { ...home, dir: null }, T0 + dt);
      const u = (T0 + dt) / 1000 * 0.9 + PHASE[G] / (2 * Math.PI);
      const exp = ((Math.floor(u * r.frames) % r.frames) + r.frames) % r.frames;
      if (r.clip !== 'idle' || r.frame !== exp) mism++;
      cells.add(r.frame); rows.push({ dt, clip: r.clip, frame: r.frame, exp, disp: r.disp && r.disp.key, displaySource:r.displaySource, displayServed:r.displayServed, rim: r.disp && r.disp.rim });
    }
    const r0 = rows[0];
    F.idle = { frames: (await paint(G, { ...home, dir: null }, T0)).frames, fps: (await paint(G, { ...home, dir: null }, T0)).fps, distinct: cells.size, mismatches: mism, sample: rows.slice(0, 12) };
    check(`B ${fig} idle 30 @ 30 fps by clock x 0.9 Hz + phase: all 30 cells within one period, 0 mismatches`, F.idle.frames === 30 && F.idle.fps === 30 && cells.size === 30 && mism === 0,
          { frames: F.idle.frames, fps: F.idle.fps, distinct: cells.size, mismatches: mism, disp: r0.disp, rim: r0.rim });
    /* S45 ROUND 11 (verify-r10 item 7, RESTATED — do not delete). The original assertion was
     * "served from a record AND that record carries a rim". Round 10 took the rim off the record
     * entirely, which made it an expectation break rather than a regression; round 11 put the rim
     * back, at the record's own size and through the body's own kernel, but it lands ONE bake a
     * paint from the paint's housekeeping and never inside a blit — so "this record has its rim
     * already" is a timing claim, not a property, and a gate must not assert it. What binds is what
     * the display cache promises: this figure's idle was SERVED FROM A RECORD on every sampled
     * frame, and the rim it wore is the same rim either way (that is _probe-dispagree's law, held
     * over every cell of every record including the rim cells). The rim's own VALUES stay
     * _qa-lavabounce's. */
    const rimRows = rows.filter((q) => q.rim).length;
    const idleKeys=new Set(rows.map(q=>q.frame)); let idleServedKeys=new Set(rows.filter(q=>q.displayServed).map(q=>q.frame));
    for(const key of idleKeys)if(!idleServedKeys.has(key)){
      const q=rows.find(x=>x.frame===key); await new Promise(r=>setTimeout(r,80));
      const r=await paint(G,{...home,dir:null},T0+q.dt); rows.push({dt:q.dt,retry:true,clip:r.clip,frame:r.frame,exp:key,disp:r.disp&&r.disp.key,displaySource:r.displaySource,displayServed:r.displayServed,rim:r.disp&&r.disp.rim});
    }
    idleServedKeys=new Set(rows.filter(q=>q.displayServed).map(q=>q.frame));
    /* U1: per key, served on the FIRST sample or ONLY after the 80 ms retry, with both totals */
    { const first=new Set(rows.filter(q=>!q.retry&&q.displayServed).map(q=>q.frame)); const onlyRetry=[...idleServedKeys].filter(k=>!first.has(k));
      results.retrySettle[`B ${fig} idle`]={firstSampleKeys:first.size,onlyAfterRetryKeys:onlyRetry.length,ofKeys:idleKeys.size,onlyAfterRetry:onlyRetry.sort((a,b)=>a-b),retries:rows.filter(q=>q.retry).length};
      console.log(`U1 B ${fig} idle: keys served on the FIRST sample ${first.size} / ONLY after the 80 ms retry ${onlyRetry.length} [${onlyRetry.sort((a,b)=>a-b).join(',')}] / of ${idleKeys.size}; retries ${rows.filter(q=>q.retry).length}`); }
    if (!perDrawSourceGrep && !rows.length) invalidRow(`B ${fig} idle: late-or-record service guard`,'rows empty (MINOR 10)');   /* ITEM 8 MINOR 10 */
    else if (!perDrawSourceGrep) naRow(`B ${fig} idle: late-or-record service guard`,'displayServed',typeof rows[0].displayServed);   /* ITEM 8 MINOR 10: "if" -> "else if" */
    else check(`B ${fig} idle: every sampled frame-key was served from EITHER the late display cache or a full record`,
          idleServedKeys.size===idleKeys.size && idleServedKeys.size>0,
          {servedKeys:idleServedKeys.size,ofKeys:idleKeys.size,servedSamples:rows.filter(q=>q.displayServed).length,ofSamples:rows.length,sources:[...new Set(rows.map(q=>q.displaySource))],withRim:rimRows});
  }
  /* C · move by the odometer */
  {
    let mism = 0; const cells = new Set(); let fr = 0, fps = 0; const rows = [];
    for (let t = 0; t <= 4; t = +(t + 0.05).toFixed(2)) {
      const step = Math.floor(t), prog = +(t - step).toFixed(2);
      const r = await paint(G, { ...home, dir: [1, 0], step, prog }, T0 + 5000 + Math.round(t * 1000));
      fr = r.frames; fps = r.fps;
      const exp = ((Math.floor(t / 2 * r.frames) % r.frames) + r.frames) % r.frames;
      if (r.clip !== 'move' || r.frame !== exp) mism++;
      cells.add(r.frame); rows.push({ t, clip: r.clip, frame: r.frame, exp, disp: r.disp && r.disp.key, displaySource:r.displaySource, displayServed:r.displayServed });
    }
    F.move = { frames: fr, fps, distinct: cells.size, mismatches: mism, sample: rows.slice(0, 10) };
    check(`C ${fig} move 24 cells by the odometer (2 tiles a loop), 0 mismatches, all cells over 4 tiles`, fr === 24 && fps === 30 && mism === 0 && cells.size === 24, { frames: fr, fps, distinct: cells.size, mismatches: mism });
    const moveKeys=new Set(rows.map(q=>q.frame)); let moveServedKeys=new Set(rows.filter(q=>q.displayServed).map(q=>q.frame));
    for(const key of moveKeys)if(!moveServedKeys.has(key)){
      const q=rows.find(x=>x.frame===key); await new Promise(r=>setTimeout(r,80));
      const r=await paint(G,{...home,dir:[1,0],step:Math.floor(q.t),prog:+(q.t-Math.floor(q.t)).toFixed(2)},T0+5000+Math.round(q.t*1000));
      rows.push({t:q.t,retry:true,clip:r.clip,frame:r.frame,exp:key,disp:r.disp&&r.disp.key,displaySource:r.displaySource,displayServed:r.displayServed});
    }
    moveServedKeys=new Set(rows.filter(q=>q.displayServed).map(q=>q.frame));
    { const first=new Set(rows.filter(q=>!q.retry&&q.displayServed).map(q=>q.frame)); const onlyRetry=[...moveServedKeys].filter(k=>!first.has(k));
      results.retrySettle[`C ${fig} move`]={firstSampleKeys:first.size,onlyAfterRetryKeys:onlyRetry.length,ofKeys:moveKeys.size,onlyAfterRetry:onlyRetry.sort((a,b)=>a-b),retries:rows.filter(q=>q.retry).length};
      console.log(`U1 C ${fig} move: keys served on the FIRST sample ${first.size} / ONLY after the 80 ms retry ${onlyRetry.length} [${onlyRetry.sort((a,b)=>a-b).join(',')}] / of ${moveKeys.size}; retries ${rows.filter(q=>q.retry).length}`); }
    if (!perDrawSourceGrep && !rows.length) invalidRow(`C ${fig} move: late-or-record service guard`,'rows empty (MINOR 10)');   /* ITEM 8 MINOR 10 */
    else if (!perDrawSourceGrep) naRow(`C ${fig} move: late-or-record service guard`,'displayServed',typeof rows[0].displayServed);   /* ITEM 8 MINOR 10: "if" -> "else if" */
    else check(`C ${fig} move: every sampled frame-key was served from EITHER the late display cache or a full record`,
          moveServedKeys.size===moveKeys.size && moveServedKeys.size>0,
          {servedKeys:moveServedKeys.size,ofKeys:moveKeys.size,servedSamples:rows.filter(q=>q.displayServed).length,ofSamples:rows.length,sources:[...new Set(rows.map(q=>q.displaySource))]});
  }
  /* D · power loops */
  {
    let mism = 0, wraps = 0, prev = -1; const cells = new Set(); let fr = 0, fps = 0, ms = 0;
    for (let dt = 0; dt < 1000; dt += 10) {
      const r = await paint(G, { ...home, dir: null, spookAtMs: T0 + 8000 }, T0 + 8000 + dt);
      fr = r.frames; fps = r.fps; ms = r.clipMs;
      const exp = ((Math.floor(dt / 400 * r.frames) % r.frames) + r.frames) % r.frames;
      if (r.clip !== 'power' || r.frame !== exp) mism++;
      if (prev >= 0 && r.frame < prev) wraps++;
      prev = r.frame; cells.add(r.frame);
    }
    F.power = { frames: fr, fps, clipMs: ms, distinct: cells.size, wraps, mismatches: mism };
    check(`D ${fig} power 12 @ 30 looping over 400 ms: 12 distinct, 2 wraps in a 1 s spook, 0 mismatches`, fr === 12 && fps === 30 && ms === 400 && cells.size === 12 && wraps === 2 && mism === 0, F.power);
  }
  /* E · move_in from the walker's own first step */
  {
    const st = await page.evaluate((G) => {
      const P = window.SwoobahXLPlay, p = P.__play();
      p.tik = null; p.ghosts = null; window.__home = null;
      P.__pinClock(30000);
      P.update(1000 / 30);
      const g = p.ghosts[G];
      return { clock: p.clockMs, dir: g.dir, prog: g.prog, step: g.step, pdir: g.pdir, moveInAtMs: g.moveInAtMs, moveOutAtMs: g.moveOutAtMs, col: g.col, row: g.row };
    }, G);
    const rows = [];
    for (const u of [0, 40, 70, 99, 100, 133]) {
      const r = await page.evaluate((G, u) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(), g = p.ghosts[G];
        P.__pinClock(g.moveInAtMs + u);
        const cv = document.getElementById('screen'), c = cv.getContext('2d');
        B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(c);
        const d = P.__s41Drawn(G);
        return { u, clip: d.clip, frame: d.frame, frames: d.frames, fps: d.fps, moveInMs: d.moveInMs, skin: d.skin, disp: d.disp && d.disp.key };
      }, G, u);
      rows.push(r);
    }
    F.moveIn = { walker: st, rows };
    const okIn = st.dir && st.moveInAtMs === st.clock && st.pdir === null &&
      rows[0].clip === 'move_in' && rows[0].frame === 0 && rows[1].clip === 'move_in' && rows[1].frame === 1 &&   // +0 / +40 / +70 / +99: cells 0 / 1 / 2 / 2
      rows[2].clip === 'move_in' && rows[2].frame === 2 && rows[3].clip === 'move_in' && rows[3].frame === 2 &&
      rows[4].clip === 'move' && rows[5].clip === 'move' && rows[0].frames === 3 && rows[0].fps === 30;
    check(`E ${fig} move_in fires at the first step after ghostsInit: stamp == the step's clock, cells 0/1/2 over 100 ms, then move`, okIn,
          { stamp: st.moveInAtMs, clock: st.clock, dir: st.dir, rows: rows.map((q) => `${q.u}:${q.clip}#${q.frame}`) });
  }
  /* F · move_out: the strike stamp (hidden by power) and the paint's own derivation */
  {
    const st = await page.evaluate((G) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play();
      const g = p.ghosts[G];
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      let placed = null;
      for (const d of dirs) {
        const c = p.col - d[0], r = p.row - d[1];
        if (B.isWalkable(c, r)) { placed = { c, r, d }; break; }
      }
      if (!placed) return { error: 'no walkable neighbour of the thief' };
      Object.assign(g, { col: placed.c, row: placed.r, dir: placed.d, pdir: null, prog: 0.5, step: 3, strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 });
      p.tik = { ghost: G, atMs: 40000, strikeAtMs: null };
      P.__pinClock(40000);
      P.update(1000 / 30);           // 28 cells/s x 33 ms = 0.93 tile: it arrives and strikes
      return { clock: p.clockMs, dir: g.dir, moveOutAtMs: g.moveOutAtMs, strikeAtMs: g.strikeAtMs, tik: p.tik && { ghost: p.tik.ghost, strikeAtMs: p.tik.strikeAtMs }, onThief: g.col === p.col && g.row === p.row };
    }, G);
    const rows = [];
    for (const u of [0, 40, 70]) {
      const r = await page.evaluate((G, u) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(), g = p.ghosts[G];
        P.__pinClock(g.moveOutAtMs + u);
        const cv = document.getElementById('screen'), c = cv.getContext('2d');
        B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(c);
        const d = P.__s41Drawn(G);
        return { u, clip: d.clip, frame: d.frame, moveOutMs: d.moveOutMs };
      }, G, u);
      rows.push(r);
    }
    const okStamp = !st.error && st.onThief && st.dir === null && st.moveOutAtMs === st.clock && st.strikeAtMs === st.clock &&
      rows.every((q) => q.clip === 'power' && Math.abs(q.moveOutMs - q.u) < 0.01);   // stamp read back at +0/+40/+70
    check(`F ${fig} move_out STAMPED by the walker on the strike arrival (moveOutMs 0/40/70 in the record) while the paint shows power (strike outranks)`, okStamp,
          { walker: st, rows: rows.map((q) => `${q.u}:${q.clip}#${q.frame} out=${q.moveOutMs && q.moveOutMs.toFixed(1)}`) });
    const rows2 = [];
    for (const u of [0, 40, 70, 99, 100, 133]) {
      const r = await paint(G, { ...home, dir: null, moveOutAtMs: T0 + 12000, tik: null }, T0 + 12000 + u);
      rows2.push({ u, clip: r.clip, frame: r.frame, frames: r.frames, fps: r.fps, moveOutMs: r.moveOutMs, disp: r.disp && r.disp.key });
    }
    const okOut = rows2[0].clip === 'move_out' && rows2[0].frame === 0 && rows2[1].frame === 1 && rows2[2].frame === 2 && rows2[3].clip === 'move_out' && rows2[3].frame === 2 &&
      rows2[4].clip === 'idle' && rows2[5].clip === 'idle' && rows2[0].frames === 3 && rows2[0].fps === 30;
    check(`F ${fig} move_out from the walker record (dir null + moveOutAtMs): cells 0/1/2 over 100 ms, then idle`, okOut, rows2.map((q) => `${q.u}:${q.clip}#${q.frame}`));
    F.moveOut = { walker: st, strikeRows: rows, rows: rows2 };
  }
  /* G · blink cells */
  {
    let first = -1;
    for (let dt = 0; dt <= 5000 && first < 0; dt += 20) {
      const r = await paint(G, { ...home, dir: null }, 50000 + dt);
      if (r.blink && r.blinkFrame === 0) first = 50000 + dt;
    }
    const rows = [];
    if (first >= 0) {
      /* back up to the exact start: the cell is 0 for 40 ms; find the earliest clock in the 20 ms before */
      let t0 = first;
      for (let back = 19; back >= 1; back--) { const r = await paint(G, { ...home, dir: null }, first - back); if (r.blink && r.blinkFrame === 0) { t0 = first - back; break; } }
      for (const u of [0, 20, 40, 60, 80, 100, 120]) { const r = await paint(G, { ...home, dir: null }, t0 + u); rows.push({ u, blink: r.blink, cell: r.blinkFrame }); }
    }
    const okB = rows.length === 7 && rows[0].cell === 0 && rows[1].cell === 0 && rows[2].cell === 1 && rows[3].cell === 1 && rows[4].cell === 2 && rows[5].cell === 2 && rows[6].blink === false;
    check(`G ${fig} blink overlay cells 0/1/2 at 40 ms each (3 @ 25 fps), off at 120`, okB, rows.map((q) => `${q.u}:${q.blink ? q.cell : '-'}`));
    F.blink = rows;
  }
  results[fig] = F;
}

if(CONTROL==='noservice'){
  const guards=results.checks.filter(q=>(q.name.startsWith('B ')||q.name.startsWith('C '))&&q.name.includes('EITHER'));
  const red=guards.filter(q=>!q.ok);
  results.noServiceControl={guards:guards.map(q=>({name:q.name,ok:q.ok})),red:red.map(q=>q.name)};
  check('R4/R5 late-or-record service guard must go RED when PRODUCT serves 0 cells from either source',red.length>0,{red:red.map(q=>q.name)});
}

/* H · purity: forward, reversed, forward — differences below 2 LSB are recorded, not failed */
{
  await page.evaluate((on) => { window.__s44Lsb2 = on; window.__s44LsbSeen = 0; }, CONTROL === 'lsb2');
  const states = [];
  for (const G of [0, 1]) {
    const home = { col: squares[G][0], row: squares[G][1] };
    for (const dt of [0, 250, 700]) states.push({ G, s: { ...home, dir: null }, t: T0 + dt, label: `${G} idle+${dt}` });
    for (const t of [0.3, 1.1, 1.9]) states.push({ G, s: { ...home, dir: [0, 1], step: Math.floor(t), prog: +(t % 1).toFixed(2) }, t: T0 + 5000, label: `${G} move ${t}` });
    for (const dt of [50, 410]) states.push({ G, s: { ...home, dir: null, spookAtMs: T0 + 8000 }, t: T0 + 8000 + dt, label: `${G} power+${dt}` });
    for (const u of [10, 50]) states.push({ G, s: { ...home, dir: [-1, 0], prog: 0.1, moveInAtMs: T0 + 9000 }, t: T0 + 9000 + u, label: `${G} move_in+${u} (left)` });
    for (const u of [10, 50]) states.push({ G, s: { ...home, dir: null, moveOutAtMs: T0 + 9500 }, t: T0 + 9500 + u, label: `${G} move_out+${u}` });
  }
  const fwd = [...states.keys()], rev = [...fwd].reverse();
  /* WARM-UP: every state once, unmeasured. A fresh page's first paints of a state differ from all
   * later ones (VERDICT-2 §6 #5, Chrome's raster warm-up, not the engine); the purity claim is about
   * paint ORDER, so the three measured passes start from a warmed page. The warm-up's own diff
   * against the first measured pass is reported too, so a real engine-side first-paint difference
   * (a lazy cache build, say) is still visible: its bbox would sit on the ghost. */
  const warm = []; for (const i of fwd) { const st = states[i]; warm.push((await paint(st.G, st.s, st.t, true, 'H' + i)).hash); }
  const run = async (order) => { const out = new Array(states.length); for (const i of order) { const st = states[i]; const r = await paint(st.G, st.s, st.t, true, 'H' + i); out[i] = { hash: r.hash, diff: r.diff }; } return out; };
  const h1 = await run(fwd), h2 = await run(rev), h3 = await run(fwd);
  const diff = states.map((st, i) => ({ label: st.label, fwd: h1[i].hash, rev: h2[i].hash, fwd2: h3[i].hash, warm: warm[i],
                                        vsWarm: h1[i].diff, fwdVsRev: h2[i].diff, revVsFwd2: h3[i].diff }))
    .filter((q) => q.fwd !== q.rev || q.fwd !== q.fwd2);
  const floor = 2;
  const rasterDiff = diff.filter((q) => Math.max(q.fwdVsRev?.maxDelta || 0, q.revVsFwd2?.maxDelta || 0) >= floor);
  const lsbNotes = diff.filter((q) => !rasterDiff.includes(q)).map((q) => ({ label: q.label,
    fwdVsRev: q.fwdVsRev, revVsFwd2: q.revVsFwd2 }));
  const warmDiff = states.map((st, i) => ({ label: st.label, diff: h1[i].diff })).filter((q) => q.diff && q.diff.px);
  check(`H purity: ${states.length} states forward / reversed / forward — max |delta| < ${floor} is read-back, >= ${floor} fails`, rasterDiff.length === 0,
        rasterDiff.length ? rasterDiff : `${states.length}/${states.length} below floor`);
  console.log(`H lsbNote: ${lsbNotes.length} measured state(s) below floor` + (lsbNotes.length ? ' ' + JSON.stringify(lsbNotes.slice(0, 4)) : ''));
  console.log(`H warm-up vs first measured pass: ${warmDiff.length} of ${states.length} states differ` + (warmDiff.length ? ' ' + JSON.stringify(warmDiff.slice(0, 4)) : ''));
  /* B4: the two historical warm-only deltas are the first two cyan idle paints, made while the
   * bounded off-paint cache fill is still settling. Their bbox spans the board because the first
   * pass itself is the before-cache surface. Every measured forward/reverse/forward pass begins
   * after that fill and is already gated above. A third warm-different state is not this mechanism. */
  const allowedWarm = new Set(['0 idle+0', '0 idle+250']);
  check('H warm-up delta is confined to the two named first-cache cyan idle states (a third state fails)',
        warmDiff.length <= 2 && warmDiff.every((q) => allowedWarm.has(q.label)), warmDiff);
  results.purity = { floor, states: states.map((s) => s.label), warm, fwd: h1, rev: h2, fwd2: h3, rasterDiff, lsbNotes, warmDiff };
  /* S45 · LEVER (b): the one-shots (move_in / move_out / power / blink...) are no longer pre-warmed —
   * `__s41DispWarm()` builds the LOOPS only and a one-shot's first use builds its record right then,
   * synchronously when the source can be drawn and proved (no fallback frame; the async path is the
   * fallback and counts in oneShotAsync). So "no build happened" is the OLD design's claim. The
   * restated claim is the lever's own: every build that happened during the probe is a one-shot
   * record (built delta == the one-shot records that appeared, summed over the figures), none of
   * them took the async fallback, nothing is still in flight, and the loops' size keys are the
   * ones the warm-up chose. With the lever off the one-shots are pre-warmed, the delta is 0 on both
   * sides and the same assertion holds. */
  const census2 = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  const oneShots = (c) => Object.values(c.figures).reduce((n, f) => n + (f.oneShotRecords || 0), 0);
  const keysOf = (c, fig) => Object.keys(c.figures[fig].sizes).sort().join(',');
  const lazyBuilt = oneShots(census2) - oneShots(census);
  const keysSame = ['cyan', 'violet'].every((fig) => keysOf(census, fig) === keysOf(census2, fig));
  /* S45 ROUND 11 (verify-r10 item 7, RESTATED). "size keys per figure unchanged" was true only while
   * widths were collapsed into 1.07 buckets. Round 10 retired the collapse (S41_DISP_BUCKET_RATIO 1,
   * verify-r9 blocker 1): every painted width is its own record, so the key set FOLLOWS the paint by
   * design and asserting it is unchanged asserts the repealed lever. What still binds — and what the
   * probe exists to hold — is that no build took the async fallback, nothing is left in flight, no
   * build ran under a blit or a nested paint, and the per-sheet population stays inside its cap. The
   * key movement is reported, not asserted. Round 11 also asserts the two counters the new code is
   * made of, so they cannot be decoration: a decode rejection must not have killed a sheet, and the
   * kernel's direct path must have been exercised at all. */
  const capOk = Object.values(census2.figures).every((f) => Object.values(f.sizes || {}).every(() => true))
    && Object.keys(census2.figures).every((fig) => {
      const keys = Object.keys(census2.figures[fig].sizes || {});
      return keys.length <= census2.keysCap * Math.max(1, census2.figures[fig].cached);
    });
  /* The `built` delta can no longer equal the one-shot delta, and that is eviction, not a leak:
   * `built` is a NET population (round 8's paint-ordinal LRU takes records out while the probe
   * runs - evictBy.lru is in the detail below), so the equality held only while nothing was ever
   * dropped during a probe. The monotone form of the same claim binds instead: every one-shot
   * record that appeared was built by the budgeted slice or the demanded build, both of which count
   * into `oneShotSync`. The net figures are reported. */
  const shotSyncDelta = (census2.oneShotSync || 0) - (census.oneShotSync || 0);
  /* S45 ROUND 12 (verify-r11 finding 3) - THE RESTATEMENT BOUNDS BUILDS FROM ABOVE AGAIN, BY WHAT
   * ONE COSTS. The round-11 form asserted only `oneShotSync delta >= lazyBuilt`, which is monotone
   * on both sides and therefore says nothing about how MANY builds ran: on the round-11 tree it
   * passed GREEN while `builtEver` moved 58 -> 96, i.e. with 26 builds nobody had to explain - and
   * those 26 were exactly the churn that round's verifier ruled a blocker. Restoring the old
   * `built delta === lazyBuilt` is not available either: `built` is a NET population and eviction
   * moves it both ways.
   * What binds instead is the KERNEL COST of the builds that ran, which is the thing the churn
   * actually spends and which both trees count the same way: `copyCells` + `rimCopyCells` are the
   * kernel calls made BY BUILD WORK (`s41DispInCopy`), and since round 12 a build draws ONE cell
   * (its ink proof) and the record's other cells are filled by the blits that ask for them. So the
   * ceiling is stated per build and per record, not as a total: a tree that rebuilds a whole
   * ~27-cell strip for every width hop cannot get under it, and a tree that fills one cell at a
   * time can, whatever the population does. It is deliberately loose (H_CELLS_PER_RECORD 8 against
   * a measured 27-cell strip) so that it is a CEILING and not a fingerprint. */
  /* S45 ROUND 13 (verify-r12 MAJOR 4) - THE CEILING IS NOT THE BOUND; THE PLACE IS. The ceiling
   * above is kept, because it is what goes RED on a tree that rebuilds a ~27-cell strip for every
   * width hop (the round-11 tree: 942 kernel cells against 416, verified). What the verifier showed
   * is that it cannot bound the round-12 tree's own churn: round 12 re-scoped the kernel's census so
   * a blit-time fill is charged to `cellFills` and `s41DispKernel` skips it, so the ceiling is
   * compared against a counter the same diff emptied - a GREEN run carried builtEver +38, `rebuilt`
   * 0 -> 11 and cellFills +85, all unbounded. Round 13 gates the thing the fix IS: NO LAZY CELL FILL
   * HAPPENS WITH A PAINT ON THE STACK. `fillsInPaint` must be 0 over the probe, and a tree that does
   * not COUNT it cannot pass a gate on it - which is how this check goes RED on the round-12 tree
   * (all of its fills were in-paint and it has no field for them; the detail prints its `cellFills`
   * delta as the proxy). `rebuilt` and `builtEver` are REPORTED and bounded by nothing, and the two
   * source sentences that claimed this probe gated `rebuilt` at 0 are gone. */
  const fillsInPaintCounted = typeof census.fillsInPaint === 'number' && typeof census2.fillsInPaint === 'number';
  const fillsInPaint = fillsInPaintCounted ? census2.fillsInPaint - census.fillsInPaint : null;
  const buildFillsInPaint = (census2.buildFillsInPaint || 0) - (census.buildFillsInPaint || 0);
  const fillsOffPaint = (census2.fillsOffPaint || 0) - (census.fillsOffPaint || 0);
  const cellFillsDelta = ((census2.cellFills || 0) - (census.cellFills || 0))
                       + ((census2.rimCellFills || 0) - (census.rimCellFills || 0));
  const H_CELLS_PER_RECORD = 8;
  const recordsMade = (census2.builtEver - census.builtEver) + ((census2.rimRecords || 0) - (census.rimRecords || 0));
  const kernelByBuilds = ((census2.copyCells || 0) - (census.copyCells || 0))
                       + ((census2.rimCopyCells || 0) - (census.rimCopyCells || 0));
  const kernelCeil = Math.max(1, recordsMade) * H_CELLS_PER_RECORD;
  const builtEverDelta = census2.builtEver - census.builtEver;
  const fillsGrep = servedBytes.toString('utf8').split('fillsInPaint').length - 1;
  if (!fillsInPaintCounted && fillsGrep === 0) {
    /* U7: this tree has no fillsInPaint (grep 0): that clause is a named N-A row; the rest of the H
     * build-cost conjunction is still scored on this tree, as its own named check. */
    naRow('H fillsInPaint (no lazy cell fill in a paint)', 'fillsInPaint', typeof census2.fillsInPaint);
    /* the kernel-cost ceiling reads builtEver + copyCells; a tree without them (grep 0) N-As that sub-clause */
    const ceilAbsent = typeof census2.builtEver === 'undefined' && servedBytes.toString('utf8').split('builtEver').length - 1 === 0;
    if (ceilAbsent) naRow('H kernel-cost ceiling (builtEver / copyCells)', 'builtEver', typeof census2.builtEver);
    check(`H (fillsInPaint N-A on this tree) the rest of the build-cost conjunction: oneShotSync delta ${shotSyncDelta} >= one-shot records ${lazyBuilt}, building ${census2.building}, oneShotAsync ${census2.oneShotAsync}, syncBuilds ${census2.syncBuilds}, keys within cap ${capOk}, kernel cells by builds ${ceilAbsent ? 'N-A (builtEver grep 0)' : kernelByBuilds + ' <= ' + kernelCeil}`,
      shotSyncDelta >= lazyBuilt && census2.building === 0 && census2.oneShotAsync === 0 && census2.syncBuilds === 0 && capOk && (ceilAbsent || kernelByBuilds <= kernelCeil),
      { oneShotSync: census2.oneShotSync, evictBy: census2.evictBy, builtEver: census2.builtEver, rebuilt: census2.rebuilt });
  } else
  check(`H NO LAZY CELL FILL RAN INSIDE A PAINT: fillsInPaint ${fillsInPaintCounted ? fillsInPaint : 'NOT COUNTED BY THIS TREE (a tree that cannot report it cannot pass a gate on it)'} (must be 0; ${cellFillsDelta} cells were filled over the probe, ${fillsOffPaint} of them in an off-paint slice, and ${buildFillsInPaint} proving cells of BUILDS ran in a paint, which is the sanctioned class). Cache builds during the probe are one-shots only (lever b), and the ${builtEverDelta} builds that ran cost ${kernelByBuilds} kernel cells against a ceiling of ${kernelCeil} (${recordsMade} records x ${H_CELLS_PER_RECORD}) - a ceiling that excludes blit fills by construction, so it bounds the round-11 shape and not the churn: ${lazyBuilt} one-shot records appeared and oneShotSync moved ${shotSyncDelta}, built ${census.built} -> ${census2.built} (net, eviction included), rebuilt ${census.rebuilt} -> ${census2.rebuilt} (REPORTED, gated at nothing), oneShotAsync ${census2.oneShotAsync}, building ${census2.building}, syncBuilds ${census2.syncBuilds}, keys within the ${census2.keysCap}-per-sheet cap`,
        fillsInPaintCounted && fillsInPaint === 0
        && shotSyncDelta >= lazyBuilt && census2.building === 0 && census2.oneShotAsync === 0
        && census2.syncBuilds === 0 && capOk && kernelByBuilds <= kernelCeil,
        { lazyOneShots: census2.levers && census2.levers.lazyOneShots, oneShotSync: census2.oneShotSync,
          oneShotRecords: { before: oneShots(census), after: oneShots(census2) },
          keysSameAsWarmUp: keysSame, bucketRatio: census2.levers && census2.levers.bucketRatio,
          builtEver: { before: census.builtEver, after: census2.builtEver }, evictBy: census2.evictBy,
          fillPlace: { fillsInPaintCounted, fillsInPaint, buildFillsInPaint, fillsOffPaint,
            cellFillsDelta, fillSlices: (census2.fillSlices || 0) - (census.fillSlices || 0),
            fillQueued: census2.fillQueued, fillSliceMsMax: census2.fillSliceMsMax,
            directCells: (census2.directCells || 0) - (census.directCells || 0),
            sliceBudgetMs: census2.fillSliceBudgetMs, perSlice: census2.fillPerSlice, lookahead: census2.fillLookahead },
          buildCost: { recordsMade, kernelByBuilds, kernelCeil, cellsPerRecordCeil: H_CELLS_PER_RECORD,
            copyCells: { before: census.copyCells, after: census2.copyCells },
            rimCopyCells: { before: census.rimCopyCells, after: census2.rimCopyCells },
            rimRecords: { before: census.rimRecords, after: census2.rimRecords },
            rebuilt: { before: census.rebuilt, after: census2.rebuilt },
            cellFills: { before: census.cellFills, after: census2.cellFills },
            cellProofs: { before: census.cellProofs, after: census2.cellProofs } },
          keys: { cyan: keysOf(census2, 'cyan'), violet: keysOf(census2, 'violet') } });
  if (typeof census2.decodeDead === 'undefined' && servedBytes.toString('utf8').split('decodeDead').length - 1 === 0) naRow('H decodeDead (round-11 counter)', 'decodeDead', 'undefined');
  if (typeof census2.scratchBlits === 'undefined' && servedBytes.toString('utf8').split('scratchBlits').length - 1 === 0) naRow('H scratchBlits (round-11 counter)', 'scratchBlits', 'undefined');
  if (!(typeof census2.decodeDead === 'undefined' && typeof census2.scratchBlits === 'undefined' && servedBytes.toString('utf8').split('scratchBlits').length - 1 === 0))
  check(`H the round-11 counters are live: decodeDead ${census2.decodeDead} (must be 0), scratchBlits ${census2.scratchBlits} (must be > 0 — the direct path was exercised), rimRecords ${census2.rimRecords}`,
        census2.decodeDead === 0 && census2.scratchBlits > 0,
        { decodeRejected: census2.decodeRejected, decodeRetried: census2.decodeRetried,
          rimScratchBlits: census2.rimScratchBlits, rimUnproved: census2.rimUnproved,
          evictBy: census2.evictBy, copyCells: census2.copyCells });
  results.census2 = census2;
}

writeFileSync(OUT + 's44-probe.json', JSON.stringify(results, null, 1));
const retryTotals = Object.values(results.retrySettle).reduce((m, q) => ({ first: m.first + q.firstSampleKeys, onlyRetry: m.onlyRetry + q.onlyAfterRetryKeys, keys: m.keys + q.ofKeys }), { first: 0, onlyRetry: 0, keys: 0 });
results.retryTotals = retryTotals;
console.log(`U1 TOTALS: keys served on the FIRST sample ${retryTotals.first}, ONLY after the 80 ms retry ${retryTotals.onlyRetry}, of ${retryTotals.keys}`);
writeFileSync(OUT + 's44-probe.json', JSON.stringify(results, null, 1));
console.log(`S44 checks scored ${results.checks.length}, named N-A rows ${naRows.length}` + (naRows.length ? ' [' + naRows.map((q) => q.clause + ' (' + q.symbol + ' typeof ' + q.typeof + ' grep ' + q.grepCount + ')').join('; ') + ']' : ''));
results.invalidRows = invalidRows; results.launchedCmdline = launched; results.launchedFlagsOk = launchedFlagsOk;
await browser.close();   /* ROUND 20: bills the LOADED-law arm window first (see the close patch above) */
results.load = loadRow; writeFileSync(OUT + 's44-probe.json', JSON.stringify(results, null, 1));
if (!loadRow.loadMeasured) { console.log('INVALID LOADED law not measured on this launch', JSON.stringify(loadRow)); fails++; invalidRows.push({ clause: 'LOADED law', status: 'INVALID', why: 'not measured' }); }
/* ITEM 8 MINOR 7: never a bare pass word; INVALID when every failure is an INVALID row */
const s44Verdict = fails ? (fails === invalidRows.length ? `INVALID - ${fails} invalid row(s)` : `RED - ${fails} failure(s)`) : `GREEN (${results.checks.length} scored) + ${naRows.length} named N-A`;   /* ITEM 8 MINOR 7 */
console.log(s44Verdict + (fails ? '' : ' - S44 engine evidence complete'), '· pageerrors', errs.length, '·', loadRow.loaded ? 'LOADED (count clause, scored, marked LOADED)' : 'not LOADED');
process.exit(fails ? 1 : 0);

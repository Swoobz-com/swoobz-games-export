p='tools/s41/_probe-s44.mjs'
s=open(p,encoding='utf-8',newline='').read()
assert '\r\n' not in s
def rep(a,b,n=1):
    global s
    c=s.count(a); assert c==n,(a[:90],c); s=s.replace(a,b)

rep(""" * Never asserts money. Exit 1 on any failure. */""",""" * Never asserts money. Exit 1 on any failure.
 *
 * S45 ROUND 19 (BRIEF-R19): U7 - absence is per CLAUSE. The absent drain counters (dispCache.latePending
 * / fillQueued / lateQueued) are read as 0 by ASSERTED absence (typeof undefined AND grep 0 on the served
 * source) and checks B-H RUN on such a tree; a clause whose own symbol is absent writes a NAMED N-A row
 * (clause, symbol, typeof, grep); every bounded wait writes a named row on expiry (N-A when its symbols
 * are asserted absent, INVALID everywhere else, exit 1). U1 - the 80 ms one-retry stays, and every key
 * now says whether it was served on the FIRST sample or ONLY after the retry, with both totals. The
 * Chrome flags law is in the launch args. */""")
rep("""const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
});""","""const CHROME_FLAGS = ['--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'];
const LAUNCH_ARGS = ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', ...CHROME_FLAGS];
const cpuLoad = (() => { try { return Number(execSync('powershell -NoProfile -Command "(Get-CimInstance Win32_Processor|Measure-Object -Property LoadPercentage -Average).Average"', { encoding: 'utf8' }).trim()); } catch (e) { return -1; } })();
const osDisplays = (() => { try { return execSync('powershell -NoProfile -Command "Get-CimInstance Win32_VideoController|Select Name,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate,Status|ConvertTo-Json -Compress"', { encoding: 'utf8' }).trim(); } catch (e) { return 'unavailable'; } })();
console.log('S44 launch', JSON.stringify({ utc: new Date().toISOString(), cpuLoad, chromeArgs: LAUNCH_ARGS, chromeFlagsOk: CHROME_FLAGS.every((f) => LAUNCH_ARGS.includes(f)), osDisplays }));
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: [...LAUNCH_ARGS],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
});
/* U7 / fable item 1: a bounded wait names itself on expiry - N-A when every symbol it reads is
 * asserted absent (grep 0 on the served source), INVALID everywhere else; a crash is not an absence. */
const waitRows = [];
const boundedWait = async (expr, ms, clause, syms) => {
  try { await page.waitForFunction(expr, { timeout: ms }); return true; }
  catch (e) {
    const src = servedBytes.toString('utf8');
    const rows = (syms || []).map((q) => ({ symbol: q, grep: src.split(q).length - 1 }));
    const absentAll = rows.length > 0 && rows.every((q) => q.grep === 0);
    const row = { clause, expr, timeoutMs: ms, symbols: rows, status: absentAll ? 'N-A asserted absence (bounded wait expired)' : 'INVALID bounded wait expired', error: String(e && e.message || e).split('\\n')[0] };
    waitRows.push(row); console.log('WAIT-EXPIRED', JSON.stringify(row));
    if (!absentAll) { writeFileSync(OUT + 's44-probe.json', JSON.stringify({ status: 'INVALID', reason: 'bounded wait expired', row, waitRows }, null, 2)); await browser.close(); process.exit(1); }
    return false;
  }
};""")
rep("""await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });""","""await boundedWait('window.BOARD_XL_READY === true', 30000, 'board-ready', ['BOARD_XL_READY']);
await boundedWait('window.SwoobahBoardXL.pelletsReady()', 30000, 'pellets-ready', ['pelletsReady']);
await boundedWait('window.SwoobahXLPlay.__artReady().all', 60000, 'art-ready', ['__artReady']);""")
rep("""const absent=symbolRows.filter(r=>!r.present&&r.absent==='na');
if(absent.length){
  const early={status:'N-A',reason:'asserted product-symbol absence',symbolRows,servedMd5,servedPageMd5,chromeExeBeforeLaunch,errs};
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  await browser.close(); console.log('N-A asserted absence',JSON.stringify(absent)); process.exit(0);
}
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });""","""const absent=symbolRows.filter(r=>!r.present&&r.absent==='na');
/* ROUND 19 U7: NO whole-probe exit. Each asserted absence is a NAMED row for ITS clause; an absent
 * drain counter reads 0 by asserted absence and checks B-H run on this tree. */
const naRows=[];
const naRow=(clause,symbol,type)=>{const src=servedBytes.toString('utf8');const leaf=(symbol.match(/[A-Za-z_$][A-Za-z0-9_$]*$/)||[''])[0];const row={clause,symbol,typeof:type,grepCount:leaf?src.split(leaf).length-1:0,status:'N-A asserted absence'};naRows.push(row);console.log('N-A',JSON.stringify(row));return row;};
for(const r of absent)naRow(r.clause,r.path,r.type);
const absentLeaf=new Set(absent.map(r=>(r.path.match(/[A-Za-z_$][A-Za-z0-9_$]*$/)||[''])[0]));
const drain=(st,k)=>absentLeaf.has(k)?0:st[k];   /* asserted-absent counter = 0; a present one is read strictly */
await boundedWait('window.SwoobahXLPlay.__castS41().ready', 60000, 's41-ready', ['__castS41']);""")
rep("""await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });""","""await boundedWait('window.SwoobahXLPlay.roundRunning()', 15000, 'round-running', ['roundRunning']);""")
rep("""  if (waitState.building===0 && waitState.queued===0 && waitState.latePending===0 && waitState.fillQueued===0 && (waitState.lateQueued||0)===0) break;""",
"""  if (waitState.building===0 && waitState.queued===0 && drain(waitState,'latePending')===0 && drain(waitState,'fillQueued')===0 && (drain(waitState,'lateQueued')||0)===0) break;""")
rep("""if (!waitState || waitState.building!==0 || waitState.queued!==0 || waitState.latePending!==0 || waitState.fillQueued!==0 || (waitState.lateQueued||0)!==0) {
  const stuck = ['building','queued','latePending','fillQueued','lateQueued'].filter((k)=>(waitState&&waitState[k]||0)!==0);""","""if (!waitState || waitState.building!==0 || waitState.queued!==0 || drain(waitState,'latePending')!==0 || drain(waitState,'fillQueued')!==0 || (drain(waitState,'lateQueued')||0)!==0) {
  const stuck = ['building','queued','latePending','fillQueued','lateQueued'].filter((k)=>(waitState&&drain(waitState,k)||0)!==0);""")
rep("""  early.status='RED'; early.reason='bounded warm/drain timeout on a tree that declares every symbol';
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  console.log('FAIL S44 purity reachability bounded timeout on a declaring tree',JSON.stringify(early)); process.exit(1);""","""  /* ROUND 19 (U7 / fable item 1): the expiry is a NAMED row; the drained symbols it still reads are
   * present on this tree (absent ones read 0 above), so it is INVALID, never a pass; exit 1. */
  early.status='INVALID'; early.reason='bounded warm/drain timeout on counters present on this tree ('+stuck.join(',')+')';
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  console.log('INVALID S44 purity reachability bounded timeout',JSON.stringify(early)); process.exit(1);""")
rep("""const results = { checks: [], errs, servedMd5, servedPageMd5, chromeExeBeforeLaunch, displayRefresh, symbolRows, waitSamples, waitState, waitMechanism: 'shipped-cap warm/drain counters all zero' };""",
"""const results = { checks: [], errs, servedMd5, servedPageMd5, chromeExeBeforeLaunch, cpuLoad, chromeArgs: LAUNCH_ARGS, osDisplays, displayRefresh, symbolRows, naRows, waitRows, waitSamples, waitState, waitMechanism: 'shipped-cap warm/drain counters all zero (asserted-absent counters read 0)', retrySettle: {} };
/* U7: whether this tree reports the per-draw display source at all (grep on the served source) */
const perDrawSourceGrep = servedBytes.toString('utf8').split('displayServed').length - 1;""")
# B idle guard: U1 print + U7 N-A
rep("""    idleServedKeys=new Set(rows.filter(q=>q.displayServed).map(q=>q.frame));
    check(`B ${fig} idle: every sampled frame-key was served from EITHER the late display cache or a full record`,
          idleServedKeys.size===idleKeys.size && idleServedKeys.size>0,
          {servedKeys:idleServedKeys.size,ofKeys:idleKeys.size,servedSamples:rows.filter(q=>q.displayServed).length,ofSamples:rows.length,sources:[...new Set(rows.map(q=>q.displaySource))],withRim:rimRows});""",
"""    idleServedKeys=new Set(rows.filter(q=>q.displayServed).map(q=>q.frame));
    /* U1: per key, served on the FIRST sample or ONLY after the 80 ms retry, with both totals */
    { const first=new Set(rows.filter(q=>!q.retry&&q.displayServed).map(q=>q.frame)); const onlyRetry=[...idleServedKeys].filter(k=>!first.has(k));
      results.retrySettle[`B ${fig} idle`]={firstSampleKeys:first.size,onlyAfterRetryKeys:onlyRetry.length,ofKeys:idleKeys.size,onlyAfterRetry:onlyRetry.sort((a,b)=>a-b),retries:rows.filter(q=>q.retry).length};
      console.log(`U1 B ${fig} idle: keys served on the FIRST sample ${first.size} / ONLY after the 80 ms retry ${onlyRetry.length} [${onlyRetry.sort((a,b)=>a-b).join(',')}] / of ${idleKeys.size}; retries ${rows.filter(q=>q.retry).length}`); }
    if (!perDrawSourceGrep) naRow(`B ${fig} idle: late-or-record service guard`,'displayServed',typeof rows[0].displayServed);
    else check(`B ${fig} idle: every sampled frame-key was served from EITHER the late display cache or a full record`,
          idleServedKeys.size===idleKeys.size && idleServedKeys.size>0,
          {servedKeys:idleServedKeys.size,ofKeys:idleKeys.size,servedSamples:rows.filter(q=>q.displayServed).length,ofSamples:rows.length,sources:[...new Set(rows.map(q=>q.displaySource))],withRim:rimRows});""")
rep("""    moveServedKeys=new Set(rows.filter(q=>q.displayServed).map(q=>q.frame));
    check(`C ${fig} move: every sampled frame-key was served from EITHER the late display cache or a full record`,""",
"""    moveServedKeys=new Set(rows.filter(q=>q.displayServed).map(q=>q.frame));
    { const first=new Set(rows.filter(q=>!q.retry&&q.displayServed).map(q=>q.frame)); const onlyRetry=[...moveServedKeys].filter(k=>!first.has(k));
      results.retrySettle[`C ${fig} move`]={firstSampleKeys:first.size,onlyAfterRetryKeys:onlyRetry.length,ofKeys:moveKeys.size,onlyAfterRetry:onlyRetry.sort((a,b)=>a-b),retries:rows.filter(q=>q.retry).length};
      console.log(`U1 C ${fig} move: keys served on the FIRST sample ${first.size} / ONLY after the 80 ms retry ${onlyRetry.length} [${onlyRetry.sort((a,b)=>a-b).join(',')}] / of ${moveKeys.size}; retries ${rows.filter(q=>q.retry).length}`); }
    if (!perDrawSourceGrep) naRow(`C ${fig} move: late-or-record service guard`,'displayServed',typeof rows[0].displayServed);
    else check(`C ${fig} move: every sampled frame-key was served from EITHER the late display cache or a full record`,""")
# H fillsInPaint clause per U7
rep("""  check(`H NO LAZY CELL FILL RAN INSIDE A PAINT: fillsInPaint""","""  const fillsGrep = servedBytes.toString('utf8').split('fillsInPaint').length - 1;
  if (!fillsInPaintCounted && fillsGrep === 0) {
    /* U7: this tree has no fillsInPaint (grep 0): that clause is a named N-A row; the rest of the H
     * build-cost conjunction is still scored on this tree, as its own named check. */
    naRow('H fillsInPaint (no lazy cell fill in a paint)', 'fillsInPaint', typeof census2.fillsInPaint);
    check(`H (fillsInPaint N-A on this tree) the rest of the build-cost conjunction: oneShotSync delta ${shotSyncDelta} >= one-shot records ${lazyBuilt}, building ${census2.building}, oneShotAsync ${census2.oneShotAsync}, syncBuilds ${census2.syncBuilds}, keys within cap ${capOk}, kernel cells by builds ${kernelByBuilds} <= ${kernelCeil}`,
      shotSyncDelta >= lazyBuilt && census2.building === 0 && census2.oneShotAsync === 0 && census2.syncBuilds === 0 && capOk && kernelByBuilds <= kernelCeil,
      { oneShotSync: census2.oneShotSync, evictBy: census2.evictBy, builtEver: census2.builtEver, rebuilt: census2.rebuilt });
  } else
  check(`H NO LAZY CELL FILL RAN INSIDE A PAINT: fillsInPaint""")
rep("""  check(`H the round-11 counters are live: decodeDead""","""  if (typeof census2.decodeDead === 'undefined' && servedBytes.toString('utf8').split('decodeDead').length - 1 === 0) naRow('H decodeDead (round-11 counter)', 'decodeDead', 'undefined');
  if (typeof census2.scratchBlits === 'undefined' && servedBytes.toString('utf8').split('scratchBlits').length - 1 === 0) naRow('H scratchBlits (round-11 counter)', 'scratchBlits', 'undefined');
  if (!(typeof census2.decodeDead === 'undefined' && typeof census2.scratchBlits === 'undefined' && servedBytes.toString('utf8').split('scratchBlits').length - 1 === 0))
  check(`H the round-11 counters are live: decodeDead""")
rep("""console.log(fails ? `RED - ${fails} failure(s)` : 'GREEN - S44 engine evidence complete', '· pageerrors', errs.length);""",
"""const retryTotals = Object.values(results.retrySettle).reduce((m, q) => ({ first: m.first + q.firstSampleKeys, onlyRetry: m.onlyRetry + q.onlyAfterRetryKeys, keys: m.keys + q.ofKeys }), { first: 0, onlyRetry: 0, keys: 0 });
results.retryTotals = retryTotals;
console.log(`U1 TOTALS: keys served on the FIRST sample ${retryTotals.first}, ONLY after the 80 ms retry ${retryTotals.onlyRetry}, of ${retryTotals.keys}`);
writeFileSync(OUT + 's44-probe.json', JSON.stringify(results, null, 1));
console.log(`S44 checks scored ${results.checks.length}, named N-A rows ${naRows.length}` + (naRows.length ? ' [' + naRows.map((q) => q.clause + ' (' + q.symbol + ' typeof ' + q.typeof + ' grep ' + q.grepCount + ')').join('; ') + ']' : ''));
console.log(fails ? `RED - ${fails} failure(s)` : (naRows.length ? 'GREEN-with-N-A' : 'GREEN') + ' - S44 engine evidence complete', '· pageerrors', errs.length);""")
open(p,'w',encoding='utf-8',newline='').write(s)
print('ok')

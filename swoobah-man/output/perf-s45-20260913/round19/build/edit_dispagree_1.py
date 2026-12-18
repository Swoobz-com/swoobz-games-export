p='tools/s45/_probe-dispagree.mjs'
s=open(p,encoding='utf-8',newline='').read()
assert '\r\n' not in s
def rep(a,b,n=1):
    global s
    c=s.count(a); assert c==n,(a[:80],c); s=s.replace(a,b)

rep(""" *   node tools/s45/_probe-dispagree.mjs [--port 5203] [--casts s41,s38] [--control=<name>] [--out <dir>]
""",""" *   node tools/s45/_probe-dispagree.mjs [--port 5203] [--casts s41,s38] [--control=<name>] [--out <dir>]
 *
 * S45 ROUND 19 (BRIEF-R19, criterion v6). What changed, each named by its ruling:
 *   U8  `__s41DispOff` is gone from the product. The DIRECT arm is a SECOND page load of the SAME
 *       served md5 with `?disp=off` (the URL switch HEAD already carries), same viewport, same pinned
 *       states; a key whose width or frame differs between the loads is INVALID, never skipped. The
 *       old in-load toggle check now reads the census field `dispCache.off`: true in the direct load,
 *       false in the cached load. Must-fail: --control=directnooff (direct load without ?disp=off).
 *   ITEM 1 (BRIEF-R19 section 3) `nomask` is the mask read at s41DispCellReady answering true and
 *       NOTHING else; the late-fill 1-px shift moved to its own kind `lateshift`. The harness no
 *       longer writes product state (the r18 clearRect / d.cells[i]=0 / d.filled-1 are deleted, and
 *       so is the walk bypass). A new RECORD-KEY arm pins states a RECORD serves and samples them on
 *       paints BEFORE that record's fill drains: rAF and requestIdleCallback are HELD from document
 *       start (harness scheduler control, never product state), so the off-paint slice cannot run
 *       between the record landing and the sampled paints. The nomask gate reads that arm: (a) blank
 *       blits >= 1, (b) >= 1 key RED whose own draw has source 'record' AND a blank-blit delta >= 1
 *       across that same paint, read from the painted screen pixels, (c) > 0 record cells RED read
 *       back from those same product blits. The r18 :644 conjunction is split into TWO arms that
 *       must BOTH fire: nomask (a-c) and lateshift (the late-cell leg, threshold unchanged).
 *   U6  the rim vacuity guard reads rim cells walked in the record walk OR the late-cell arm;
 *       demandSync is a POSITIVE assertion (== 0); its HEAD half is a named N-A (grep 0 on HEAD).
 *       Must-fail: --control=demandwarm (the warm never closes, so a paint runs a demanded build).
 *   U7  absence is per CLAUSE: every skipped clause and every expired bounded wait writes a NAMED row
 *       (N-A on a tree whose waited symbols are asserted absent, INVALID everywhere else).
 *   ITEM 5 the census recount `recordBytesWalked` has a walk-iteration counter and an in-paint twin:
 *       in-paint iterations must be 0 on an arm with late misses; must-fail --control=walkinpaint.
 *       End of arm: recordBytesCached == harness-walked allocated strip bytes.
 *   ITEM 6 the per-draw source must-fail --control=twoghost (served mutation: ghost 2 also cyan).
 *   CHROME FLAGS LAW: every launch carries the four anti-occlusion/background flags.
""")
rep("""if (CONTROL && !['rounding', 'shotsync', 'demandstick', 'strip', 'nomask', 'rimnomask', 'noservice', 'brokenwarm'].includes(CONTROL)) throw new Error('unknown --control ' + CONTROL);""",
"""if (CONTROL && !['rounding', 'shotsync', 'demandstick', 'strip', 'nomask', 'rimnomask', 'noservice', 'brokenwarm', 'lateshift', 'walkinpaint', 'demandwarm', 'twoghost', 'directnooff'].includes(CONTROL)) throw new Error('unknown --control ' + CONTROL);
/* CHROME FLAGS LAW (BRIEF-R19 section 2): printed per launch; a launch without all four is INVALID. */
const CHROME_FLAGS = ['--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'];
const cpuLoad = () => { try { return Number(execSync('powershell -NoProfile -Command "(Get-CimInstance Win32_Processor|Measure-Object -Property LoadPercentage -Average).Average"', { encoding: 'utf8' }).trim()); } catch (e) { return -1; } };""")
rep("""  { path: 'window.SwoobahXLPlay.__s41DispOff', clause: 'cached-vs-direct-pair', absent: 'na' },""",
"""  /* U8: the pair is a second load with ?disp=off; its check reads the census field `off` */
  { path: 'window.SwoobahXLPlay.__castS41().dispCache.off', clause: 'cached-vs-direct-pair', absent: 'na' },
  { path: 'window.SwoobahXLPlay.__s41Drawn', clause: 'per-paint-source', absent: 'na' },""")
rep("""    if (kind === 'nomask') {
      apply(
        "    return !!mask[i];",
        "    root.__s45NomaskReads = (root.__s45NomaskReads || 0) + 1;\\n    if (!mask[i]) root.__s45NomaskBlankBlits = (root.__s45NomaskBlankBlits || 0) + 1;\\n    return true;",
        kind + '-mask-read');
      apply(
        "    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);",
        "    var s45LateMutant = /s41DispLateFillOne/.test((new Error()).stack || '');\\n    g2.drawImage(img, sx + (s45LateMutant ? 1 : 0), 0, sw, sh, 0, 0, cw, ch);",
        kind + '-late-fill');""",
"""    if (kind === 'nomask') {
      /* ROUND 19 ITEM 1: the mask read answers true, and NOTHING else. The two counters live in the
       * mutated line itself; since round 19 the product's own QC record reads the raw mask, so the
       * three blit paths are the only callers and every count is a BLIT. */
      apply(
        "    return !!mask[i];",
        "    root.__s45NomaskReads = (root.__s45NomaskReads || 0) + 1;\\n    if (!mask[i]) root.__s45NomaskBlankBlits = (root.__s45NomaskBlankBlits || 0) + 1;\\n    return true;",
        kind + '-mask-read');
    }
    else if (kind === 'lateshift') {
      /* ROUND 19 ITEM 1: the r18 late-fill 1-px source shift, now its own arm (the late-cell leg). */
      apply(
        "    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);",
        "    var s45LateMutant = /s41DispLateFillOne/.test((new Error()).stack || '');\\n    g2.drawImage(img, sx + (s45LateMutant ? 1 : 0), 0, sw, sh, 0, 0, cw, ch);",
        kind + '-late-fill');""")
rep("""    else if (kind === 'brokenwarm') apply(""",
"""    else if (kind === 'walkinpaint') apply(
      "    var bytes = cw * ch * 4, budget = s41DispLateBudgetBytes();",
      "    var bytes = cw * ch * 4, budget = (s41DispRecordBytesWalk(), s41DispLateBudgetBytes());",
      kind);
    else if (kind === 'demandwarm') apply(
      "  function s41DispWarmOpen() { return !s41DispWarmComplete(); }",
      "  function s41DispWarmOpen() { return true; }",
      kind);
    else if (kind === 'twoghost') apply(
      "  var S41_GHOST_FIGURES = { 0: 'cyan', 1: 'violet' };",
      "  var S41_GHOST_FIGURES = { 0: 'cyan', 1: 'violet', 2: 'cyan' };",
      kind);
    else if (kind === 'brokenwarm') apply(""")
rep("""function sourceCount(path) {
  const leaf = path.split('.').pop();""","""function sourceCount(path) {
  const leaf = (path.match(/[A-Za-z_$][A-Za-z0-9_$]*$/) || [''])[0];""")
rep("""  const rows = await page.evaluate((decls) => decls.map((d) => {
    let cur = window;
    const parts = d.path.replace(/^window\\./, '').split('.');
    for (const part of parts) cur = cur == null ? undefined : cur[part];
    return { ...d, type: typeof cur, present: typeof cur !== 'undefined' };
  }), DECLARED_PRODUCT_SYMBOLS);""","""  /* round 19: a path may call (`__castS41().dispCache.off`); a throw is 'broken', never absent */
  const rows = await page.evaluate((decls) => decls.map((d) => {
    let type = 'undefined';
    try { type = Function('return typeof ' + d.path)(); } catch (e) { type = 'broken:' + e.message; }
    return { ...d, type, present: type !== 'undefined' && !type.startsWith('broken:') };
  }), DECLARED_PRODUCT_SYMBOLS);""")
open(p,'w',encoding='utf-8',newline='').write(s)
print('ok part1')

from pathlib import Path
p=Path(r'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/tools/s45/_probe-dispagree.mjs')
s=p.read_text(encoding='utf-8')
s=s.replace('`__s41DispScratch(rec, i, cw, ch)`, THE PRODUCT\'S OWN KERNEL', '`window.__s45Kernel(0, rec, i, cw, ch)`, the harness-injected reference kernel')
s=s.replace('`d.rim` cell vs `__s41DispRimScratch`', '`d.rim` cell vs the harness-injected rim reference')
s=s.replace('diffs each against `__s41DispScratch`', 'diffs each against the harness-injected reference kernel')
old="""const PORT = Number(argOf('port', 5203));
const CASTS = String(argOf('casts', 's41,s38')).split(',').filter(Boolean);
const CONTROL = argOf('control', '');
"""
new="""const PORT = Number(argOf('port', 5203));
const CASTS = String(argOf('casts', 's41,s38')).split(',').filter(Boolean);
const CONTROL = argOf('control', '');
const EXTRA_REQUIRED_SYMBOL = argOf('require-symbol', '');
/* Round 18 item 1: one declaration table owns every product dependency. `na` means an older tree
 * gets a named asserted-absence row; `required` means absence is a gate defect and exits RED. */
const DECLARED_PRODUCT_SYMBOLS = [
  { path: 'window.SwoobahXLPlay.__castS41', clause: 's41-census', absent: 'na' },
  { path: 'window.SwoobahXLPlay.__s41DispWarm', clause: 'record-and-late-warm', absent: 'na' },
  { path: 'window.SwoobahXLPlay.__s41DispOff', clause: 'cached-vs-direct-pair', absent: 'na' },
  { path: 'window.SwoobahCastS41.__sheets', clause: 'record-and-late-enumeration', absent: 'na' },
];
if (EXTRA_REQUIRED_SYMBOL) DECLARED_PRODUCT_SYMBOLS.push({ path: EXTRA_REQUIRED_SYMBOL, clause: 'declared-symbol-control', absent: 'required' });
"""
assert old in s
s=s.replace(old,new)
s=s.replace("if (CONTROL && !['rounding', 'shotsync', 'demandstick', 'strip', 'nomask', 'rimnomask'].includes(CONTROL))", "if (CONTROL && !['rounding', 'shotsync', 'demandstick', 'strip', 'nomask', 'rimnomask', 'noservice'].includes(CONTROL))")
old="""/* Round 17 H1/R2/R6: controls mutate the served product source from this harness. The shipped
 * js/xlplay.js has no URL switch or gate-only assignment. `nomask` moves ONE product kernel line
 * only when the call is a retained-record or late-bitmap fill; the same unmutated kernel call made
 * by the comparator remains the reference, so full records, late bitmaps and the forced-phone rim
 * all prove that the PRODUCT raster moved. */
"""
new="""/* Round 18 H1/R2/R6: controls mutate served product source from this harness. `nomask`
 * changes the PRODUCT s41DispCellReady mask read so an unfilled strip cell is reported ready and
 * blitted blank. It separately shifts late-fill pixels so the late population in the compulsory
 * three-leg coverage conjunction is also product-backed. No shipped URL switch exists. */
"""
assert old in s
s=s.replace(old,new)
old="""    if (kind === 'nomask') apply(
      "    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);",
      "    var s45FillMutant = /s41DispCellFill|s41DispLateFillOne/.test((new Error()).stack || '');\\n    g2.drawImage(img, sx + (s45FillMutant ? 1 : 0), 0, sw, sh, 0, 0, cw, ch);",
      kind);
    else if (kind === 'rimnomask') apply(
"""
new="""    if (kind === 'nomask') {
      apply(
        "    return !!mask[i];",
        "    root.__s45NomaskReads = (root.__s45NomaskReads || 0) + 1;\\n    return true;",
        kind + '-mask-read');
      apply(
        "    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);",
        "    var s45LateMutant = /s41DispLateFillOne/.test((new Error()).stack || '');\\n    g2.drawImage(img, sx + (s45LateMutant ? 1 : 0), 0, sw, sh, 0, 0, cw, ch);",
        kind + '-late-fill');
    }
    else if (kind === 'rimnomask') apply(
"""
assert old in s
s=s.replace(old,new)
old="""    else if (kind === 'forcewant') apply(
      "    return rec.scale > 1 && cw <= rec.cell[0] * S41_DISP_MAX_RATIO;",
      "    return rec.scale > 1;",
      kind);
    else throw new Error(`unknown served-product mutant ${kind}`);
"""
new="""    else if (kind === 'forcewant') apply(
      "    return rec.scale > 1 && cw <= rec.cell[0] * S41_DISP_MAX_RATIO;",
      "    return rec.scale > 1;",
      kind);
    else if (kind === 'noservice') {
      apply("    return !!mask[i];", "    return false;", kind + '-record');
      apply("    if (e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }",
        "    if (false && e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }", kind + '-late');
    }
    else throw new Error(`unknown served-product mutant ${kind}`);
"""
assert old in s
s=s.replace(old,new)
# Add harness kernel installer after installMutant.
anchor="""async function installMutant(page, kinds) {
  const active = kinds.filter(Boolean);
  if (!active.length) return null;
  const src = mutantSource(active);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (new URL(req.url()).pathname === '/js/xlplay.js') {
      req.respond({ status: 200, contentType: 'application/javascript', body: src }).catch(() => {});
    } else req.continue().catch(() => {});
  });
  return md5(Buffer.from(src));
}
"""
insert=anchor+"""
async function installHarnessKernel(page) {
  await page.evaluateOnNewDocument(() => {
    window.__s45Kernel = function (slot, rec, frame, cw, ch) {
      const img = slot ? rec && rec.rim : rec && rec.img;
      if (!img) return null;
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(img, frame * rec.cell[0], 0, rec.cell[0], rec.cell[1], 0, 0, cw, ch);
      return c;
    };
  });
}
function sourceCount(path) {
  const leaf = path.split('.').pop();
  const src = readFileSync(resolve(GAME, 'js', 'xlplay.js'), 'utf8');
  return src.split(leaf).length - 1;
}
async function probeDeclaredSymbols(page) {
  const rows = await page.evaluate((decls) => decls.map((d) => {
    let cur = window;
    const parts = d.path.replace(/^window\\./, '').split('.');
    for (const part of parts) cur = cur == null ? undefined : cur[part];
    return { ...d, type: typeof cur, present: typeof cur !== 'undefined' };
  }), DECLARED_PRODUCT_SYMBOLS);
  return rows.map((r) => ({ ...r, grepCount: sourceCount(r.path) }));
}
"""
assert anchor in s
s=s.replace(anchor,insert)
# report fields
old="""const report = { when: new Date().toISOString(), port: PORT, control: CONTROL || null, lsbMax: LSB_MAX,
  demandMsCeil: DEMAND_MS_CEIL, launches: [], xlplay: md5(readFileSync(resolve(GAME, 'js', 'xlplay.js'))),
  boardxl: md5(readFileSync(resolve(GAME, 'js', 'boardxl.js'))), casts: {}, failures: [], verdict: null };
"""
new="""const report = { when: new Date().toISOString(), port: PORT, control: CONTROL || null, lsbMax: LSB_MAX,
  demandMsCeil: DEMAND_MS_CEIL, launches: [], xlplay: md5(readFileSync(resolve(GAME, 'js', 'xlplay.js'))),
  boardxl: md5(readFileSync(resolve(GAME, 'js', 'boardxl.js'))), declaredSymbols: DECLARED_PRODUCT_SYMBOLS,
  symbolRows: {}, absences: [], casts: {}, failures: [], verdict: null };
let s41ProductAvailable = true;
"""
assert old in s
s=s.replace(old,new)
# install kernel and broaden mutant source controls
old="""    const page = (await browser.pages())[0];
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    launch.mutantMd5 = await installMutant(page, ['demandstick', 'strip', 'nomask', 'rimnomask'].includes(CONTROL) ? [CONTROL] : []);
"""
new="""    const page = (await browser.pages())[0];
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await installHarnessKernel(page);
    launch.mutantMd5 = await installMutant(page, ['demandstick', 'strip', 'nomask', 'rimnomask', 'noservice'].includes(CONTROL) ? [CONTROL] : []);
"""
assert old in s
s=s.replace(old,new)
# Insert symbol check after art ready and before warmReady/cast wait.
old="""    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
    if (cast === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
"""
new="""    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
    const symbolRows = await probeDeclaredSymbols(page); report.symbolRows[cast] = symbolRows;
    for (const row of symbolRows) console.log('SYMBOL', cast, row.clause, row.path, 'typeof='+row.type, 'grep='+row.grepCount);
    const requiredMissing = symbolRows.filter((r) => !r.present && r.absent === 'required');
    for (const row of requiredMissing) report.failures.push(`declared required symbol absent: ${row.path} clause=${row.clause} grep=${row.grepCount}`);
    if (cast === 's41') {
      const na = symbolRows.filter((r) => !r.present && r.absent === 'na');
      if (na.length) {
        s41ProductAvailable = false;
        for (const row of na) { const n={cast,clause:row.clause,symbol:row.path,grepCount:row.grepCount,status:'N-A asserted absence'}; report.absences.push(n); console.log('N-A',JSON.stringify(n)); }
        report.casts[cast] = { status:'N-A asserted absence', symbols:symbolRows, errs };
        await browser.close(); browser=null; continue;
      }
      await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    }
"""
assert old in s
s=s.replace(old,new)
# Drawn source fields.
old="""              disp: x.disp ? [x.disp.cellW, x.disp.cellH, !!x.disp.rim] : null } : null);
"""
new="""              disp: x.disp ? [x.disp.cellW, x.disp.cellH, !!x.disp.rim] : null,
              displaySource: x.displaySource || null, displayServed: !!x.displayServed } : null);
"""
assert old in s
s=s.replace(old,new)
old="""      const served = (x) => !!(x && x.disp && (x.disp.cellReady === undefined || x.disp.cellReady));
      const servedFromRecord = (r.cached.drawn || []).filter(served).length;
"""
new="""      const served = (x) => !!(x && (x.displayServed !== undefined ? x.displayServed : (x.disp && (x.disp.cellReady === undefined || x.disp.cellReady))));
      const servedFromRecord = (r.cached.drawn || []).filter(served).length;
"""
assert old in s
s=s.replace(old,new)
s=s.replace("console.log(cast, key, 'px', dd.px, 'max', dd.max, 'cached-records', servedFromRecord, 'direct-records', directUsedRecord);", "console.log(cast, key, 'px', dd.px, 'max', dd.max, 'display-cache-served', servedFromRecord, 'direct-cache-served', directUsedRecord);")
# Replace scratch calls.
s=s.replace('read(P.__s41DispScratch(rec, i, cw, ch), cw, ch)', 'read(window.__s45Kernel(0, rec, i, cw, ch), cw, ch)')
s=s.replace('read(P.__s41DispRimScratch(rec, i, cw, ch), cw, ch)', 'read(window.__s45Kernel(1, rec, i, cw, ch), cw, ch)')
s=s.replace('const kc=slot?P.__s41DispRimScratch(rec,frame,w,h):P.__s41DispScratch(rec,frame,w,h);', 'const kc=window.__s45Kernel(slot,rec,frame,w,h);')
s=s.replace('var kc = P.__s41DispScratch(rec, x.frame, w, h);', 'var kc = window.__s45Kernel(0, rec, x.frame, w, h);')
s=s.replace('const K=P.__s41DispRimScratch(rec,f,d.rimW,d.rimH)', 'const K=window.__s45Kernel(1,rec,f,d.rimW,d.rimH)')
s=s.replace('const A=g.getImageData(0,0,w,h).data;const K=P.__s41DispRimScratch(rec,f,w,h)', 'const A=g.getImageData(0,0,w,h).data;const K=window.__s45Kernel(1,rec,f,w,h)')
assert '__s41DispScratch' not in s and '__s41DispRimScratch' not in s
# item8 guard wording, preserve variable name and assertion strength.
s=s.replace("if (!recordKeys) report.failures.push('s41: no key was served from a record — the agreement test would be vacuous');", "if (!recordKeys) report.failures.push('s41: no key was served from EITHER the late display cache or a full record — the agreement test is vacuous');")
# Include product nomask counter and require it.
old="""      report.nomaskCoverage = { redKeys, redCells, lateRed };
      console.log('nomask-control coverage:', redKeys, 'key(s),', redCells, 'full-record cell(s),',lateRed,'late cell(s) >= floor');
      if (redKeys < 1 || redCells < 1 || lateRed < 1) report.failures.push('nomask control must reach >= 1 key AND > 0 full-record cells AND > 0 late cells');
"""
new="""      const maskReads = await page.evaluate(() => window.__s45NomaskReads || 0);
      report.nomaskCoverage = { redKeys, redCells, lateRed, productMaskReads: maskReads };
      console.log('nomask-control coverage:', redKeys, 'key(s),', redCells, 'full-record cell(s),',lateRed,'late cell(s) >= floor; PRODUCT mask reads',maskReads);
      if (maskReads < 1) report.failures.push('nomask control did not execute the PRODUCT s41DispCellReady mask-read mutation');
      if (redKeys < 1 || redCells < 1 || lateRed < 1) report.failures.push('nomask control must reach >= 1 key AND > 0 full-record cells AND > 0 late cells');
"""
assert old in s
s=s.replace(old,new)
# Phone arm conditions + install kernel.
s=s.replace("if (CASTS.includes('s41') && (!CONTROL || CONTROL === 'nomask' || CONTROL === 'rimnomask')) {", "if (s41ProductAvailable && CASTS.includes('s41') && (!CONTROL || CONTROL === 'nomask' || CONTROL === 'rimnomask')) {", 2)
# first phone page
s=s.replace("""    const page = (await browser.pages())[0];
    const perrs = []; page.on('pageerror', (e) => perrs.push(e.message));
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
""", """    const page = (await browser.pages())[0];
    const perrs = []; page.on('pageerror', (e) => perrs.push(e.message));
    await installHarnessKernel(page);
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
""",1)
# forced phone page
old="""    const page = (await browser.pages())[0];
    const perrs = []; page.on('pageerror', (e) => perrs.push(e.message));
    const launch={cast:'s41',viewport:'phone-forced-cacheable-rim',treeMd5:servedMd5,chromeExeBeforeLaunch:chromeCount(),osDisplays:displays()}; report.launches.push(launch);
"""
new="""    const page = (await browser.pages())[0];
    const perrs = []; page.on('pageerror', (e) => perrs.push(e.message));
    await installHarnessKernel(page);
    const launch={cast:'s41',viewport:'phone-forced-cacheable-rim',treeMd5:servedMd5,chromeExeBeforeLaunch:chromeCount(),osDisplays:displays()}; report.launches.push(launch);
"""
assert old in s
s=s.replace(old,new)
# Always run LSB line; require named fire under control.
old="""    if(CONTROL!=='nomask'&&CONTROL!=='rimnomask'&&rim.max>LSB_MAX)report.failures.push('phone rim arm: resident rim bitmap vs product scratch max |delta| '+rim.max+' (must be <= '+LSB_MAX+')');
    if((CONTROL==='nomask'||CONTROL==='rimnomask')&&rim.differing<1)report.failures.push('nomask control did not move any resident phone rim cell through the product fill path');
"""
new="""    const phoneRimLsbFired = rim.max > LSB_MAX;
    if(phoneRimLsbFired)report.failures.push('phone rim arm: resident rim bitmap vs harness reference max |delta| '+rim.max+' (must be <= '+LSB_MAX+')');
    if((CONTROL==='nomask'||CONTROL==='rimnomask')&&!phoneRimLsbFired)report.failures.push('INVALID: phone-rim LSB line did not fire under its own control');
    if((CONTROL==='nomask'||CONTROL==='rimnomask')&&rim.differing<1)report.failures.push('nomask control did not move any resident phone rim cell through the product fill path');
"""
assert old in s
s=s.replace(old,new)
s=s.replace("report.phoneRim={rim,errs:perrs,mutantMd5:launch.mutantMd5};", "report.phoneRim={rim,lsbLine:{fired:phoneRimLsbFired,bound:LSB_MAX},errs:perrs,mutantMd5:launch.mutantMd5};")
p.write_text(s,encoding='utf-8',newline='\n')

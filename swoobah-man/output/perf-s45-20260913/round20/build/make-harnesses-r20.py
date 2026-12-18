# Round 20: transform the byte-copies of the round-19 Layer A harnesses (a1c..a7c-r19.mjs copied to
# round20/build/*-r20.mjs, never edited in round19/) under BRIEF-R20 + USER-RULINGS-R20. Every change is
# an insertion or a named replacement; each replace asserts exactly one anchor. Run from the game root.
import os

D = 'output/perf-s45-20260913/round20/build'
NOTE = """/* ROUND 20 COPY (BRIEF-R20 criterion v7 + USER-RULINGS-R20) of the round-19 harness. Changes, each named:
 *  - ITEM 8 MINOR 6: the Chrome flags are read back from the LAUNCHED browser (CDP
 *    Browser.getBrowserCommandLine); every row carries row.launchedCmdline + row.launchedFlagsOk and the
 *    analyzer marks a row without them INVALID. (Puppeteer merges --disable-features into one switch.)
 *  - A4 only (R20-1 / E1 = YES): a snapshot at SECS-30 gives the U3 last-30-s window (lateEvicted growth
 *    and observed-bytes growth); row.a4r20 prints MEASURED two-figure MiB and PROJECTED six-figure MiB
 *    (MEASURED x 3, never measured) with the strip count HEAD's saturation term reads. The existing served
 *    kind `budgetup` (12 -> 30 MiB/figure) is the cA4 must-fail, read on this SAME instrument.
 *  - A7 only (R20-2 / ESC-4): VCONTROL 'nodeadlineforcewant' serves nodeadline AND forcewant in ONE arm
 *    and runs the width sweep across the whole 500-slice sample (long queue); 'nodeadline' alone stays.
 *  - LOADED law: measured by the driver (la-run-r20.mjs) around each launch, not in this file.
 * Nothing else changed; no assertion removed. */
"""

READBACK = r"""  /* ROUND 20 MINOR 6: flags read back from the LAUNCHED browser */
  const launchedCmd=await (async()=>{let le=null;for(const make of [()=>browser.target().createCDPSession(),()=>page.createCDPSession()]){try{const s=await make();const r=await s.send('Browser.getBrowserCommandLine');await s.detach().catch(()=>{});return {cmd:r.arguments,error:null};}catch(e){le=String(e&&e.message||e).split('\n')[0];}}return {cmd:null,error:le};})();
  const launchedFlagsOk=(()=>{const cmd=launchedCmd.cmd;if(!Array.isArray(cmd))return false;const df=cmd.filter(a=>typeof a==='string'&&a.startsWith('--disable-features='));const last=df.length?df[df.length-1].slice('--disable-features='.length).split(','):[];return last.includes('CalculateNativeWinOcclusion')&&['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'].every(f=>cmd.includes(f));})();
"""


def rw(name, fn):
    p = os.path.join(D, name)
    s = open(p, encoding='utf-8', newline='').read()
    s = fn(s)
    open(p, 'w', encoding='utf-8', newline='').write(s)


def one(s, a, b):
    assert s.count(a) == 1, a[:90]
    return s.replace(a, b)


def common_a(s):
    s = NOTE + s
    s = one(s, "  const page=(await browser.pages())[0];\n", "  const page=(await browser.pages())[0];\n" + READBACK)
    s = one(s, "  const cs=b.cells||{};", "  row.launchedCmdline=launchedCmd;row.launchedFlagsOk=launchedFlagsOk;   /* ROUND 20 MINOR 6 */\n  const cs=b.cells||{};")
    return s


for n in ['a1c', 'a2c', 'a3c', 'a5c', 'a6c']:
    rw(n + '-r20.mjs', common_a)


def a4(s):
    s = common_a(s)
    s = one(s, "  await new Promise(r=>setTimeout(r,Math.max(0,(SECS-10)*1000-(Date.now()-t0)))); const lastStart=await snap(),tLast=Date.now();",
            "  /* ROUND 20 U3: the last-30-s window opens at SECS-30 */\n  let last30=null,tLast30=null; if(SECS>=40){await new Promise(r=>setTimeout(r,Math.max(0,(SECS-30)*1000-(Date.now()-t0)))); last30=await snap(); tLast30=Date.now();}\n"
            "  await new Promise(r=>setTimeout(r,Math.max(0,(SECS-10)*1000-(Date.now()-t0)))); const lastStart=await snap(),tLast=Date.now();")
    s = one(s, "  row.launchedCmdline=launchedCmd;row.launchedFlagsOk=launchedFlagsOk;   /* ROUND 20 MINOR 6 */\n",
            "  row.launchedCmdline=launchedCmd;row.launchedFlagsOk=launchedFlagsOk;   /* ROUND 20 MINOR 6 */\n"
            "  /* ROUND 20 R20-1 / E1: the A4 row, MEASURED vs PROJECTED, labelled; the U3 last-30-s terms; the strip count */\n"
            "  { const I=b.__observedInstrument||{}, measured=(I.totalBytes||0)/1048576, x30=last30&&last30.__observedInstrument?last30.__observedInstrument.totalBytes:null;\n"
            "    row.a4r20={unit:'MiB (bytes/1048576)',MEASURED_twoFigureMiB:+measured.toFixed(3),PROJECTED_sixFigureMiB_x3_notMeasured:+(measured*3).toFixed(3),figuresMeasured:2,\n"
            "      instrument:'allocated strips (d.img/d.rim, cellW x frames x cellH x 4) + settled late bitmaps (W x H x 4), harness walk, never the constant',\n"
            "      strips:I.recordAllocations??null,recordBytes:I.recordBytes??null,lateBytes:I.lateBytes??null,lateAllocations:I.lateAllocations??null,\n"
            "      last30:last30?{secs:+((t1-tLast30)/1000).toFixed(1),observedGrowthPct:x30>0?+(100*((I.totalBytes||0)-x30)/x30).toFixed(3):null,lateEvictedDelta:(b.__c?.lateEvicted??0)-(last30.__c?.lateEvicted??0),lateEvictedPresent:typeof b.__c?.lateEvicted==='number',paints:(b.paints||0)-(last30.paints||0)}:null,\n"
            "      armSecs:+totalSec.toFixed(1),paintsPerSec:row.paintsPerSec,lateEvictedArm:cdelta(a,b,'lateEvicted'),control:CONTROL||null}; }\n")
    return s


rw('a4c-r20.mjs', a4)


def a7(s):
    s = NOTE + s
    s = one(s, "if (CONTROL && CONTROL !== 'nodeadline') throw new Error('A7 VCONTROL must be empty or nodeadline');",
            "if (CONTROL && CONTROL !== 'nodeadline' && CONTROL !== 'nodeadlineforcewant') throw new Error('A7 VCONTROL must be empty, nodeadline or nodeadlineforcewant');   /* ROUND 20 R20-2: + nodeadlineforcewant */")
    s = one(s, "  const src = CONTROL === 'nodeadline' ? Buffer.from(src0.toString('utf8').replace(DEADLINE, '        /* A7 nodeadline mutant: no slice deadline */')) : src0;",
            "  if (CONTROL === 'nodeadlineforcewant' && !src0.toString('utf8').includes(DEADLINE)) throw new Error('nodeadline anchor absent');   /* ROUND 20 */\n"
            "  const FORCEWANT = '    return rec.scale > 1 && cw <= rec.cell[0] * S41_DISP_MAX_RATIO;';   /* ROUND 20 R20-2: the forcewant kind (tools/s45/_probe-dispagree.mjs) in the SAME arm */\n"
            "  if (CONTROL === 'nodeadlineforcewant' && !src0.toString('utf8').includes(FORCEWANT)) throw new Error('forcewant anchor absent');\n"
            "  const src = CONTROL === 'nodeadline' ? Buffer.from(src0.toString('utf8').replace(DEADLINE, '        /* A7 nodeadline mutant: no slice deadline */'))\n"
            "    : CONTROL === 'nodeadlineforcewant' ? Buffer.from(src0.toString('utf8').replace(DEADLINE, '        /* A7 nodeadline mutant: no slice deadline */').replace(FORCEWANT, '    return rec.scale > 1;'))\n"
            "    : src0;   /* ROUND 20: + the nodeadlineforcewant branch */")
    s = one(s, "  const page = (await browser.pages())[0];\n", "  const page = (await browser.pages())[0];\n" + READBACK)
    s = one(s, "  while (grep > 0 && Date.now() - t0 < WAIT_MS) { got = await page.evaluate(() => window.__A7.d.length); if (got >= N_SLICES) break; await new Promise((r) => setTimeout(r, 500)); }",
            "  /* ROUND 20 R20-2: under nodeadlineforcewant the width sweep runs across the WHOLE 500-slice sample (the long queue) */\n"
            "  const SWEEP = [2400, 1000, 2800, 1200, 3200, 1400, 3600, 900, 2600, 1100, 3000, 1300, 3400, 1500, 3800, 1700, 2200, 1900, 4000, 1600]; let sweepSteps = 0;\n"
            "  if (CONTROL === 'nodeadlineforcewant') { while (grep > 0 && Date.now() - t0 < WAIT_MS) { await page.setViewport({ width: SWEEP[sweepSteps % SWEEP.length], height: 900, deviceScaleFactor: 1 }); sweepSteps++; await new Promise((r) => setTimeout(r, 500)); got = await page.evaluate(() => window.__A7.d.length); if (got >= N_SLICES) break; } await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 }); }\n"
            "  else\n"
            "  while (grep > 0 && Date.now() - t0 < WAIT_MS) { got = await page.evaluate(() => window.__A7.d.length); if (got >= N_SLICES) break; await new Promise((r) => setTimeout(r, 500)); }")
    s = one(s, "  writeFileSync(join(OUT, `vero-${TAG}.json`), JSON.stringify({ row }, null, 1));",
            "  row.launchedCmdline = launchedCmd; row.launchedFlagsOk = launchedFlagsOk; row.sweepSteps = sweepSteps;   /* ROUND 20 */\n"
            "  writeFileSync(join(OUT, `vero-${TAG}.json`), JSON.stringify({ row }, null, 1));")
    return s


rw('a7c-r20.mjs', a7)
print('wrote a1c..a7c-r20')

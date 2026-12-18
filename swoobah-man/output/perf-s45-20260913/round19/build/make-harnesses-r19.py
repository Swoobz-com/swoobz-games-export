import os, re
SRC = 'output/perf-s45-20260913/round18/build/cont'
DST = 'output/perf-s45-20260913/round19/build'
NOTE = """/* ROUND 19 COPY (BRIEF-R19 criterion v6) of the round-18 continuation harness. Changes, each named by its ruling:
 *  - U2: VCONTROL 'a3force' (A3) and 'cA4' (A4) serve the EXISTING product mutation forcewant (removes the
 *    S41_DISP_MAX_RATIO cap in s41DispWants) PLUS the width sweep, in the SAME arm the gate reads.
 *  - U3: every row carries r19.observedLast10GrowthPct and paints/s for the A4 saturation precondition.
 *  - ITEM 5: every row carries r19.walkItersInPaint, recordBytesCached, the harness-walked allocated record
 *    bytes and the arm's late misses (directCells + directRimCells delta), so the in-paint walk line and the
 *    cached == walked equality are read on EVERY arm.
 *  - A7 (U4): VCONTROL 'nodeadline' serves the product with the slice deadline removed (s41DispFillSlice
 *    drains the whole queue in one call); the r13-backup arm is retired.
 * Nothing else changed; no assertion removed. */
"""
FORCE = "  if(CONTROL==='a3force'||CONTROL==='cA4')rep('    return rec.scale > 1 && cw <= rec.cell[0] * S41_DISP_MAX_RATIO;','    return rec.scale > 1;');\n"
R19ROW = """  row.r19={recordBytesCached:b.__c?.recordBytesCached??null,harnessAllocatedRecordBytes:b.__observedInstrument?.recordBytes??null,cachedEqualsWalked:(b.__c?.recordBytesCached===undefined)?null:(b.__c.recordBytesCached===b.__observedInstrument?.recordBytes),
    walkIters:b.__c?.recordByteSheetWalkIters??null,walkItersInPaint:b.__c?.recordByteWalkItersInPaint??null,lateMissesArm:cdelta(a,b,'directBodyCells')+cdelta(a,b,'directRimCells'),
    observedLast10GrowthPct:(function(){const x=lastStart.__observedInstrument?.totalBytes||0,y=b.__observedInstrument?.totalBytes||0;return x>0?+(100*(y-x)/x).toFixed(3):null;})(),
    paintsPerSecLast10:+(delta(lastStart,b,'paints')/lastSec).toFixed(3),lateEvictedArm:cdelta(a,b,'lateEvicted'),forcewant:(CONTROL==='a3force'||CONTROL==='cA4')};
"""
out = []
for name in ['a1c', 'a2c', 'a3c', 'a4c', 'a5c', 'a6c']:
    s = open(os.path.join(SRC, name + '-r18.mjs'), encoding='utf-8').read()
    s = NOTE + s
    # the forcewant served mutation for a3force / cA4 (existing kind of tools/s45/_probe-dispagree.mjs)
    anchor = "  if(CONTROL==='budgetup')"
    if anchor in s:
        s = s.replace(anchor, FORCE + anchor, 1)
    else:
        a2 = "  return Buffer.from(src);\n}"
        assert s.count(a2) == 1, name
        s = s.replace(a2, FORCE + a2, 1)
    s = s.replace("const sourceControl=['nocache','cA1','cA2','cA2rim','budgetup','cA5','cA6'].includes(CONTROL);",
                  "const sourceControl=['nocache','cA1','cA2','cA2rim','budgetup','cA5','cA6','a3force','cA4'].includes(CONTROL)||(CONTROL==='split'||CONTROL==='splitnocache');")
    if name == 'a3c':
        s = s.replace('const ALLOWED = ["","cA3"];', 'const ALLOWED = ["","cA3","a3force"];')
        assert '"a3force"' in s, 'a3 allowed'
    s = s.replace("  if(CONTROL==='cA3'){ const widths=", "  if(CONTROL==='cA3'||CONTROL==='a3force'){ const widths=")
    a3 = "  const cs=b.cells||{};"
    assert s.count(a3) == 1, name + ' row anchor'
    s = s.replace(a3, R19ROW + a3, 1)
    open(os.path.join(DST, name + '-r19.mjs'), 'w', encoding='utf-8').write(s)
    out.append(name)
# A7
s = open(os.path.join(SRC, 'a7c-r18.mjs'), encoding='utf-8').read()
s = NOTE + s
s = s.replace("const SEED = Number(process.env.VSEED || 20260910) >>> 0;", "const SEED = Number(process.env.VSEED || 20260910) >>> 0;\nconst CONTROL = process.env.VCONTROL || '';\nif (CONTROL && CONTROL !== 'nodeadline') throw new Error('A7 VCONTROL must be empty or nodeadline');", 1)
a = """  const src = readFileSync(XLPLAY);
  if (md5(src) !== EXPECTED_MD5) throw new Error(`local xlplay md5 ${md5(src)} != expected ${EXPECTED_MD5}`);"""
assert s.count(a) == 1
s = s.replace(a, """  const src0 = readFileSync(XLPLAY);
  if (md5(src0) !== EXPECTED_MD5) throw new Error(`local xlplay md5 ${md5(src0)} != expected ${EXPECTED_MD5}`);
  /* U4: the nodeadline PRODUCT mutation - the slice deadline break is removed, so one call drains the queue */
  const DEADLINE = "        if (!all && root.performance && (root.performance.now() - t0) >= S41_DISP_FILL_SLICE_MS) break;";
  if (CONTROL === 'nodeadline' && !src0.toString('utf8').includes(DEADLINE)) throw new Error('nodeadline anchor absent');
  const src = CONTROL === 'nodeadline' ? Buffer.from(src0.toString('utf8').replace(DEADLINE, '        /* A7 nodeadline mutant: no slice deadline */')) : src0;
  const SERVED_EXPECTED = md5(src);""", 1)
s = s.replace("  if (servedMd5 !== EXPECTED_MD5) throw new Error(`served md5 ${servedMd5} != ${EXPECTED_MD5}`);", "  if (servedMd5 !== SERVED_EXPECTED) throw new Error(`served md5 ${servedMd5} != ${SERVED_EXPECTED}`);", 1)
s = s.replace("const row = { criterion: CRITERION, tag: TAG, treeMd5: EXPECTED_MD5, servedMd5,", "const row = { criterion: CRITERION, tag: TAG, control: CONTROL || null, treeMd5: EXPECTED_MD5, servedMd5,", 1)
assert 'control: CONTROL' in s and 'SERVED_EXPECTED' in s
open(os.path.join(DST, 'a7c-r19.mjs'), 'w', encoding='utf-8').write(s)
out.append('a7c')
print('wrote', out)

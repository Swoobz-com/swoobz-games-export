from pathlib import Path
root=Path(r"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man")
s=(root/'output/perf-s45-20260913/round16/verify/primary/vero-layer-a.mjs').read_text(encoding='utf-8')
s=s.replace('/* ROUND 15 LAYER A — one tree-agnostic count harness.', '/* ROUND 17 LAYER A v4 — criterion-specific tree-agnostic count harness.')
s=s.replace("const allowed = ['', 'nocache', 'cA1', 'cA2', 'cA2rim', 'cA3', 'cLATE', 'cA4', 'cA5', 'cA6'];", "const allowed = ['', 'nocache', 'cA1', 'cA2', 'cA2rim', 'cA3', 'cA4', 'budgetup', 'cA5', 'cA6'];")
anchor="const md5 = (b) => createHash('md5').update(b).digest('hex');\n"
insert=r'''
function mutateProduct(body) {
  let src=body.toString('utf8');
  const rep=(a,b,n=1)=>{let k=0;while(k<n){if(!src.includes(a))throw new Error(`control ${CONTROL}: product anchor absent`);src=src.replace(a,b);k++;}};
  if(CONTROL==='nocache'){
    rep('    var cap = s41DispKeyCap(rec);','    var cap = 0;');
    rep("    if (!rec || s41DispOff || typeof root.createImageBitmap !== 'function') return null;","    if (true || !rec || s41DispOff || typeof root.createImageBitmap !== 'function') return null;");
    rep("    if (!rec || s41DispOff || typeof root.createImageBitmap !== 'function') return;","    if (true || !rec || s41DispOff || typeof root.createImageBitmap !== 'function') return;");
  }
  if(CONTROL==='cA2')rep('        s41DispShotDeadline = 0; s41DispShotAttempted = false;',`        s41DispShotDeadline = 0; s41DispShotAttempted = false; s41DispDirectCells += ${K};`);
  if(CONTROL==='cA2rim')rep('        s41DispShotDeadline = 0; s41DispShotAttempted = false;',`        s41DispShotDeadline = 0; s41DispShotAttempted = false; s41DispDirectRimCells += ${K};`);
  if(CONTROL==='budgetup'||CONTROL==='cA4')rep('var S41_DISP_LATE_BYTES_PER_FIGURE = 6 * 1024 * 1024;','var S41_DISP_LATE_BYTES_PER_FIGURE = 30 * 1024 * 1024;');
  return Buffer.from(src);
}
'''
assert anchor in s
s=s.replace(anchor,anchor+insert,1)
s=s.replace('      const body = readFileSync(file);\n', "      let body = readFileSync(file);\n      if (rel.replace(/\\\\/g,'/') === 'js/xlplay.js' && CONTROL) body=mutateProduct(body);\n",1)
# Served base hash: deliberate source controls have a mutant md5, but the local tree must still assert.
old="""  const servedMd5 = md5(served);
  if (servedMd5 !== EXPECTED_MD5) throw new Error(`served xlplay md5 ${servedMd5} != expected ${EXPECTED_MD5}`);
"""
new="""  const servedMd5 = md5(served);
  const localMd5 = md5(readFileSync(join(GAME,'js','xlplay.js')));
  if (localMd5 !== EXPECTED_MD5) throw new Error(`local xlplay md5 ${localMd5} != expected ${EXPECTED_MD5}`);
  const sourceControl=['nocache','cA2','cA2rim','cA4','budgetup'].includes(CONTROL);
  if (!sourceControl && servedMd5 !== EXPECTED_MD5) throw new Error(`served xlplay md5 ${servedMd5} != expected ${EXPECTED_MD5}`);
  if (sourceControl && servedMd5 === EXPECTED_MD5) throw new Error(`control ${CONTROL}: served source was not mutated`);
"""
assert old in s
s=s.replace(old,new,1)
# Remove the invalid harness-side cA3 deletion. Width changes below drive the real product LRU.
a="""        if(control==='cA3'&&W.__V.forcedLateMisses<3){const S=W.SwoobahCastS41&&W.SwoobahCastS41.__sheets?W.SwoobahCastS41.__sheets():{};outer:for(const fig in S)for(const clip in S[fig])for(const skin in S[fig][clip]){const m=S[fig][clip][skin].dispLate;if(!m)continue;for(const key in m){const e=m[key];if(e&&e.bmp){if(e.bmp.close)e.bmp.close();delete m[key];W.__V.forcedLateMisses++;break outer;}}}}
        if(control==='cLATE'&&!W.__V.cLateDone){W.__V.cLateDone=true;const S=W.SwoobahCastS41&&W.SwoobahCastS41.__sheets?W.SwoobahCastS41.__sheets():{};outer2:for(const fig in S)for(const clip in S[fig])for(const skin in S[fig][clip]){const m=S[fig][clip][skin].dispLate;if(!m)continue;for(const key in m){const e=m[key];if(e&&e.bmp){if(e.bmp.close)e.bmp.close();delete m[key];W.__V.forcedLateMisses++;}}}}
"""
assert a in s
s=s.replace(a,'',1)
# Product counter controls are source mutations now, not harness shadow counters.
s=s.replace("        if(control==='cA2'){for(let i=0;i<k;i++)dg.drawImage(src,0,0);W.__V.hDirect+=k;}\n",'',1)
s=s.replace("        if(control==='cA2rim'){for(let i=0;i<k;i++)dg.drawImage(src,0,0);W.__V.hDirectRim+=k;}\n",'',1)
# A4 must allocate through the product, never through harness-owned canvases.
s=s.replace("""    if(control==='cA4'){
      const held=[];
      for(let i=0;i<18;i++){const c=document.createElement('canvas');c.width=1024;c.height=1024;c.getContext('2d').drawImage(src,0,0,100,100,0,0,1024,1024);held.push(c);}
      W.__forcedWidths=held; W.__V.forcedWidthBytes=18*1024*1024*4;
    }
""",'',1)
# No URL comparator.
s=s.replace("  const query=['nocache','cA2','cA2rim'].includes(CONTROL)?'&dispready=off':'';\n", "  const query='';\n",1)
# Drive a real geometry change before the measured interval for cA3.
anchor="""  await new Promise(r=>setTimeout(r,SETTLE_MS));
  const a=await snap(),t0=Date.now();
"""
new="""  await new Promise(r=>setTimeout(r,SETTLE_MS));
  const a=await snap(),t0=Date.now();
  if(CONTROL==='cA3'||CONTROL==='cA4'){
    const widths=CONTROL==='cA4'?[1120,1280,1440,1760,1920,2080]:[1320,1840,1600];
    for(const width of widths){await page.setViewport({width,height:900,deviceScaleFactor:1});await new Promise(r=>setTimeout(r,2500));}
    await page.setViewport({width:1600,height:900,deviceScaleFactor:1});
  }
"""
assert anchor in s
s=s.replace(anchor,new,1)
# Observed allocation, not total/budget readback.
s=s.replace("  const mainProjection=Number(b.__c?.totalMb||0)*3+forcedMb;", "  const observedTwoMb=Number(b.__c?.observedMb ?? ((b.allBytes/1048576)||0));\n  const mainProjection=observedTwoMb*3+forcedMb;")
s=s.replace("product:{totalMb:b.__c?.totalMb??null,sixFigureProjectionMb:+mainProjection.toFixed(3),forcedWidthMb:+forcedMb.toFixed(3),", "product:{totalMb:b.__c?.totalMb??null,observedMb:b.__c?.observedMb??null,observedBytes:b.__c?.observedBytes??null,residentCells:b.__c?.residentCells??null,sixFigureProjectionMb:+mainProjection.toFixed(3),forcedWidthMb:+forcedMb.toFixed(3),")
s=s.replace("lateEvicted:b.__c?.lateEvicted??null,", "lateEvicted:b.__c?.lateEvicted??null,lateEvictedDelta:cdelta(a,b,'lateEvicted'),")
# Add rate decomposition and same-session first-demand rate.
s=s.replace("last10:{offPaintPerSec:rate(lastStart,b,'kOff',lastSec),", "last10:{offPaintPerSec:rate(lastStart,b,'kOff',lastSec),lateFillPerSec:rate(lastStart,b,'lateFillOff',lastSec),nonFillOffPaintPerSec:+((delta(lastStart,b,'kOff')-delta(lastStart,b,'lateFillOff'))/lastSec).toFixed(4),firstDemandPerSec:+((b.winCold||0)/lastSec).toFixed(4),")
# Preserve asserted base tree md5 separately from mutant served hash.
s=s.replace("const row={tag:TAG,treeMd5:servedMd5,", "const row={tag:TAG,treeMd5:localMd5,servedMd5,")
# Criterion-specific files: distinct accepted controls and md5s.
allowed={
'A1':"['','nocache','cA1']",
'A2':"['','nocache','cA2','cA2rim']",
'A3':"['','cA3']",
'A4':"['','cA4','budgetup']",
'A5':"['','cA5']",
'A6':"['','cA6']",
}
out=root/'output/perf-s45-20260913/round17/build'
for criterion,controls in allowed.items():
    t=s.replace("const CHROME =",f"const CRITERION = '{criterion}';\nconst CHROME =",1)
    t=t.replace("if (!allowed.includes(CONTROL)) throw new Error('bad VCONTROL ' + CONTROL);",f"if (!{controls}.includes(CONTROL)) throw new Error(`bad ${{CRITERION}} VCONTROL ${{CONTROL}}`);",1)
    t=t.replace("const row={tag:TAG,",f"const row={{criterion:CRITERION,tag:TAG,",1)
    (out/f'a{criterion[1]}-r17.mjs').write_text(t,encoding='utf-8',newline='\n')

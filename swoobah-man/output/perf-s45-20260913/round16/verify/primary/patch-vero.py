import io,sys
p='vero-layer-a.mjs'
s=io.open(p,encoding='utf-8').read()
o=s

# C) controls
s=s.replace("const allowed = ['', 'prewarmoff', 'cA1', 'cA2', 'cA2rim', 'cA4', 'cA5', 'cA6'];",
            "const allowed = ['', 'nocache', 'cA1', 'cA2', 'cA2rim', 'cA3', 'cLATE', 'cA4', 'cA5', 'cA6'];")
# A) counters
s=s.replace("W.__V={rafDepth:0,paints:0,kIn:0,kOff:0,sIn:0,sOff:0,gIn:0,gOff:0,gMpxIn:0,gMpxOff:0,pIn:0,pOff:0,hDirect:0,hDirectRim:0,forcedWidthBytes:0,drawn:{},clips:{}};",
 "W.__V={rafDepth:0,paints:0,kIn:0,kOff:0,sIn:0,sOff:0,gIn:0,gOff:0,gMpxIn:0,gMpxOff:0,pIn:0,pOff:0,hDirect:0,hDirectRim:0,forcedWidthBytes:0,"
 "lateFillIn:0,lateFillOff:0,lateReserveIn:0,lateAnyIn:0,forcedLateMisses:0,cells:{},cellWin:0,lastOffPaintMs:null,lastOffPaintPaint:null,drawn:{},clips:{}};\n"
 "    W.__padIdx=new WeakMap(); W.__padN=0;")
# B) drawImage wrapper: stack attribution + cell census (window-gated)
old="P.drawImage=function(){const V=W.__V,on=this.canvas&&this.canvas.id==='screen'; if(V.rafDepth>0){if(on)V.sIn++;else V.kIn++;}else{if(on)V.sOff++;else V.kOff++;}"
new=("P.drawImage=function(){const V=W.__V,on=this.canvas&&this.canvas.id==='screen';"
 " if(V.rafDepth>0){if(on)V.sIn++;else V.kIn++;}else{if(on)V.sOff++;else{V.kOff++;V.lastOffPaintMs=performance.now();V.lastOffPaintPaint=V.paints;}}"
 " if(!on){const st=(new Error()).stack||'';"
 "  const isFill=st.indexOf('s41DispLateFillOne')>=0, isRes=st.indexOf('s41DispLateReserve')>=0,"
 "        isAnyLate=isFill||isRes||st.indexOf('s41DispLateCell')>=0||st.indexOf('s41DispWantLateCell')>=0;"
 "  if(isFill){if(V.rafDepth>0)V.lateFillIn++;else V.lateFillOff++;}"
 "  if(isRes&&V.rafDepth>0)V.lateReserveIn++;"
 "  if(isAnyLate&&V.rafDepth>0)V.lateAnyIn++;"
 "  if(V.cellWin&&arguments.length===9){const c=this.canvas;let pi=W.__padIdx.get(c);if(pi===undefined){pi=W.__padN++;W.__padIdx.set(c,pi);}"
 "   const im=arguments[0]||{},sid=(im.src||'')+'#'+(im.width||im.naturalWidth||0);"
 "   const k=pi+'|'+sid+'|sx'+arguments[1]+'|'+arguments[7]+'x'+arguments[8];"
 "   const e=V.cells[k]||(V.cells[k]={n:0,bytes:(arguments[7]||0)*(arguments[8]||0)*4,first:V.paints});e.n++;}}")
assert old in s; s=s.replace(old,new)
# D) query for the no-cache mechanism comparator
s=s.replace("const query=['prewarmoff','cA2','cA2rim'].includes(CONTROL)?'&dispready=off':'';",
            "const query=['nocache','cA2','cA2rim'].includes(CONTROL)?'&dispready=off':'';")
# E) cA3 real forced miss: evict one resident late bitmap each paint of the control window
old2="        if(control==='cA2'){"
new2=("        if(control==='cA3'&&W.__V.forcedLateMisses<3){const S=W.SwoobahCastS41&&W.SwoobahCastS41.__sheets?W.SwoobahCastS41.__sheets():{};"
 "outer:for(const fig in S)for(const clip in S[fig])for(const skin in S[fig][clip]){const m=S[fig][clip][skin].dispLate;if(!m)continue;"
 "for(const key in m){const e=m[key];if(e&&e.bmp){if(e.bmp.close)e.bmp.close();delete m[key];W.__V.forcedLateMisses++;break outer;}}}}\n"
 "        if(control==='cLATE'&&!W.__V.cLateDone){W.__V.cLateDone=true;const S=W.SwoobahCastS41&&W.SwoobahCastS41.__sheets?W.SwoobahCastS41.__sheets():{};"
 "outer2:for(const fig in S)for(const clip in S[fig])for(const skin in S[fig][clip]){const m=S[fig][clip][skin].dispLate;if(!m)continue;"
 "for(const key in m){const e=m[key];if(e&&e.bmp){if(e.bmp.close)e.bmp.close();delete m[key];W.__V.forcedLateMisses++;}}}}\n"
 "        if(control==='cA2'){")
assert old2 in s; s=s.replace(old2,new2)
# F) snapshot: carry cells map + open/close the census window
s=s.replace("v.__lateInv=inv;return v});","v.__lateInv=inv;v.nowMs=performance.now();return v});\n"
 "  const cellWin=(on)=>page.evaluate((o)=>{if(o){window.__V.cells={};window.__V.cellWin=1;}else window.__V.cellWin=0;},on);")
# open the census only for the last 10 s window
s=s.replace("await new Promise(r=>setTimeout(r,Math.max(0,(SECS-10)*1000-(Date.now()-t0)))); const lastStart=await snap(),tLast=Date.now();",
 "await new Promise(r=>setTimeout(r,Math.max(0,(SECS-10)*1000-(Date.now()-t0)))); const lastStart=await snap(),tLast=Date.now(); await cellWin(true);")
s=s.replace("await new Promise(r=>setTimeout(r,10000)); const b=await snap(),t1=Date.now();",
 "await new Promise(r=>setTimeout(r,10000)); const b=await snap(),t1=Date.now(); await cellWin(false);")
# G) row fields
old3="    total:{offPaintPerSec:rate(a,b,'kOff',totalSec)"
new3=("    lateAttrib:{lateFillInPaint:delta(lastStart,b,'lateFillIn'),lateFillOffPaint:delta(lastStart,b,'lateFillOff'),"
 "lateReserveInPaint:delta(lastStart,b,'lateReserveIn'),lateAnyInPaint:delta(lastStart,b,'lateAnyIn'),"
 "lateFillInPaintTotal:b.lateFillIn||0,lateFillOffPaintTotal:b.lateFillOff||0,forcedLateMisses:b.forcedLateMisses||0},\n"
 "    workingSet:(function(){const c=b.cells||{};const ks=Object.keys(c);let tot=0,by=0;for(const k of ks){tot+=c[k].n;by+=c[k].bytes;}\n"
 "      const byFreq=ks.slice().sort((x,y)=>c[y].n-c[x].n), byFirst=ks.slice().sort((x,y)=>c[x].first-c[y].first);\n"
 "      const curve=(ord)=>{let cb=0,cn=0;const pts=[];for(const k of ord){cb+=c[k].bytes;cn+=c[k].n;pts.push([+(cb/1048576).toFixed(3),+(cn/Math.max(1,tot)).toFixed(4)]);}return pts;};\n"
 "      const need=(pts,f)=>{for(const p of pts)if(p[1]>=f)return p[0];return null;};\n"
 "      const cf=curve(byFreq),co=curve(byFirst);\n"
 "      return {distinctCells:ks.length,demands:tot,totalMb:+(by/1048576).toFixed(3),"
 "mbFor90pctFreqRanked:need(cf,0.90),mbFor90pctFirstDemand:need(co,0.90),"
 "mbFor50pctFreqRanked:need(cf,0.50),curveFreq:cf.filter((_,i)=>i%Math.max(1,Math.ceil(ks.length/12))===0)};})(),\n"
 "    total:{offPaintPerSec:rate(a,b,'kOff',totalSec)")
assert old3 in s; s=s.replace(old3,new3)
s=s.replace("directRimTotal:b.__c?.directRimCells??null},","directRimTotal:b.__c?.directRimCells??null,lateFull:b.__c?.lateFull??null,latePending:b.__c?.latePending??null,lateQueued:b.__c?.lateQueued??null,lateReady:b.__c?.lateReady??null,lateBytesMb:b.__c?.lateMb??null,warmComplete:b.__c?.warmComplete??null,recordsStarted:b.__c?.recordsStarted??null,recordsMax:b.__c?.recordsMax??null,lastOffPaintOrdinal:b.lastOffPaintPaint??null,lastOffPaintAgeMs:b.lastOffPaintMs===null?null:+(b.nowMs-b.lastOffPaintMs).toFixed(1)},")
s=s.replace("churn15-${TAG}.json","vero-${TAG}.json")
io.open(p,'w',encoding='utf-8',newline='').write(s)
print('patched, changed=',s!=o,'len',len(s))

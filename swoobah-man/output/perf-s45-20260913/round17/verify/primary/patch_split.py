import io,sys
src=io.open('a2-vero.mjs',encoding='utf-8').read()
def rep(a,b):
    global src
    assert src.count(a)==1, (src.count(a), a[:70])
    src=src.replace(a,b)

rep("const CRITERION = 'A2';","const CRITERION = 'A2SPLIT';")
rep("if (!['','nocache','cA2','cA2rim'].includes(CONTROL)) throw new Error(`bad ${CRITERION} VCONTROL ${CONTROL}`);",
    "const BUDGET_MIB = Number(process.env.VBUDGET || 0);\nif (!['','nocache','split','splitnocache','budget'].includes(CONTROL)) throw new Error(`bad ${CRITERION} VCONTROL ${CONTROL}`);")

# --- product mutations ---
OLD_HIT = "    if (e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }"
NEW_HIT = "    if (root.__A2D) root.__A2D(rec, key, e, slot, cw, ch);\n" + OLD_HIT
OLD_WANT = "    if (!map[key]) s41DispLateReserve(rec, i, cw, ch, slot, map, key);"
NEW_WANT = "    if (!map[key]) { s41DispLateReserve(rec, i, cw, ch, slot, map, key); if (root.__A2R) root.__A2R(rec, key, !!map[key]); }"
NOFILL_WANT = "    if (!map[key]) { if (root.__A2R) root.__A2R(rec, key, false); }"
OLD_BUD = "var S41_DISP_LATE_BYTES_PER_FIGURE = 6 * 1024 * 1024;"

rep("  if(CONTROL==='cA2')rep('        s41DispShotDeadline = 0; s41DispShotAttempted = false;',`        s41DispShotDeadline = 0; s41DispShotAttempted = false; s41DispDirectCells += ${K};`);\n",
    "  if(CONTROL==='split'||CONTROL==='splitnocache'){\n"
    "    rep(" + repr(OLD_HIT) + "," + repr(NEW_HIT) + ");\n"
    "    rep(" + repr(OLD_WANT) + "," + repr(NEW_WANT if True else '') + ");\n"
    "  }\n"
    "  if(CONTROL==='splitnocache')rep(" + repr(NEW_WANT) + "," + repr(NOFILL_WANT) + ");\n"
    "  if(BUDGET_MIB>0)rep(" + repr(OLD_BUD) + ",`var S41_DISP_LATE_BYTES_PER_FIGURE = ${BUDGET_MIB} * 1024 * 1024;`);\n")
rep("  if(CONTROL==='cA2rim')rep('        s41DispShotDeadline = 0; s41DispShotAttempted = false;',`        s41DispShotDeadline = 0; s41DispShotAttempted = false; s41DispDirectRimCells += ${K};`);\n","")
rep("  if(CONTROL==='budgetup'||CONTROL==='cA4')rep('var S41_DISP_LATE_BYTES_PER_FIGURE = 6 * 1024 * 1024;','var S41_DISP_LATE_BYTES_PER_FIGURE = 30 * 1024 * 1024;');\n","")

# served-md5 gate: any split/budget arm is a source control
rep("  const sourceControl=['nocache','cA2','cA2rim','cA4','budgetup'].includes(CONTROL);",
    "  const sourceControl=['nocache','split','splitnocache','budget'].includes(CONTROL)||BUDGET_MIB>0;")
# mutate served body whenever a budget override is set even with empty control
rep("=== 'js/xlplay.js' && CONTROL) body=mutateProduct(body);", "=== 'js/xlplay.js' && (CONTROL||BUDGET_MIB>0)) body=mutateProduct(body);")

# --- page-side instrument ---
rep("    W.__padIdx=new WeakMap();",
    "    W.__S={ids:new WeakMap(),n:0,seen:new Map(),cls:{},win:0,w:{},stream:[],streamCap:400000,refused:0,admitted:0};\n"
    "    W.__A2D=function(rec,key,e,slot,cw,ch){\n"
    "      const S=W.__S; let rid=S.ids.get(rec); if(rid===undefined){rid=S.n++;S.ids.set(rec,rid);}\n"
    "      const gk=rid+'|'+key; const st=S.seen.get(gk); let cls;\n"
    "      if(e&&e.bmp)cls='hit'; else if(e)cls='pending';\n"
    "      else if(st===undefined)cls='compulsory';\n"
    "      else if(st.everAdmitted)cls='evicted'; else cls='refused';\n"
    "      S.cls[cls]=(S.cls[cls]||0)+1;\n"
    "      if(S.win){S.w[cls]=(S.w[cls]||0)+1; if(S.stream.length<S.streamCap)S.stream.push([gk,cw*ch*4,slot,cls,W.__V.paints]);}\n"
    "      if(st===undefined)S.seen.set(gk,{everAdmitted:!!e,n:1}); else {st.n++; if(e)st.everAdmitted=true;}\n"
    "    };\n"
    "    W.__A2R=function(rec,key,ok){const S=W.__S; if(ok)S.admitted++; else S.refused++;\n"
    "      let rid=S.ids.get(rec); if(rid===undefined){rid=S.n++;S.ids.set(rec,rid);}\n"
    "      const st=S.seen.get(rid+'|'+key); if(st&&ok)st.everAdmitted=true;};\n"
    "    W.__padIdx=new WeakMap();")

# snapshot carries the split
rep("    v.__lateInv=inv;v.nowMs=performance.now();return v});",
    "    v.__lateInv=inv;v.nowMs=performance.now();\n"
    "    const S=window.__S; v.__split={cls:S.cls,win:S.w,distinctSeen:S.seen.size,admitted:S.admitted,refused:S.refused,streamLen:S.stream.length};\n"
    "    return v});")
rep("  const cellWin=(o)=>page.evaluate((x)=>{if(x){window.__V.cells={};window.__V.winWarm=0;window.__V.winCold=0;window.__V.winColdBytes=0;window.__V.cellWin=1;}else window.__V.cellWin=0;},o);",
    "  const cellWin=(o)=>page.evaluate((x)=>{if(x){window.__V.cells={};window.__V.winWarm=0;window.__V.winCold=0;window.__V.winColdBytes=0;window.__V.cellWin=1;window.__S.w={};window.__S.win=1;}else {window.__V.cellWin=0;window.__S.win=0;}},o);")
# dump the stream
rep("  writeFileSync(join(OUT,`vero-${TAG}.json`)",
    "  const stream=await page.evaluate(()=>window.__S.stream);\n"
    "  writeFileSync(join(OUT,`stream-${TAG}.json`),JSON.stringify(stream));\n"
    "  row.split={budgetMib:BUDGET_MIB||6, ...(b.__split||{})};\n"
    "  writeFileSync(join(OUT,`vero-${TAG}.json`)")
io.open('a2split-vero.mjs','w',encoding='utf-8',newline='\n').write(src)
print('written', len(src))

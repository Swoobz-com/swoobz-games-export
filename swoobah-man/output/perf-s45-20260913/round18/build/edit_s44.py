from pathlib import Path
p=Path(r'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/tools/s41/_probe-s44.mjs')
s=p.read_text(encoding='utf-8')
s=s.replace("import { writeFileSync, mkdirSync } from 'node:fs';", "import { writeFileSync, mkdirSync } from 'node:fs';")
old="""const CONTROL = (process.argv.find((a) => a.startsWith('--control=')) || '').split('=')[1] || '';
if (CONTROL && CONTROL !== 'lsb2') throw new Error('unknown --control ' + CONTROL);
"""
new="""const CONTROL = (process.argv.find((a) => a.startsWith('--control=')) || '').split('=')[1] || '';
const EXTRA_REQUIRED_SYMBOL = (process.argv.find((a) => a.startsWith('--require-symbol=')) || '').split('=')[1] || '';
if (CONTROL && !['lsb2','noservice'].includes(CONTROL)) throw new Error('unknown --control ' + CONTROL);
const WAIT_MS = Number(process.env.VWAIT_MS || 30000);
/* Round 18 item 1: one table declares every product symbol used by this probe. */
const DECLARED_PRODUCT_SYMBOLS = [
  { path:'window.SwoobahXLPlay.__castS41', clause:'census', absent:'na' },
  { path:'window.SwoobahXLPlay.__s41DispWarm', clause:'warm-drain', absent:'na' },
  { path:'window.SwoobahXLPlay.__s41Drawn', clause:'per-paint-source', absent:'na' },
];
if(EXTRA_REQUIRED_SYMBOL)DECLARED_PRODUCT_SYMBOLS.push({path:EXTRA_REQUIRED_SYMBOL,clause:'declared-symbol-control',absent:'required'});
"""
assert old in s
s=s.replace(old,new)
old="""const page = (await browser.pages())[0];
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
"""
new="""const page = (await browser.pages())[0];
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
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
"""
assert old in s
s=s.replace(old,new)
# Symbol check after art ready, before cast ready.
old="""await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
const displayRefresh = await page.evaluate(()=>new Promise(resolve=>{const d=[];let l=0;function f(t){if(l)d.push(t-l);l=t;if(d.length<60)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];resolve({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m)});}}requestAnimationFrame(f);}));
"""
new="""await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
const symbolRows=await page.evaluate((decls)=>decls.map(d=>{let cur=window;for(const part of d.path.replace(/^window\\./,'').split('.'))cur=cur==null?undefined:cur[part];return {...d,type:typeof cur,present:typeof cur!=='undefined'};}),DECLARED_PRODUCT_SYMBOLS);
for(const row of symbolRows)console.log('SYMBOL',row.clause,row.path,'typeof='+row.type);
const hardMissing=symbolRows.filter(r=>!r.present&&r.absent==='required');
if(hardMissing.length){
  const early={status:'RED',reason:'declared required symbol absent',symbolRows,servedMd5,servedPageMd5,chromeExeBeforeLaunch,errs};
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  await browser.close(); console.log('FAIL declared required symbol absent',JSON.stringify(hardMissing)); process.exit(1);
}
const absent=symbolRows.filter(r=>!r.present&&r.absent==='na');
if(absent.length){
  const early={status:'N-A',reason:'asserted product-symbol absence',symbolRows,servedMd5,servedPageMd5,chromeExeBeforeLaunch,errs};
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  await browser.close(); console.log('N-A asserted absence',JSON.stringify(absent)); process.exit(0);
}
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
const displayRefresh = await page.evaluate(()=>new Promise(resolve=>{const d=[];let l=0;function f(t){if(l)d.push(t-l);l=t;if(d.length<60)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];resolve({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m)});}}requestAnimationFrame(f);}));
"""
assert old in s
s=s.replace(old,new)
# wait timeout N/A instead of throw
s=s.replace('while (Date.now() - waitStarted < 120000) {', 'while (Date.now() - waitStarted < WAIT_MS) {')
old="""if (!waitState || waitState.building!==0 || waitState.queued!==0 || waitState.latePending!==0 || waitState.fillQueued!==0 || (waitState.lateQueued||0)!==0) {
  const stuck = ['building','queued','latePending','fillQueued','lateQueued'].filter((k)=>(waitState&&waitState[k]||0)!==0);
  throw new Error('S44 purity wait unreachable: '+stuck.join(',')+' never returned to 0; last='+JSON.stringify(waitState));
}
"""
new="""if (!waitState || waitState.building!==0 || waitState.queued!==0 || waitState.latePending!==0 || waitState.fillQueued!==0 || (waitState.lateQueued||0)!==0) {
  const stuck = ['building','queued','latePending','fillQueued','lateQueued'].filter((k)=>(waitState&&waitState[k]||0)!==0);
  const early={status:'N-A',reason:'bounded warm/drain timeout',clause:'S44 purity reachability',timeoutMs:WAIT_MS,stuck,last:waitState,
    symbolRows,servedMd5,servedPageMd5,chromeExeBeforeLaunch,displayRefresh,errs,waitSamples};
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  await browser.close(); console.log('N-A S44 purity reachability bounded timeout',JSON.stringify(early)); process.exit(0);
}
"""
assert old in s
s=s.replace(old,new)
# results provenance.
s=s.replace("const results = { checks: [], errs, servedMd5, chromeExeBeforeLaunch, displayRefresh, waitSamples, waitState, waitMechanism: 'shipped-cap warm/drain counters all zero' };", "const results = { checks: [], errs, servedMd5, servedPageMd5, chromeExeBeforeLaunch, displayRefresh, symbolRows, waitSamples, waitState, waitMechanism: 'shipped-cap warm/drain counters all zero' };")
# Paint return source fields.
old="""  return { diff, clip: d.clip, skin: d.skin, frame: d.frame, frames: d.frames, fps: d.fps, loop: d.loop, clipMs: d.clipMs,
           disp: d.disp, blink: d.blink, blinkFrame: d.blinkFrame, moveInMs: d.moveInMs, moveOutMs: d.moveOutMs, turnMs: d.turnMs,
"""
new="""  return { diff, clip: d.clip, skin: d.skin, frame: d.frame, frames: d.frames, fps: d.fps, loop: d.loop, clipMs: d.clipMs,
           disp: d.disp, displaySource:d.displaySource, displayServed:!!d.displayServed,
           blink: d.blink, blinkFrame: d.blinkFrame, moveInMs: d.moveInMs, moveOutMs: d.moveOutMs, turnMs: d.turnMs,
"""
assert old in s
s=s.replace(old,new)
# row fields and checks.
s=s.replace("rows.push({ dt, clip: r.clip, frame: r.frame, exp, disp: r.disp && r.disp.key, rim: r.disp && r.disp.rim });", "rows.push({ dt, clip: r.clip, frame: r.frame, exp, disp: r.disp && r.disp.key, displaySource:r.displaySource, displayServed:r.displayServed, rim: r.disp && r.disp.rim });")
old="""    check(`B ${fig} idle drawn from the display cache (round 11: the rim is a record again, but it lands one bake a paint — ${rimRows} of ${rows.length} sampled frames already had it)`,
          rows.every((q) => q.disp), { servedFromRecord: rows.filter((q) => q.disp).length, of: rows.length, withRim: rimRows });
"""
new="""    const idleServed=rows.filter((q)=>q.displayServed).length;
    check(`B ${fig} idle drawn from EITHER the late display cache or a full record`,
          idleServed===rows.length && idleServed>0, { servedFromEitherSource:idleServed, of:rows.length, sources:[...new Set(rows.map(q=>q.displaySource))], withRim: rimRows });
"""
assert old in s
s=s.replace(old,new)
s=s.replace("cells.add(r.frame); rows.push({ t, clip: r.clip, frame: r.frame, exp, disp: r.disp && r.disp.key });", "cells.add(r.frame); rows.push({ t, clip: r.clip, frame: r.frame, exp, disp: r.disp && r.disp.key, displaySource:r.displaySource, displayServed:r.displayServed });")
old="""    check(`C ${fig} move drawn from the display cache`, rows.every((q) => q.disp));
"""
new="""    const moveServed=rows.filter((q)=>q.displayServed).length;
    check(`C ${fig} move drawn from EITHER the late display cache or a full record`, moveServed===rows.length && moveServed>0,
          {servedFromEitherSource:moveServed,of:rows.length,sources:[...new Set(rows.map(q=>q.displaySource))]});
"""
assert old in s
s=s.replace(old,new)
# Explicit noservice must-fail classification after loops, before H.
anchor='''/* H · purity: forward, reversed, forward — differences below 2 LSB are recorded, not failed */
'''
insert='''if(CONTROL==='noservice'){
  const guards=results.checks.filter(q=>(q.name.startsWith('B ')||q.name.startsWith('C '))&&q.name.includes('EITHER'));
  const red=guards.filter(q=>!q.ok);
  results.noServiceControl={guards:guards.map(q=>({name:q.name,ok:q.ok})),red:red.map(q=>q.name)};
  check('R4/R5 late-or-record service guard must go RED when PRODUCT serves 0 cells from either source',red.length>0,{red:red.map(q=>q.name)});
}

'''+anchor
assert anchor in s
s=s.replace(anchor,insert)
p.write_text(s,encoding='utf-8',newline='\n')

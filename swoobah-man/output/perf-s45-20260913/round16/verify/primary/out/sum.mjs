import {readFileSync,readdirSync} from 'node:fs';
const fs=readdirSync('.').filter(f=>f.startsWith('vero-')&&f.endsWith('.json'));
const rows=[];
for(const f of fs){try{const r=JSON.parse(readFileSync(f,'utf8')).row;rows.push(r);}catch(e){}}
rows.sort((a,b)=>a.tag.localeCompare(b.tag));
const p=(x)=>x===null||x===undefined?'-':(typeof x==='number'?x.toFixed(4):x);
console.log(['tag','md5','ph','ctl','chrome','hz','err','paints/s','A1 last10 off/s','A1 first10 off/s','A2 body/paint','A2 rim/paint','A5 tdu/s','A6 in','A6 off','A4 projMB','lateFull','lateMaxMB','lateMB','fillInPaint','idealHit%','coldMiss%','allTimeMB','distinct'].join('\t'));
for(const r of rows){
 console.log([r.tag,r.treeMd5.slice(0,8),r.phone?1:0,r.control||'-',r.chromeExeBeforeLaunch,r.displayRefresh.hz,r.pageErrors,p(r.paintsPerSec),p(r.last10.offPaintPerSec),p(r.first10.offPaintPerSec),p(r.last10.productDirectBodyPerPaint),p(r.last10.productDirectRimPerPaint),p(r.last10.toDataURLPerSec),p(r.last10.readbackMpxInPerSec),p(r.last10.readbackMpxOffPerSec),p(r.product.sixFigureProjectionMb),r.product.lateFull,p(r.product.lateMaxMb),p(r.product.lateBytesMb),r.lateAttrib.lateFillInPaint,p(r.workingSet.idealHitPct),p(r.workingSet.compulsoryMissPct),p(r.workingSet.allTimeMb),r.workingSet.allTimeDistinct].join('\t'));
}

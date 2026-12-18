import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
const [criterion='a1', pairsArg='5', portArg='5540'] = process.argv.slice(2);
const pairs=Number(pairsArg), basePort=Number(portArg);
const root=resolve('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man');
const out=join(root,'output/perf-s45-20260913/round17/build/layer-a',criterion+'-pairs');mkdirSync(out,{recursive:true});
const harness=join(root,'output/perf-s45-20260913/round17/build',criterion+'-r17.mjs');
const md5=createHash('md5').update(readFileSync(join(root,'js','xlplay.js'))).digest('hex');
const rows=[];
for(let pair=1;pair<=pairs;pair++){
  const order=pair%2?['','nocache']:['nocache',''];
  for(let arm=0;arm<order.length;arm++){
    const control=order[arm],tag=`${criterion}-p${pair}-${control||'main'}`,dir=join(out,tag);mkdirSync(dir,{recursive:true});
    const env={...process.env,VGAME:root,VMD5:md5,VPORT:String(basePort+(pair-1)*2+arm),VOUT:dir,VTAG:tag,VCONTROL:control,VSECS:'50',VSETTLE_MS:'10000'};
    const began=new Date().toISOString();
    const r=spawnSync(process.execPath,[harness],{cwd:root,env,encoding:'utf8',maxBuffer:20*1024*1024,timeout:120000});
    writeFileSync(join(dir,'run.log'),r.stdout+(r.stderr||'')+`\nEXIT=${r.status} BEGAN=${began} ENDED=${new Date().toISOString()}\n`);
    if(r.status!==0)throw new Error(`${tag} exit ${r.status}: ${(r.stderr||r.stdout).slice(-1000)}`);
    const data=JSON.parse(readFileSync(join(dir,`vero-${tag}.json`),'utf8'));rows.push(data.row);
    console.log(new Date().toISOString(),tag,'hz',data.row.displayRefresh.hz,'chrome',data.row.chromeExeBeforeLaunch,'fills',data.row.last10.lateFillPerSec,'body',data.row.last10.productDirectBodyPerPaint,'rim',data.row.last10.productDirectRimPerPaint);
  }
}
writeFileSync(join(out,'rows.json'),JSON.stringify(rows,null,1));
console.log('WROTE',join(out,'rows.json'));

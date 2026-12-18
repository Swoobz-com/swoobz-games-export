import { spawnSync } from 'node:child_process';
import { mkdirSync,readFileSync,writeFileSync } from 'node:fs';
import { join,resolve } from 'node:path';
import { createHash } from 'node:crypto';
const [criterion='a1',mode='nocache',pairsArg='5',portArg='5630']=process.argv.slice(2);
const pairs=Number(pairsArg),basePort=Number(portArg);
const root=resolve('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man');
const head=join(root,'output/perf-s45-20260913/round18/build/lf-head-tree');
const out=join(root,'output/perf-s45-20260913/round18/build/layer-a',criterion+'-'+mode);mkdirSync(out,{recursive:true});
const harness=join(root,'output/perf-s45-20260913/round18/build',criterion==='a2'?'a2split-r18.mjs':criterion+'-r18.mjs');
const hash=(p)=>createHash('md5').update(readFileSync(join(p,'js','xlplay.js'))).digest('hex');
const md5s={r18:hash(root),head:hash(head)};const rows=[];let launch=0;
function armsFor(pair){
 if(mode==='nocache'){const a=pair%2?[{tree:'r18',control:'split'===criterion?'split':''},{tree:'r18',control:'nocache'}]:[{tree:'r18',control:'nocache'},{tree:'r18',control:''}];return a;}
 if(mode==='split')return pair%2?[{tree:'r18',control:'split'},{tree:'r18',control:'splitnocache'}]:[{tree:'r18',control:'splitnocache'},{tree:'r18',control:'split'}];
 if(mode==='trees')return pair%2?[{tree:'head',control:''},{tree:'r18',control:''}]:[{tree:'r18',control:''},{tree:'head',control:''}];
 throw new Error('bad mode '+mode);
}
for(let pair=1;pair<=pairs;pair++)for(const arm of armsFor(pair)){
 const game=arm.tree==='head'?head:root;const tag=`${criterion}-p${pair}-${arm.tree}-${arm.control||'main'}`;const dir=join(out,tag);mkdirSync(dir,{recursive:true});
 const env={...process.env,VGAME:game,VMD5:md5s[arm.tree],VPORT:String(basePort+launch++),VOUT:dir,VTAG:tag,VCONTROL:arm.control,VSECS:'50',VSETTLE_MS:'10000',VTHR:'4'};
 const began=new Date().toISOString();const r=spawnSync(process.execPath,[harness],{cwd:root,env,encoding:'utf8',maxBuffer:30*1024*1024,timeout:180000});
 writeFileSync(join(dir,'run.log'),r.stdout+(r.stderr||'')+`\nEXIT=${r.status} BEGAN=${began} ENDED=${new Date().toISOString()}\n`);
 if(r.status!==0)throw new Error(`${tag} exit ${r.status}: ${(r.stderr||r.stdout).slice(-2000)}`);
 const data=JSON.parse(readFileSync(join(dir,`vero-${tag}.json`),'utf8'));rows.push(data.row);
 console.log(new Date().toISOString(),tag,'md5',data.row.servedMd5,'chrome',data.row.chromeExeBeforeLaunch,'hz',data.row.displayRefresh?.hz,'errors',data.row.pageErrors,'fills',data.row.last10?.lateFillPerSec,'body',data.row.last10?.productDirectBodyPerPaint,'rim',data.row.last10?.productDirectRimPerPaint,'obs6',data.row.product?.sixFigureProjectionMb);
}
writeFileSync(join(out,'rows.json'),JSON.stringify({criterion,mode,md5s,rows},null,2));
console.log('WROTE',join(out,'rows.json'));

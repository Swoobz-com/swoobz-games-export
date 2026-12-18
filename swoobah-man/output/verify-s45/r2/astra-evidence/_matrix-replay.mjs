import {readFileSync} from 'node:fs';import {resolve} from 'node:path';import vm from 'node:vm';
const GAME='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const H=readFileSync(resolve(GAME,'tools/s45/histogram.mjs'),'utf8');const j=readFileSync(resolve(GAME,'output/verify-s45/r2/astra-evidence/desktop-1x-s38-r1.json'),'utf8');
const reducer=H.slice(H.indexOf('function q('),H.indexOf('/* ticks-per-vsync'))+H.slice(H.indexOf('function ticksPerSecond('),H.indexOf('function pickCache('))+H.slice(H.indexOf('function summary('),H.indexOf('/* ── step 7:'));
const main=H.slice(H.indexOf('(async () => {',H.indexOf('/* ── main')));
for(const hasPrior of [false,true]){
 const OUT=resolve(GAME,'output/verify-s45/r2/astra-evidence/virtual-matrix'),name='desktop-1x-s38-r1';const files=new Map(hasPrior?[[resolve(OUT,name+'.json'),j]]:[]);const messages=[];
 const c=vm.createContext({OUT,CELLS:['desktop-1x-s38'],GATE_MS:16.7,PAUSE_MS:250,r2:v=>Math.round(v*100)/100,resolve,
 flag:(f,d)=>({'--matrix':true,'--reps':1}[f]??d),startServer:async()=>({pid:0,kill(){}}),runCell:async()=>{throw Error('ASTRA_FRESH_CELL_TIMED_OUT');},
 readdirSync:()=>[...files.keys()].map(p=>p.split(String.fromCharCode(92)).pop().split('/').pop()),readFileSync:p=>files.get(p),existsSync:p=>files.has(p),writeFileSync:(p,s)=>files.set(p,s),
 console:{log:(...x)=>messages.push(x.join(' ')),error:(...x)=>messages.push(x.join(' '))},process:{exit:code=>messages.push('EXIT '+code)}});
 vm.runInContext(reducer,c);await vm.runInContext(main,c);
 console.log('MATRIX REPLAY prior passing JSON =',hasPrior);for(const m of messages){for(const l of m.split(String.fromCharCode(10)))if(l.startsWith('RUN FAILED')||l.startsWith('Verdict:')||l.startsWith('EXIT'))console.log(l);}
 console.log('failed marker written:',files.has(resolve(OUT,name+'.FAILED.txt')));
}

import {spawn} from 'node:child_process';
import {writeFileSync,readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createServer} from 'node:net';
const E=dirname(fileURLToPath(import.meta.url)),GAME=resolve(E,'../../../..');
const mode=process.argv[2]||'standard';
const env={...process.env,PORT_XL:'5197',ASTRA_GAME:GAME,ASTRA_EVIDENCE:E};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function free(port){const s=createServer();await new Promise((r,j)=>{s.once('error',j);s.listen(port,'127.0.0.1',r);});await new Promise(r=>s.close(r));}
async function run(label,file,args=[],extra={}){
 console.log('COMMAND',label);let output='';const p=spawn(process.execPath,['--import',pathToFileURL(resolve(E,'preload.mjs')).href,resolve(GAME,file),...args],{cwd:GAME,env:{...env,...extra},stdio:['ignore','pipe','pipe']});
 for(const stream of [p.stdout,p.stderr])stream.on('data',d=>{process.stdout.write(d);output+=d;});
 const timer=setTimeout(()=>p.kill(),240000);const code=await new Promise(r=>p.on('exit',r));clearTimeout(timer);
 writeFileSync(resolve(E,label.replace(/[^a-z0-9_-]/gi,'_')+'.txt'),output);console.log('EXIT',label,code);return code;
}
async function serverTests(){await free(5197);const s=spawn(process.execPath,[resolve(GAME,'serve.mjs'),'5197'],{cwd:GAME,stdio:['ignore','pipe','pipe']});console.log('OWN_SERVER_PID',s.pid);s.stdout.on('data',d=>process.stdout.write(d));
 try{let ready=false;for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:5197/boardxl.html')).ok){ready=true;break;}}catch{}await delay(100);}if(!ready)throw Error('server failed');
 await run('s38-dump','tools/s41/_probe-s41.mjs',['dump','s38','astra-engine-r2']);
 const bin=readFileSync(resolve(E,'artifacts/live-s41/px-astra-engine-r2.bin')),law=readFileSync(resolve(GAME,'output/live-s41/px-HEAD.bin'));
 const md5=b=>createHash('md5').update(b).digest('hex');console.log('S38_MD5',md5(bin),'LAW_MD5',md5(law),'BYTE_IDENTICAL',bin.equals(law));
 await run('s44','tools/s41/_probe-s44.mjs');
 await run('rim-flip-cyan','tools/s41/_probe-rim-flip.mjs');
 await run('rim-flip-violet','tools/s41/_probe-rim-flip.mjs',[],{GHOST:'1'});
 }finally{if(s.exitCode===null){const exit=new Promise(r=>s.once('exit',r));s.kill();await exit;}console.log('OWN_SERVER_CLOSED',s.pid);}
}
if(mode==='standard'){
 await serverTests();await free(5197);await run('blink-port5197-headed',resolve(E,'blink-port5197.mjs'));await free(5197);await run('ticks-s41-port5197','tools/s45/_probe-ticks.mjs',['s41','5197']);await free(5197);
}else if(mode==='ticks'){
 await free(5197);await run('ticks-s41-port5197-repeat','tools/s45/_probe-ticks.mjs',['s41','5197']);await free(5197);
}else if(mode==='controls'){
 await free(5197);await run('blink-must-fail-never',resolve(E,'blink-port5197.mjs'),['--control=never']);await free(5197);await run('ghost-trace-must-fail','_qa-ghost-trace.mjs',['--control-clip']);
}else if(mode==='drift'){
 await free(5196);await free(5197);await run('visual-diff-drift','tools/s45/_visual-diff.mjs',['drift'],{HEAD_DIR:resolve(E,'head'),NEW_DIR:GAME,HEAD_PORT:'5196',NEW_PORT:'5197'});await delay(100);await free(5196);await free(5197);
 const r=JSON.parse(readFileSync(resolve(E,'artifacts/perf-s45/round3/drift.json'),'utf8'));
 const direct=r.sweep.filter(s=>s[7]==='direct'),startup=direct.filter(s=>s[0]<=50),steady=direct.filter(s=>s[0]>50);
 console.log('R2_DRIFT_SCORE',JSON.stringify({total:r.sweep.length,stepsAfterStartup:r.sweep.length-2,direct:direct.map(s=>s[0]),startup:startup.map(s=>s[0]),steadyDirect:steady.length,percentOfAll:100*steady.length/r.sweep.length,percentExcludingStartup:100*steady.length/(r.sweep.length-2),maxAbs:r.errPxOnBlitFrames.maxAbs,uploadInFrame:r.uploadInFrame,pageerrors:r.pageerrors}));
}
console.log('PROBES_FINISHED',mode);

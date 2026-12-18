import fs from 'fs'; import {pathToFileURL} from 'url';
const B='C:/Users/Erstr/swoobz-keno/app/platform/public/originals/keno/js/';
const K=await import(pathToFileURL(B+'keno-console.js').href);
const code=fs.readFileSync(process.argv[2]+'/loop.js','utf8');
const U=1_000_000n; globalThis.document={hidden:false};
async function run(n,{roundsMax=K.AUTO_ROUNDS_MAX}={}){
  let played=0, planned, active=false; const log=[];
  const r={active:false}; 
  const c={canCommit:()=>true,get:()=>({wager:U,balance:10n**15n})};
  const ids=['r','c','ct','we','W','B','D','wn','Fe','en','tn','Fa','Pe','ye','l','Cn','Ut','Ht'];
  const vals=[r,c,{value:'off'},()=>{},t=>log.push(t),()=>{},why=>{r.stopRequested=true;r.stopReason=why},async()=>{played++;return {wager:U,payout:0n}},()=>{},{value:'0'},{checked:false},async()=>{},()=>({autoplayGap:0}),{value:'0'},{fmtMoney:m=>String(m)},K.lossLimitMicro,K.lossLimitReached,roundsMax];
  // loss select value: use K.LOSS_OFF
  vals[2]={value:K.LOSS_OFF};
  const f=new Function(...ids,`return (${code});`)(...vals);
  await f(n);
  return {played,planned:r.planned,status:log.at(-1)?.slice(0,40)};
}
const cases=[1,99,100,101,500,5000,1e9,Infinity,'abc',NaN,undefined,null,0,-1,-100,'101','100',99.5,100.5,true];
for(const n of cases){const o=await run(n);console.log(String(typeof n==='string'?JSON.stringify(n):n).padEnd(10),JSON.stringify(o));}
console.log('AUTO_ROUNDS_MAX=',K.AUTO_ROUNDS_MAX);


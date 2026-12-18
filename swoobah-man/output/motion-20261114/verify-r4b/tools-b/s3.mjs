import pp from'puppeteer-core';const X='C:/Program Files/Google/Chrome/Application/chrome.exe';
const b=await pp.launch({executablePath:X,headless:true,args:['--no-sandbox']}),p=await b.newPage();
await p.goto('http://127.0.0.1:5494/boardxl.html',{waitUntil:'networkidle0'});
await p.waitForFunction('window.SwoobahXLSfx&&SwoobahXLSfx.poll',{timeout:90000});
const R=await p.evaluate(async()=>{const out={};const run=async(name,evs,id)=>{const sr=44100,oc=new OfflineAudioContext(1,sr*3,sr);
if(id)oc.createWaveShaper=function(){return this.createGain()};
SwoobahXLSfx.__ctx(oc);const q=128/sr,m=new Map();
for(const[t,f]of evs){const k=Math.ceil(t/q)*q;(m.get(k)||m.set(k,[]).get(k)).push(f)}
for(const[k,fs]of m)oc.suspend(k).then(()=>{fs.forEach(f=>SwoobahXLSfx[f]());oc.resume()});
const d=(await oc.startRendering()).getChannelData(0);let pk=0;for(const v of d)pk=Math.max(pk,Math.abs(v));
out[name+(id?'-nolimit':'')]={peak:+pk.toFixed(5),dB:+(20*Math.log10(pk)).toFixed(2),n:m.size}};
const dots=[];for(let t=.1;t<2.6;t+=.125)dots.push([t,'playDot']);
const S3=[[.5,'playStep'],[.5,'playStrike'],[.5,'playCatch']];
const AL='Start,Power,RopeDrop,RopeLive,Cashout,Search,Lunge,Withdraw,Step,Strike,Catch'.split(',');
for(const id of[0,1]){await run('brief',[...dots,...S3],id);await run('allcues',[...dots,...AL.map(f=>[.5,'play'+f])],id)}
await run('catchfirst',[...dots,[.5,'playCatch'],[.503,'playStep'],[.503,'playStrike']],0);
for(const id of[0,1])await run('stack4',[...dots,...[1,2,3,4].flatMap(()=>AL.slice(0,10).map(f=>[.5,'play'+f]))],id);
for(const o of[.02,.05,.1,.2])await run('stag'+o,[...dots,[.5,'playStep'],[.5+o,'playStrike'],[.5+2*o,'playCatch']],0);return out});
console.log(JSON.stringify(R));await b.close();

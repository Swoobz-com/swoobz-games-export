import pp from'puppeteer-core';import fs from'node:fs';const U=new URL('.',import.meta.url),z=n=>new Promise(r=>setTimeout(r,n));
const X='C:/Program Files/Google/Chrome/Application/chrome.exe',O={executablePath:X,headless:true,args:['--no-sandbox']};
const b=await pp.launch(O),R={},port=process.argv[2]||5494;
async function pg(o={}){const p=await b.newPage(),e=[];p.e=e;
p.on('pageerror',x=>e.push('PE '+x));p.on('console',m=>/error|warn/.test(m.type())&&e.push(m.type()+' '+m.text()));
await p.evaluateOnNewDocument(fs.readFileSync(new URL('p.js',U),'utf8'));
await p.setViewport(o.vp||{width:1280,height:720});
if(o.st)await p.evaluateOnNewDocument(`if(!sessionStorage.s0){sessionStorage.s0=1;localStorage.setItem('swoobah.sfx','${o.st}')}`);
if(o.thr==1)await p.evaluateOnNewDocument('Storage.prototype.getItem=Storage.prototype.setItem=()=>{throw new Error("blk")}');
if(o.thr==2)await p.evaluateOnNewDocument('Object.defineProperty(window,"localStorage",{get(){throw new Error("sec")}})');
if(o.blk){await p.setRequestInterception(true);
p.on('request',r=>/xlsfx/.test(r.url())?r.respond({status:404,body:'x'}):r.continue())}
if(o.art)await p.evaluateOnNewDocument('let v;Object.defineProperty(window,"SwoobahXLPlay",{get:()=>v,set:x=>{x.__artReady=()=>({all:false});v=x}})');
await p.evaluateOnNewDocument('document.addEventListener("DOMContentLoaded",()=>{window.__h0=document.getElementById("sfxbtn").hidden})');
await p.goto(`http://127.0.0.1:${port}/boardxl.html`,{waitUntil:'networkidle0'});
await p.waitForFunction('window.BOARD_XL_READY===true',{timeout:90000});return p}
let p=await pg();await V(p);R.a_load=await S(p);await z(1500);R.a_1500ms=await S(p);
await p.click('#go');await z(300);R.a_afterPlayClick_control=await S(p);await p.close();
await p.click('#sfxbtn');await z(300);R.s5_clickOnAgain=await S(p);
await p.reload({waitUntil:'networkidle0'});await V(p);R.s5_afterReload2=await S(p);await p.close();

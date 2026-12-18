import pp from'puppeteer-core';import fs from'node:fs';import{INSTALL}from'../../alive/lib.mjs';
const[,,port,env,seed,act,tag,vp]=process.argv,U=new URL('.',import.meta.url),rd=f=>fs.readFileSync(new URL(f,U),'utf8');
const z=n=>new Promise(r=>setTimeout(r,n)),X='C:/Program Files/Google/Chrome/Application/chrome.exe';
const b=await pp.launch({executablePath:X,headless:true,protocolTimeout:600000,args:['--no-sandbox']});
const p=await b.newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));
p.on('console',m=>/error|warn/.test(m.type())&&errs.push(m.type()+':'+m.text()));
await p.evaluateOnNewDocument(rd('vc.js'));await p.evaluateOnNewDocument(rd('p.js'));
await p.setViewport(vp=='p'?{width:390,height:844,isMobile:true,hasTouch:true}:{width:1280,height:720});
await p.goto(`http://127.0.0.1:${port}/boardxl.html${env=='1'?'?env=new':''}`,{waitUntil:'networkidle0'});
const w=s=>p.waitForFunction(s,{timeout:90000,polling:100});
await w('window.BOARD_XL_READY===true&&SwoobahXLPlay.__artReady().all===true');
if(env=='1')await w('__envReady()');if(port!=5496)await w('window.SwoobahXLSfx&&SwoobahXLSfx.poll');
await p.evaluate(INSTALL);await p.evaluate(()=>{if(window.SwoobahXLSfx)__wrapSfx();__bot.mode='x';__bon=1});
for(let i=0;i<30;i++)await p.evaluate(()=>__st());
await p.evaluate(s=>__seed(s),+seed);await p.click('#go');await z(40);
const K=k=>()=>p.keyboard.press(k),C=s=>()=>p.click(s),A={up:C('#bet-up'),down:C('#bet-down'),play:C('#go'),sfx:C('#sfxbtn')};
A.space=K('Space');A.arrow=K('ArrowLeft');A.d=K('d');A.n=K('n');A.help=()=>p.evaluate(()=>helpbtn.click());
const rows=[];let f0=-1,info=null;
for(let i=0;i<4000;i++){const r=await p.evaluate(()=>__st());
if(f0<0&&r.st){f0=i;info=await p.evaluate(()=>{const h=SwoobahXLPlay.__play().hunter;return{fake:h.__sealedFake,sc:h.script,dot:h.dot,ap:h.approachMs}});
if(act=='scan')break}
if(f0>=0){delete r.sm;rows.push(r);if(i-f0==8&&A[act])r.act=await A[act]().then(()=>'ok',e=>String(e).slice(0,90));
if(i-f0>=150)break}}
const o={port,env,seed,act,f0,info,errs,rows,pl:await p.evaluate(()=>__pl),end:await p.evaluate(()=>SwoobahXLPlay.roundState().phase.kind)};
fs.writeFileSync(new URL('../data-b/'+tag+'.json',U),JSON.stringify(o));
console.log(tag,seed,act,'f0',f0,JSON.stringify(info),'rows',rows.length,'errs',errs.length);await b.close();

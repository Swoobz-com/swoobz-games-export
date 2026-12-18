import { createRequire } from 'node:module';
const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
import { mkdtemp, rm, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const ROOT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno';
const OUT=ROOT+'/concept/s9-art-target/_work/r2/M_';
const profile = await mkdtemp(join(tmpdir(), 'keno-s9cap-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox','--allow-file-access-from-files'] });
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try {
  const p = await browser.newPage(); await p.setViewport({width:1920,height:1080,deviceScaleFactor:1});
  await p.goto(pathToFileURL(ROOT+'/preview-s8/keno-s8-motions.html').href, {waitUntil:'load'}); await sleep(2000);
  await p.evaluate(()=>{ const b=document.querySelector('.bar'); const r=b.getBoundingClientRect();
    const st=document.createElement('style'); st.textContent='.top,.bar,#caption,#status{opacity:0 !important;pointer-events:none}'; document.head.appendChild(st);
    b.style.transform='translateY('+(925-r.top)+'px)'; __s8.measure(); __s8.setScale(1.15); });
  await sleep(1500);
  for (const n of [3,13,18,22,27,31,36]) { await p.evaluate((n)=>__s8.pick(n,0), n); await sleep(250); }
  await sleep(2500);
  p.evaluate(()=>S8draw.run({draw:[22,2,7,11,16,20,25,30,34,39]}));
  for (let i=0;i<40;i++){ await sleep(500); const st=await p.evaluate(()=>S8draw.state()); if (i>6 && st==='ARMED') break; }
  await sleep(2500);
  await p.evaluate(()=>{ window.requestAnimationFrame=()=>0; document.getAnimations().forEach(a=>a.pause()); });
  await sleep(300);
  await p.screenshot({path: OUT+'full.png'});
  const rects = await p.evaluate(()=>{ const R=e=>{ if(!e) return null; const r=e.getBoundingClientRect(); return [r.x,r.y,r.width,r.height]; }; const o={};
    for(let n=1;n<=40;n++){ const c=S8.cells[n]; o[n]={raft:R(c.querySelector('.fill.raft')), hull:R(c.querySelector('.fill.hull')), rig:R(c.querySelector('.fill.rig')), lid:R(c.querySelector('.chB .strip-box.lid')), picked:S8.isPicked(c)}; } return o; });
  await writeFile(OUT+'rects.json', JSON.stringify(rects,null,1));
  const only = async (name, sel, extra='') => {
    await p.evaluate((sel,extra)=>{ const o=document.getElementById('only'); if(o) o.remove(); const st=document.createElement('style'); st.id='only';
      st.textContent='html,body{background:transparent !important} body *{visibility:hidden !important} .ground{display:none !important} '+sel+'{visibility:visible !important} '+extra; document.head.appendChild(st); }, sel, extra);
    await sleep(150); await p.screenshot({path: OUT+name+'.png', omitBackground:true});
  };
  await only('rafts', '.can.rafts, .can.rafts *');
  await only('rfoam', '.can.rfoamc, .can.rfoamc *');
  await only('boats', '.can.bB, .can.bB *');
  await only('bwater', '.can.bA, .can.bA *, .can.bF, .can.bF *');
  await only('chest', '.can.chB, .can.chB *');
  await only('chwater', '.can.chA, .can.chA *, .can.chF, .can.chF *');
  await only('rings', '.ring');
  await only('nums', '.can.nums, .can.nums *, .badge, .badge *');
  await only('backdrop', 'body > *:not(main):not(header):not(footer), body > *:not(main):not(header):not(footer) *');
  await p.evaluate(()=>{ const o=document.getElementById('only'); if(o) o.remove(); const st=document.createElement('style'); st.textContent='.stage{visibility:hidden !important}'; document.head.appendChild(st); });
  await sleep(150); await p.screenshot({path: OUT+'noboard.png'});
  const cells = await p.evaluate(()=>{ const o={}; for(let n=1;n<=40;n++){const r=S8.cells[n].getBoundingClientRect(); o[n]=[r.x,r.y,r.width,r.height, S8.cells[n].dataset.raft];} return o;});
  await writeFile(OUT+'cells.json', JSON.stringify(cells));
} finally { await browser.close(); await rm(profile,{recursive:true,force:true}); }

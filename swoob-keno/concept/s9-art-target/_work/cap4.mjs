import { createRequire } from 'node:module';
const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
import { mkdtemp, rm, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const ROOT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno';
const OUT=ROOT+'/concept/s9-art-target/_work/';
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
  p.evaluate(()=>S8draw.run({draw:[22]}));
  await sleep(6000);
  await p.evaluate(()=>{ window.requestAnimationFrame=()=>0; document.getAnimations().forEach(a=>a.pause()); });
  await sleep(300);
  await p.screenshot({path: OUT+'f_full.png'});
  const s2 = await p.evaluate(()=>{ const st=document.createElement('style'); st.id='nonum'; st.textContent='.can.nums,.badge{visibility:hidden !important}'; document.head.appendChild(st); return 1;});
  await sleep(200); await p.screenshot({path: OUT+'f_nonum.png'});
  await p.evaluate(()=>{ document.getElementById('nonum').remove(); const st=document.createElement('style'); st.textContent='html,body{background:transparent !important} body *{visibility:hidden !important} .can.nums,.can.nums *,.badge,.badge *{visibility:visible !important} .ground{display:none !important}'; document.head.appendChild(st); });
  await sleep(200); await p.screenshot({path: OUT+'f_nums_alpha.png', omitBackground:true});
  const info = await p.evaluate(()=>{ const o={}; o.nums=[...document.querySelectorAll('.can.nums')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}).slice(0,3); o.nNums=document.querySelectorAll('.can.nums').length; o.badges=[...document.querySelectorAll('.badge')].map(e=>{const r=e.getBoundingClientRect(); return [e.textContent, Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)];}).filter(b=>b[3]>0); return o; });
  console.log(JSON.stringify(info));
  const cells = await p.evaluate(()=>{ const o={}; for(let n=1;n<=40;n++){const r=S8.cells[n].getBoundingClientRect(); o[n]=[r.x,r.y,r.width,r.height, S8.cells[n].dataset.raft];} return o;});
  await writeFile(OUT+'cells.json', JSON.stringify(cells));
} finally { await browser.close(); await rm(profile,{recursive:true,force:true}); }

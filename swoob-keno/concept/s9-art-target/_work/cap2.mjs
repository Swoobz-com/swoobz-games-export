import { createRequire } from 'node:module';
const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
import { mkdtemp, rm, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const ROOT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno';
const OUT=ROOT+'/concept/s9-art-target/_work/';
const BAR_TOP = Number(process.argv[2]||930);
const profile = await mkdtemp(join(tmpdir(), 'keno-s9cap-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox','--allow-file-access-from-files'] });
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try {
  const p = await browser.newPage(); await p.setViewport({width:1920,height:1080,deviceScaleFactor:1});
  const pe=[]; p.on('pageerror',e=>pe.push(String(e)));
  await p.goto(pathToFileURL(ROOT+'/preview-s8/keno-s8-motions.html').href, {waitUntil:'load'}); await sleep(2000);
  await p.evaluate((barTop)=>{
    const b=document.querySelector('.bar'); const r=b.getBoundingClientRect();
    const st=document.createElement('style'); st.textContent='.top,.bar,#caption,#status{opacity:0 !important;pointer-events:none}';
    document.head.appendChild(st);
    b.style.transform='translateY('+(barTop-r.top)+'px)';
    __s8.measure(); __s8.setScale(1.15);
  }, BAR_TOP);
  await sleep(1500);
  for (const [n,d] of [[3,0],[13,0],[18,0],[22,0],[27,0],[31,0],[36,0]]) { await p.evaluate((n)=>__s8.pick(n,0), n); await sleep(250); }
  await sleep(2500);
  await p.screenshot({path: OUT+'prev_picks.png'});
  const t0=Date.now();
  p.evaluate(()=>S8draw.run({draw:[22]}));
  for (const ms of [2500,3500,4500,6000]) { await sleep(ms-(Date.now()-t0)); await p.screenshot({path: OUT+`prev_hit_${ms}.png`}); }
  // record raft/cell rects for later numeral placement
  const rects = await p.evaluate(()=>{ const o={}; for(let n=1;n<=40;n++){ const c=S8.cells[n]; const r=c.getBoundingClientRect(); const num=c.querySelector('[class*=num]'); const nr=num?num.getBoundingClientRect():null; o[n]={cell:[r.x,r.y,r.width,r.height], num: nr?[nr.x,nr.y,nr.width,nr.height]:null, cls:c.className}; } return o; });
  await writeFile(OUT+'rects.json', JSON.stringify(rects,null,1));
  console.log('errs',pe,'fit',JSON.stringify(await p.evaluate(()=>__s8.fit())), 'held', await p.evaluate(()=>S8draw.held()), await p.evaluate(()=>S8draw.state()));
} finally { await browser.close(); await rm(profile,{recursive:true,force:true}); }

// Inspect the DOM at MY TURN: find the real tile elements (by cursor:pointer / click handlers / label text).
import puppeteer from 'puppeteer-core';
const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL='http://localhost:8304';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:CHROME,headless:'new',
  userDataDir:'C:\\Users\\Erstr\\AppData\\Local\\Temp\\claude-jesse-prof-'+Date.now(),
  args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const page=await b.newPage();
await page.setViewport({width:1180,height:780,deviceScaleFactor:1.5});
const txt=async(s)=>page.evaluate((x)=>{const e=document.querySelector(x);return e?(e.innerText||'').trim():'<<absent>>';},s);
await page.goto(URL,{waitUntil:'load'}); await sleep(2600);
await (await page.$('#entry-start')).click(); await sleep(900);
await page.evaluate(()=>{const s=document.querySelector('#intro-skip');if(s)s.click();}); await sleep(900);
await (await page.$('#btn-action')).click();
for(let i=0;i<40;i++){ await sleep(600); const a=await txt('#btn-action'); if(/glow|tap/i.test(a)) break; }
console.log('action:', await txt('#btn-action'));
// dump the board region: everything with a click cursor OR data-* OR that sits in the tile row (y 480-600)
const dump=await page.evaluate(()=>{
  const out=[];
  const walk=(el,depth)=>{
    if(depth>14) return;
    const cs=getComputedStyle(el); const r=el.getBoundingClientRect();
    const clickable = cs.cursor==='pointer' || el.onclick || el.hasAttribute('data-idx')||el.hasAttribute('data-tile')||el.getAttribute('role')==='button' || el.tabIndex>=0;
    const inRow = r.y>440 && r.y<620 && r.width>40 && r.width<260 && r.height>40;
    if((clickable||inRow) && r.width>0 && r.height>0){
      out.push({tag:el.tagName,cls:(el.className||'').toString().slice(0,50),role:el.getAttribute('role')||'',ti:el.tabIndex,cursor:cs.cursor,data:[...el.attributes].filter(a=>a.name.startsWith('data-')).map(a=>a.name+'='+a.value).join(','),t:(el.innerText||'').replace(/\n/g,' ').trim().slice(0,22),cx:Math.round(r.x+r.width/2),cy:Math.round(r.y+r.height/2)});
    }
    for(const c of el.children) walk(c,depth+1);
  };
  walk(document.body,0);
  // dedupe-ish, cap
  return out.slice(0,60);
});
console.log('=== board/clickable nodes ===');
for(const d of dump) console.log(`${d.tag}.${d.cls} role=${d.role} ti=${d.ti} cur=${d.cursor} ${d.data} t="${d.t}" @${d.cx},${d.cy}`);
await b.close();
console.log('DONEINSPECT');

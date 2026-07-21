import puppeteer from 'puppeteer-core';
const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT='frames-jesse2'; let n=220;
const browser=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage();
await page.setViewport({width:1280,height:840,deviceScaleFactor:1.5});
const errs=[]; page.on('pageerror',e=>errs.push('PAGEERR '+e.message)); page.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text());});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await new Promise(r=>setTimeout(r,800)); await page.keyboard.press('Escape'); await new Promise(r=>setTimeout(r,400));
const modalState=()=>page.evaluate(()=>{const e=document.getElementById('fair-modal');const cs=e?getComputedStyle(e):null;return {hidden:e?e.hidden:'noel',display:cs?cs.display:'',cls:e?e.className:'',opacity:cs?cs.opacity:''};});
async function realClick(sel){const h=await page.$(sel);const b=h&&await h.boundingBox();if(b){await page.mouse.click(b.x+b.width/2,b.y+b.height/2);return b;}return null;}
// Start a run so there is a seed + banner path available
await realClick('#btn-action'); await new Promise(r=>setTimeout(r,1000));
console.log('rail (i) real mouse click:');
const rb=await realClick('#rail-fair-info'); await new Promise(r=>setTimeout(r,400));
console.log('  rect',JSON.stringify(rb),'-> modal',JSON.stringify(await modalState()));
// also try clicking its parent label span
await page.evaluate(()=>{const b=document.getElementById('rail-fair-info'); b&&b.dispatchEvent(new MouseEvent('click',{bubbles:true}));}); await new Promise(r=>setTimeout(r,300));
console.log('  after dispatch bubbling click -> modal',JSON.stringify(await modalState()));
// Is there a click listener? check onclick + try seed-hash row click
const wiring=await page.evaluate(()=>{
  const b=document.getElementById('rail-fair-info');
  return { hasOnclick: !!(b&&b.onclick), tag:b&&b.tagName, html: b?b.outerHTML.slice(0,120):'', parentHTML: b&&b.parentElement?b.parentElement.outerHTML.slice(0,200):'' };
});
console.log('  wiring',JSON.stringify(wiring));
// Now force a bust to reach the banner + its verify link
for(let i=0;i<60;i++){ await new Promise(r=>setTimeout(r,150)); const t=await page.evaluate(()=>document.getElementById('btn-action')?.textContent||''); if(/TAP A GLOWING|PIONEER|PICK/i.test(t)){const b=await(await page.$('#maze')).boundingBox(); await page.mouse.click(b.x+b.width*0.5,b.y+b.height*0.42);} const bv=await page.evaluate(()=>{const e=document.getElementById('banner');return e&&!e.hidden;}); if(bv)break; }
await new Promise(r=>setTimeout(r,500));
const bannerFairVisible=await page.evaluate(()=>{const e=document.getElementById('btn-fair');return e&&getComputedStyle(e).display!=='none'&&!!e.offsetParent;});
console.log('banner verify link present:',bannerFairVisible);
if(bannerFairVisible){ await realClick('#btn-fair'); await new Promise(r=>setTimeout(r,500));
  const st=await modalState(); console.log('  after banner verify click -> modal',JSON.stringify(st));
  if(!st.hidden && st.display!=='none'){ const b=await (await page.$('#fair-modal .modal')).boundingBox(); await page.screenshot({path:`${OUT}/${n++}-cp-fair-viabanner.png`,clip:{x:b.x-6,y:b.y-6,width:b.width+12,height:b.height+12}});
    const body=await page.evaluate(()=>(document.querySelector('#fair-modal .modal')?.innerText||'').trim()); console.log('--- FAIR BODY (via banner) ---\n'+body); } }
console.log('ERRORS:', errs.length?JSON.stringify(errs.slice(0,6)):'none');
await browser.close();

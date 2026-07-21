import puppeteer from 'puppeteer-core';
const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT='frames-jesse2'; let n=230;
const browser=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage();
await page.setViewport({width:1280,height:840,deviceScaleFactor:1.5});
const notFound=[]; page.on('response',r=>{if(r.status()===404)notFound.push(r.url());});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await new Promise(r=>setTimeout(r,1000)); await page.keyboard.press('Escape'); await new Promise(r=>setTimeout(r,400));
async function realClick(sel){const h=await page.$(sel);const b=h&&await h.boundingBox();if(b){await page.mouse.click(b.x+b.width/2,b.y+b.height/2);return b;}return null;}
const modalState=()=>page.evaluate(()=>{const e=document.getElementById('fair-modal');const cs=e?getComputedStyle(e):null;return {hidden:e?e.hidden:'noel',display:cs?cs.display:''};});
// force a bust: keep pioneering the same edge tile until banner
await realClick('#btn-action'); await new Promise(r=>setTimeout(r,600));
let bannered=false;
for(let i=0;i<300 && !bannered;i++){
  await new Promise(r=>setTimeout(r,120));
  const t=await page.evaluate(()=>document.getElementById('btn-action')?.textContent||'');
  if(/TAP A GLOWING|PIONEER|PICK/i.test(t)){ const b=await(await page.$('#maze')).boundingBox(); await page.mouse.click(b.x+b.width*0.14,b.y+b.height*0.42); await new Promise(r=>setTimeout(r,350)); }
  else if(/CASH OUT/i.test(t)){ const b=await(await page.$('#maze')).boundingBox(); await page.mouse.click(b.x+b.width*0.14,b.y+b.height*0.42); await new Promise(r=>setTimeout(r,350)); } // keep pushing, never cash -> eventually bust
  bannered=await page.evaluate(()=>{const e=document.getElementById('banner');return e&&!e.hidden;});
}
console.log('reached banner:',bannered);
if(bannered){
  const info=await page.evaluate(()=>({kicker:document.getElementById('banner-kicker')?.textContent,amt:document.getElementById('banner-amt')?.textContent,
    fairLinkVisible: !!document.getElementById('btn-fair')?.offsetParent, fairLinkText: document.getElementById('btn-fair')?.textContent}));
  console.log('banner:',JSON.stringify(info));
  if(info.fairLinkVisible){ await realClick('#btn-fair'); await new Promise(r=>setTimeout(r,500));
    const st=await modalState(); console.log('after banner verify click -> modal',JSON.stringify(st));
    if(st.display!=='none'){ const b=await (await page.$('#fair-modal .modal')).boundingBox(); await page.screenshot({path:`${OUT}/${n++}-cp-fair-viabanner.png`,clip:{x:b.x-6,y:b.y-6,width:b.width+12,height:b.height+12}});
      const body=await page.evaluate(()=>(document.querySelector('#fair-modal .modal')?.innerText||'').trim()); console.log('--- FAIR BODY ---\n'+body); } }
}
console.log('404s:',JSON.stringify([...new Set(notFound)]));
await browser.close();

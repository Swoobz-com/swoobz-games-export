import puppeteer from 'puppeteer-core';
const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT='frames-jesse2';
const browser=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage();
await page.setViewport({width:1280,height:840,deviceScaleFactor:2});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await new Promise(r=>setTimeout(r,700)); await page.keyboard.press('Escape'); await new Promise(r=>setTimeout(r,300));
const btn=async()=>(await page.evaluate(()=>(document.getElementById('btn-action')?.textContent||'').trim()));
async function click(sel){const h=await page.$(sel);const b=h&&await h.boundingBox();if(b)await page.mouse.click(b.x+b.width/2,b.y+b.height/2);}
// detect red-bomb pixels in the active tile band
const redScan=()=>page.evaluate(()=>{
  const cv=document.getElementById('maze'),ctx=cv.getContext('2d');const W=cv.width,H=cv.height;
  const y0=(H*0.28)|0,bh=(H*0.30)|0;const d=ctx.getImageData(0,y0,W,bh).data;let red=0;
  for(let k=0;k<d.length;k+=4){const r=d[k],g=d[k+1],b=d[k+2];if(r>150&&r>g+60&&r>b+50)red++;}
  return red;
});
await click('#btn-action');
let cap=0, first=true;
for(let i=0;i<400 && cap<3;i++){
  await new Promise(r=>setTimeout(r,110));
  const t=await btn();
  if(/TAP A GLOWING|PIONEER|PICK/i.test(t)){
    // wait a beat for tiles to settle, then check for red
    await new Promise(r=>setTimeout(r,250));
    const red=await redScan();
    const st=await (await page.$('#stage')).boundingBox();
    if(red>1500){ // meaningful red content
      await page.screenshot({path:OUT+`/zoom-redtiles-${cap}.png`,clip:{x:st.x,y:st.y+(st.height*0.34),width:st.width,height:st.height*0.32}});
      const info=await page.evaluate(()=>({multNext:document.getElementById('mult-next')?.textContent||'',turn:document.getElementById('turn-status')?.textContent||'',runners:[...document.querySelectorAll('#rail-list li')].map(li=>li.textContent.replace(/\s+/g,' ').trim())}));
      console.log('RED FRAME',cap,'redpx',red,JSON.stringify(info));
      cap++;
    }
    // act: pioneer center-ish to advance and reach later sections; but if first, follow to survive
    const b=await (await page.$('#maze')).boundingBox();
    await page.mouse.click(b.x+b.width*(0.35+0.12*(i%4)), b.y+b.height*0.42);
    await new Promise(r=>setTimeout(r,400));
  } else if(/CASH OUT/i.test(t)){
    // push deeper by picking again
    const b=await (await page.$('#maze')).boundingBox();
    await page.mouse.click(b.x+b.width*(0.4+0.1*(i%3)), b.y+b.height*0.42);
    await new Promise(r=>setTimeout(r,400));
  } else if(/START RUN|PLAY AGAIN/i.test(t)){ await click('#btn-action'); await new Promise(r=>setTimeout(r,250)); }
}
console.log('captured',cap,'red frames');
await browser.close();

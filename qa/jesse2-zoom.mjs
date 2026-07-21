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
await click('#btn-action');
// wait for MY TURN pick
let atTurn=false, rail=null;
for(let i=0;i<200 && !atTurn;i++){
  await new Promise(r=>setTimeout(r,120));
  const t=await btn();
  if(/TAP A GLOWING|PIONEER|PICK/i.test(t)){
    atTurn=true;
    rail=await page.evaluate(()=>({
      runners:[...document.querySelectorAll('#rail-list li')].map(li=>li.textContent.replace(/\s+/g,' ').trim()),
      multNext:document.getElementById('mult-next')?.textContent||'',
      turnStatus:document.getElementById('turn-status')?.textContent||'',
    }));
    // clip the stage (canvas) top area = tile rows
    const st=await (await page.$('#stage')).boundingBox();
    await page.screenshot({path:OUT+'/zoom-tilerow.png',clip:{x:st.x,y:st.y+ (st.height*0.35),width:st.width,height:st.height*0.30}});
    const railBox=await (await page.$('#rail')).boundingBox();
    await page.screenshot({path:OUT+'/zoom-rail-myturn.png',clip:{x:railBox.x-4,y:railBox.y-4,width:railBox.width+8,height:railBox.height*0.55}});
  } else if(/START RUN|PLAY AGAIN/i.test(t)){ await click('#btn-action'); }
}
console.log(JSON.stringify(rail,null,1));
await browser.close();

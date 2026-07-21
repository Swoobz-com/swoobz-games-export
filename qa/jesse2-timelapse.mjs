import puppeteer from 'puppeteer-core';
const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT='frames-jesse2';
const browser=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage();
await page.setViewport({width:1280,height:840,deviceScaleFactor:1.5});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await page.evaluate(()=>{try{localStorage.clear()}catch(e){}});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await new Promise(r=>setTimeout(r,700)); await page.keyboard.press('Escape'); await new Promise(r=>setTimeout(r,300));
async function click(sel){const h=await page.$(sel);const b=h&&await h.boundingBox();if(b)await page.mouse.click(b.x+b.width/2,b.y+b.height/2);}
await click('#btn-action'); // START
const st=await (await page.$('#stage')).boundingBox();
const clip={x:st.x,y:st.y+(st.height*0.30),width:st.width,height:st.height*0.36};
let prevTurn='';
for(let f=0; f<45; f++){
  await new Promise(r=>setTimeout(r,220));
  const R=await page.evaluate(()=>({turn:(document.getElementById('turn-status')?.hidden?'':document.getElementById('turn-status')?.textContent||'').trim(),btn:(document.getElementById('btn-action')?.textContent||'').trim(),mult:document.getElementById('mult-val')?.textContent||''}));
  await page.screenshot({path:OUT+`/tl-${String(f).padStart(2,'0')}.png`,clip});
  if(R.turn!==prevTurn){ console.log('f'+f, 'TURN:', JSON.stringify(R.turn), '| btn:', R.btn, '| mult', R.mult); prevTurn=R.turn; }
  // if it becomes MY turn, don't act yet for the first turn (let me observe), but after f>20 pick to keep it moving
  if(/TAP A GLOWING|PIONEER|PICK/i.test(R.btn) && f>18){ const b=await(await page.$('#maze')).boundingBox(); await page.mouse.click(b.x+b.width*0.45,b.y+b.height*0.40); }
}
console.log('done');
await browser.close();

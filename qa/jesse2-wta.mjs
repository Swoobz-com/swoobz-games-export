// jesse2 WTA driver — fresh first-timer opens Winner Takes All, reads the OP coachmark,
// joins a lobby, watches the spin + crossings + eliminations, and captures win/eliminated end states.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const CHROME='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT='frames-jesse2';
const log=[]; let n=100;
const shot=async(tag,clip)=>{const name=`${OUT}/${n++}-wta-${tag}.png`;await page.screenshot({path:name,...(clip?{clip}:{})});return name;};
const browser=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage();
await page.setViewport({width:1280,height:860,deviceScaleFactor:1.5});
page.on('pageerror',e=>log.push({pageerror:e.message}));
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await page.evaluate(()=>{try{localStorage.clear();sessionStorage.clear()}catch(e){}});
await page.goto('http://127.0.0.1:8178',{waitUntil:'load'});
await new Promise(r=>setTimeout(r,800)); await page.keyboard.press('Escape'); await new Promise(r=>setTimeout(r,400));
async function click(sel){const h=await page.$(sel);const b=h&&await h.boundingBox();if(b){await page.mouse.click(b.x+b.width/2,b.y+b.height/2);return true;}return false;}
const readWTA=()=>page.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').replace(/\s+/g,' ').trim():null;};
  const vis=id=>{const e=document.getElementById(id);return e?!e.hidden&&getComputedStyle(e).display!=='none':false;};
  return {
    coachmarkVisible:vis('lobby-coachmark'), coachmarkText:t('lobby-coachmark'),
    lobbyVisible:vis('lobby'), lobbyTitle:t('lobby-title'), lobbySub:t('lobby-sub'),
    pot:t('lobby-pot'), seats:t('lobby-seats'), countNote:t('lobby-count-note'), countdown:t('lobby-countdown'),
    joinBtn:t('lobby-join'), createBtn:t('lobby-create'),
    activeStake:(document.querySelector('.stake-chip.is-active')?.textContent||'').trim(),
    btn:t('btn-action'), turnStatus:vis('turn-status')?t('turn-status'):null,
    balance:t('balance'), depthLog:t('depth-log'),
    runners:[...document.querySelectorAll('#rail-list li')].map(li=>li.textContent.replace(/\s+/g,' ').trim()),
    banner:vis('banner')?{kicker:t('banner-kicker'),amt:t('banner-amt'),sub:t('banner-sub')}:null,
  };
});
// --- open WTA ---
await click('#mode-wta'); await new Promise(r=>setTimeout(r,600));
let R=await readWTA(); log.push({step:'opened-wta',R}); await shot('lobby-open');
// zoom the lobby card
{ const lc=await page.$('.lobby-card'); if(lc){const b=await lc.boundingBox(); await shot('lobby-card',{x:b.x-6,y:b.y-6,width:b.width+12,height:b.height+12});} }
// pick a stake to see the pot update
await click('.stake-chip'); await new Promise(r=>setTimeout(r,400));
R=await readWTA(); log.push({step:'stake-picked',R}); await shot('lobby-staked');
// JOIN
await click('#lobby-join'); await new Promise(r=>setTimeout(r,500));
R=await readWTA(); log.push({step:'joined',R}); await shot('lobby-joined');
{ const lc=await page.$('.lobby-card'); if(lc){const b=await lc.boundingBox(); await shot('lobby-joined-card',{x:b.x-6,y:b.y-6,width:b.width+12,height:b.height+12});} }
// START (join button becomes start once joined) — click again
await click('#lobby-join'); await new Promise(r=>setTimeout(r,400));
// --- watch the round: spin -> crossings -> eliminations -> end ---
let lastTurn='', lastBtn='', spinShot=false, elimShot=false, ended=false, myElim=false;
for(let i=0;i<600 && !ended;i++){
  await new Promise(r=>setTimeout(r,140));
  R=await readWTA();
  if(R.turnStatus && R.turnStatus!==lastTurn){
    log.push({i,turn:R.turnStatus,runners:R.runners,btn:R.btn});
    if(/spin|picks|goes first|first to cross|who/i.test(R.turnStatus) && !spinShot){ await shot('spin'); spinShot=true; }
    if(/out|elimin|down|bomb|caught|gone/i.test(R.turnStatus) && !elimShot){ await shot('elimination'); elimShot=true; }
    lastTurn=R.turnStatus;
  }
  if(R.btn!==lastBtn){ log.push({i,btn:R.btn,turn:R.turnStatus}); lastBtn=R.btn; }
  // if it's my turn to pick, pick center to keep going
  if(/TAP A GLOWING|PIONEER|PICK/i.test(R.btn||'')){ const b=await(await page.$('#maze')).boundingBox(); await page.mouse.click(b.x+b.width*0.5,b.y+b.height*0.42); await new Promise(r=>setTimeout(r,300)); }
  // end states
  if(R.banner){ log.push({i,BANNER:R.banner,balance:R.balance}); await shot('end-banner'); ended=true; }
  if(/PLAY AGAIN|BACK TO LOBBY|NEW ROUND/i.test(R.btn||'')){ log.push({i,endBtn:R.btn,balance:R.balance}); if(!ended){await shot('end-state');} ended=true; }
}
// capture the rail during the round (elimination states) even if we missed it
await shot('final');
{ const railBox=await (await page.$('#rail')).boundingBox(); await shot('rail-final',{x:railBox.x-4,y:railBox.y-4,width:railBox.width+8,height:railBox.height}); }
fs.writeFileSync(`${OUT}/log-wta.json`,JSON.stringify(log,null,2));
console.log('WTA done; steps logged', log.length, 'spinShot',spinShot,'elimShot',elimShot,'ended',ended);
const pe=log.filter(x=>x.pageerror); if(pe.length)console.log('PAGEERRORS',JSON.stringify(pe));
await browser.close();

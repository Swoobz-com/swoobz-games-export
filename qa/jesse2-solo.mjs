// jesse2 SOLO driver — fresh first-timer plays Maze Runner Solo Climb.
// Clears storage (true first load -> help auto-opens), reads the help modal, then plays real rounds:
// pioneers, follows, cashes a win, follows+early-cashes for a NEGATIVE banner, and busts.
// Captures dense frames + a full readout log so multiplier consistency (top-left / button / ladder)
// and every banner can be reasoned from what the screen actually shows.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames-jesse2';
const MODE = process.argv[2] || 'pioneer';   // pioneer | followneg | bust
const shots = [];
const log = [];
let n = 0;
const shot = async (page, tag, clip) => { const name = `${OUT}/${String(n++).padStart(2,'0')}-${MODE}-${tag}.png`; await page.screenshot({ path: name, ...(clip?{clip}:{}) }); shots.push(name); return name; };

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 840, deviceScaleFactor: 1.5 });
page.on('pageerror', e => log.push({ pageerror: e.message }));
await page.goto('http://127.0.0.1:8178', { waitUntil: 'load' });
// TRUE first-timer: wipe storage then reload so the auto-help really fires
await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch(e){} });
await page.goto('http://127.0.0.1:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));

const readAll = () => page.evaluate(() => {
  const t = id => { const e = document.getElementById(id); return e ? (e.textContent||'').trim() : null; };
  const vis = id => { const e = document.getElementById(id); return e ? !e.hidden && getComputedStyle(e).display!=='none' : false; };
  const ladder = [...document.querySelectorAll('#depth-gauge li')].map(li => (li.textContent||'').trim());
  const runners = [...document.querySelectorAll('#rail-list li')].map(li => (li.textContent||'').replace(/\s+/g,' ').trim());
  const chat = [...document.querySelectorAll('#chat-list li')].map(li => (li.textContent||'').replace(/\s+/g,' ').trim());
  return {
    btn: t('btn-action'),
    multVal: t('mult-val'), multLabel: t('hud-mult-label'), multNext: t('mult-next'),
    timerLabel: t('timer-label'), timerVal: t('timer-val'),
    turnStatus: vis('turn-status') ? t('turn-status') : null,
    balance: t('balance'), betVal: t('bet-val'),
    bannerVis: vis('banner'), bannerKicker: t('banner-kicker'), bannerAmt: t('banner-amt'),
    bannerSub: t('banner-sub'), bannerRecord: (document.getElementById('banner-record') && !document.getElementById('banner-record').hidden) ? t('banner-record') : null,
    depthLog: t('depth-log'), roundCount: t('round-count'), seedHash: t('seed-hash'),
    ladder, runners, chat,
  };
});
const btnText = async () => (await page.evaluate(() => (document.getElementById('btn-action')?.textContent||'').trim()));
async function clickSel(sel){ const h=await page.$(sel); const b=h&&await h.boundingBox(); if(b){ await page.mouse.click(b.x+b.width/2,b.y+b.height/2); return true;} return false; }

// scan whole canvas for strongest CYAN (pickable/pioneer) and strongest GREEN (proven/follow) clusters
const scanTiles = () => page.evaluate(() => {
  const cv = document.getElementById('maze'); const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height; const d = ctx.getImageData(0,0,W,H).data;
  const GX = 5, GY = 8;                         // coarse grid
  const cyan = {}, green = {};
  for (let y=0;y<H;y++) for (let x=0;x<W;x++){
    const i=(y*W+x)*4, r=d[i], g=d[i+1], b=d[i+2];
    const gx=Math.min(GX-1,(x/W*GX)|0), gy=Math.min(GY-1,(y/H*GY)|0), key=gx+','+gy;
    // cyan ring: high blue+green, low red
    if (b>150 && g>130 && b>r+40 && g>r+25){ cyan[key]=(cyan[key]||0)+1; }
    // emerald proven: green dominant
    if (g>120 && g>r+45 && g>b+30){ green[key]=(green[key]||0)+1; }
  }
  const best = obj => { let bk=null,bv=0,total=0; for(const k in obj){ total+=obj[k]; if(obj[k]>bv){bv=obj[k];bk=k;} } if(!bk) return null;
    const [gx,gy]=bk.split(',').map(Number); return { xFrac:(gx+0.5)/GX, yFrac:(gy+0.5)/GY, count:bv, total }; };
  return { cyan: best(cyan), green: best(green), canvasW:W, canvasH:H };
});
async function tapFrac(xf,yf){ const b=await (await page.$('#maze')).boundingBox(); await page.mouse.click(b.x+b.width*xf, b.y+b.height*yf); }
function multFromBtn(t){ const m=(t||'').match(/([0-9]+\.[0-9]+)x/); return m?parseFloat(m[1]):null; }

// ---- capture the auto-opened help modal (true first load) ----
const helpVisible = await page.evaluate(()=>{ const e=document.getElementById('help-modal'); return e && !e.hidden; });
log.push({ note:'help auto-open on first load', helpVisible });
if (helpVisible) {
  await shot(page,'help-modal-auto');
  const help = await page.evaluate(()=>({ title:document.getElementById('help-title')?.textContent||'',
    body:(document.querySelector('#help-modal .modal')?.innerText||'').replace(/\s+\n/g,'\n').trim() }));
  log.push({ helpModal: help });
}
await page.keyboard.press('Escape'); await new Promise(r=>setTimeout(r,400));

// ---- idle board ----
await shot(page,'idle-full');
{ const hud=await (await page.$('#hud-mult')).boundingBox(); await shot(page,'idle-multhud',{x:hud.x-4,y:hud.y-4,width:hud.width+8,height:hud.height+8}); }
log.push({ idle: await readAll() });

// ---- play rounds ----
const events = { pioneerSuspense:false, revealSafe:false, cashWin:false, followNeg:false, death:false, myturn:false };
let lastTurn = '', lastBtn = '', started=false, followedThisRound=false, pioneeredThisRound=false;
const want = MODE==='pioneer' ? 'cashWin' : MODE==='followneg' ? 'followNeg' : 'death';

for (let i=0; i<900; i++){
  await new Promise(r=>setTimeout(r,120));
  const R = await readAll();
  const t = R.btn||'';
  // log state transitions
  if (t!==lastBtn){ log.push({ i, btnChange:t, mult:R.multVal, multNext:R.multNext, timer:R.timerLabel+' '+R.timerVal }); lastBtn=t; }
  if (R.turnStatus && R.turnStatus!==lastTurn){
    log.push({ i, turnStatus:R.turnStatus, mult:R.multVal });
    // suspense beat: another runner steps onto a fresh tile
    if (/cross|steps|first|pioneer/i.test(R.turnStatus) && !events.pioneerSuspense){ await shot(page,'suspense-someone-crossing'); events.pioneerSuspense=true; }
    lastTurn=R.turnStatus;
  }

  // start the run
  if (!started && /START RUN|PLAY AGAIN/i.test(t)){ await clickSel('#btn-action'); started=true; await new Promise(r=>setTimeout(r,250));
    // capture the PEEK phase (bombs shown before shuffle) right after start
    await shot(page,'after-start-peek'); continue; }

  // my turn to PICK (nothing banked yet this leg)
  if (/TAP A GLOWING|PIONEER|PICK/i.test(t)){
    if (!events.myturn){ await shot(page,'my-turn-pick'); events.myturn=true; log.push({ i, MYTURN_readouts:R }); }
    const S = await scanTiles();
    log.push({ i, scan:{ cyan:S.cyan, green:S.green } });
    if (MODE==='followneg' && S.green && S.green.count>30){
      // FOLLOW a proven emerald tile -> rawMult stays 1.0
      await tapFrac(S.green.xFrac, S.green.yFrac); followedThisRound=true;
      log.push({ i, action:'FOLLOW proven', at:S.green });
      await new Promise(r=>setTimeout(r,500));
      await shot(page,'after-follow');
      continue;
    }
    // PIONEER an unproven cyan tile (or center fallback)
    if (S.cyan && S.cyan.count>20){ await tapFrac(S.cyan.xFrac, S.cyan.yFrac); log.push({ i, action:'PIONEER cyan', at:S.cyan }); }
    else { await tapFrac(0.5, 0.5); log.push({ i, action:'PIONEER center-fallback' }); }
    pioneeredThisRound=true;
    await new Promise(r=>setTimeout(r,500));
    if (!events.revealSafe){ await shot(page,'after-pioneer-reveal'); events.revealSafe=true; }
    continue;
  }

  // my turn and something is banked -> CASH OUT available
  if (/CASH OUT/i.test(t)){
    const mult = multFromBtn(t);
    log.push({ i, cashAvailable:t, multVal:R.multVal, mult, multNext:R.multNext, ladder:R.ladder, depthLog:R.depthLog });
    await shot(page,'cash-available');
    const doCashNow = (MODE==='followneg' && followedThisRound) ||
                      (MODE==='pioneer' && mult!=null && mult>=1.8) ||
                      (MODE==='pioneer' && pioneeredThisRound && mult!=null && mult>1.0 && i>60);
    if (doCashNow){
      await clickSel('#btn-action');   // CASH OUT
      for (let k=0;k<40;k++){ await new Promise(r=>setTimeout(r,120)); const b=await page.evaluate(()=>{const e=document.getElementById('banner');return e&&!e.hidden;}); if(b) break; }
      await new Promise(r=>setTimeout(r,300));
      const B = await readAll();
      await shot(page,'cashout-banner');
      log.push({ i, CASHOUT_banner:{ kicker:B.bannerKicker, amt:B.bannerAmt, sub:B.bannerSub, record:B.bannerRecord, balance:B.balance } });
      if (MODE==='followneg'){ events.followNeg=true; } else { events.cashWin=true; }
      break;
    } else {
      // keep pushing deeper: pioneer again
      const S = await scanTiles();
      if (S.cyan && S.cyan.count>20){ await tapFrac(S.cyan.xFrac, S.cyan.yFrac); } else { await tapFrac(0.5,0.5); }
      pioneeredThisRound=true;
      await new Promise(r=>setTimeout(r,500));
      continue;
    }
  }

  // died / round over
  if (R.bannerVis && /OUT|BUST|LOST|GONE|CAUGHT|DIED|ELIMIN/i.test((R.bannerKicker||'')+(R.bannerSub||''))){
    if (!events.death){ await shot(page,'death-banner'); events.death=true;
      log.push({ i, DEATH_banner:{ kicker:R.bannerKicker, amt:R.bannerAmt, sub:R.bannerSub, balance:R.balance } });
      if (MODE==='bust') break;
    }
  }

  // if a round ended and we still need our target, restart
  if (/PLAY AGAIN|START RUN|BACK TO LOBBY/i.test(t) && started){
    if (events[want]) break;
    followedThisRound=false; pioneeredThisRound=false; started=false; lastTurn='';
    await clickSel('#btn-action'); started=true; await new Promise(r=>setTimeout(r,300));
    continue;
  }
}

log.push({ events });
fs.writeFileSync(`${OUT}/log-${MODE}.json`, JSON.stringify(log,null,2));
console.log('MODE', MODE, 'events', JSON.stringify(events));
console.log('shots', shots.length);
await browser.close();

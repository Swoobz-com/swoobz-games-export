'use strict';
const path = require('path');
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:8311/';
const OUT = path.resolve(__dirname, 'frames');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: false,
    args: ['--no-sandbox','--disable-setuid-sandbox','--force-color-profile=srgb','--hide-scrollbars','--mute-audio','--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type()==='error') errors.push('[console.error] '+m.text()); });
  page.on('pageerror', (e) => errors.push('[pageerror] '+e.message));
  page.on('requestfailed', (r) => errors.push('[requestfailed] '+r.url()+' '+(r.failure()&&r.failure().errorText)));
  const click = (sel) => page.evaluate((s)=>{const el=document.querySelector(s); if(el) el.click(); return !!el;}, sel);
  const shot = (name, clip) => page.screenshot(clip ? {path:path.join(OUT,name), clip} : {path:path.join(OUT,name), fullPage:true});
  await page.evaluateOnNewDocument(()=>{ try{localStorage.clear();}catch(e){} });

  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
  await page.goto(BASE, { waitUntil:'load' });
  await wait(800);

  // full idle
  await shot('at-idle.png');

  // close-up of control column (right side). Find its bounding box.
  const box = await page.evaluate(()=>{ const e=document.querySelector('.control'); const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; });
  await shot('at-control-closeup.png', {x:Math.max(0,box.x-10), y:Math.max(0,box.y-6), width:box.w+24, height:box.h+14});

  // glass shelves closeup
  const gbox = await page.evaluate(()=>{ const e=document.querySelector('.glass'); const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; });
  await shot('at-glass-closeup.png', {x:Math.max(0,gbox.x), y:Math.max(0,gbox.y), width:gbox.w, height:gbox.h});

  // marquee burst: capture 8 frames ~120ms apart to inspect loop seam
  const mbox = await page.evaluate(()=>{ const e=document.querySelector('.marquee'); const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; });
  for (let i=0;i<10;i++){ await shot('at-marquee-'+i+'.png', {x:mbox.x,y:mbox.y,width:mbox.w,height:mbox.h}); await wait(140); }

  // focus-visible: tab to first key and screenshot control
  await page.keyboard.press('Tab'); // sound btn likely
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await shot('at-focus-1.png', {x:Math.max(0,box.x-10), y:Math.max(0,box.y-6), width:box.w+24, height:box.h+14});
  // focus a pack directly
  await page.evaluate(()=>{ const p=document.querySelector('.shelf--live .pack'); if(p) p.focus(); });
  await shot('at-focus-pack.png', {x:Math.max(0,gbox.x), y:Math.max(0,gbox.y), width:gbox.w, height:gbox.h});

  // select A3 via legend and show keypad lit state
  await click('.legend-row[data-index="2"]');
  await wait(300);
  await shot('at-selected-a3.png', {x:Math.max(0,box.x-10), y:Math.max(0,box.y-6), width:box.w+24, height:box.h+14});

  // ---- 3 full vends to drain energy ----
  async function fullVend(idx){
    await click('.legend-row[data-index="'+idx+'"]');
    await wait(200);
    await click('[data-key="OK"]');
    await wait(2200); // reach chute
    await click('#push-flap');
    await wait(2600); // reveal open
    await page.keyboard.press('Escape'); // claimAll
    await wait(500);
  }
  await fullVend(0);
  await fullVend(1);
  await fullVend(2);
  // now energy should be 0. Attempt a 4th vend.
  await click('.legend-row[data-index="0"]');
  await wait(200);
  await click('[data-key="OK"]');
  await wait(300);
  const drained = await page.evaluate(()=>{
    const mini=document.querySelector('#mini-text').textContent;
    const pips=[].map.call(document.querySelectorAll('.pip'),p=>p.classList.contains('is-full'));
    return {mini,pips};
  });
  await shot('at-energy-empty.png');
  const ubox = await page.evaluate(()=>{ const e=document.querySelector('.undertray'); const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; });
  await shot('at-energy-empty-tray.png', {x:ubox.x,y:ubox.y,width:ubox.w,height:ubox.h});

  // reveal closeup: do a fresh vend after clearing? energy is 0. Instead reset localStorage energy not possible; capture reveal from an earlier state — do one more but energy 0 blocks vend. So capture reveal by reloading (energy resets to 3).
  await page.goto(BASE,{waitUntil:'load'}); await wait(500);
  await click('.legend-row[data-index="2"]');
  await wait(200);
  await click('[data-key="OK"]');
  await wait(2200);
  await click('#push-flap');
  await wait(2800);
  await shot('at-reveal.png');

  // collection drawer (after claim)
  await page.keyboard.press('Escape'); await wait(500);
  await click('#collection-btn'); await wait(500);
  await shot('at-drawer.png');
  // focus-visible on drawer close
  await page.evaluate(()=>document.querySelector('#drawer-close').focus());
  await shot('at-drawer-focus.png');
  await page.keyboard.press('Escape'); await wait(300);

  // mobile
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile:true, hasTouch:true });
  await page.goto(BASE,{waitUntil:'load'}); await wait(700);
  await shot('at-mobile-idle.png');

  // favicon check
  const fav = await page.evaluate(()=>{ const l=document.querySelector('link[rel=icon]'); return l?l.getAttribute('href').slice(0,40):null; });

  // tap sizes
  const sizes = await page.evaluate(()=>{
    const g=(s)=>{const e=document.querySelector(s); if(!e) return null; const r=e.getBoundingClientRect(); return {w:Math.round(r.width),h:Math.round(r.height)};};
    return {key:g('.keypad .key'), legendRow:g('.legend-row'), collBtn:g('.collection-btn'), pack:g('.shelf--live .pack'), tag:g('.shelf--live .tag')};
  });

  await browser.close();
  console.log('DRAINED '+JSON.stringify(drained));
  console.log('FAVICON '+fav);
  console.log('SIZES '+JSON.stringify(sizes));
  console.log('CONSOLE_ERRORS '+errors.length);
  errors.forEach(e=>console.log('  '+e));
}
run().catch(e=>{console.error('FAIL',e); process.exit(1);});

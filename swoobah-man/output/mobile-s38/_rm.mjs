/* S38 — prefers-reduced-motion, and the landscape phone. */
import puppeteer from 'puppeteer-core';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const b=await puppeteer.launch({executablePath:CHROME,headless:false,args:['--window-size=428,1035'],
  defaultViewport:{width:412,height:915,deviceScaleFactor:2.625,isMobile:true,hasTouch:true}});
const p=(await b.pages())[0];
p.on('pageerror',e=>console.log('PAGEERROR',e.message));
await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
await p.goto('http://127.0.0.1:5188/boardxl.html',{waitUntil:'load'});
await p.waitForFunction('window.BOARD_XL_READY === true',{timeout:30000});
await p.waitForFunction('window.SwoobahXLPlay.__artReady().all',{timeout:30000});
await new Promise(r=>setTimeout(r,1000));
console.log('reduced-motion state', JSON.stringify(await p.evaluate('window.SwoobahXLMobile.__state()')));
await p.evaluate('document.getElementById("go").click()');
await p.evaluate('window.SwoobahXLPlay.setWant("left")');
await new Promise(r=>setTimeout(r,1500));
console.log('after a walk  ', JSON.stringify(await p.evaluate('window.SwoobahXLMobile.__state()')));
await p.screenshot({path:'output/mobile-s38/pixel7-6-reduced-motion.png'});
/* the landscape phone: no rotate gate, and the swipe must still reach the engine */
await p.setViewport({width:915,height:412,deviceScaleFactor:2.625,isMobile:true,hasTouch:true});
await new Promise(r=>setTimeout(r,900));
const land=await p.evaluate(`(function(){var cv=document.getElementById('screen'),r=cv.getBoundingClientRect();
  return {portrait:window.SwoobahXLMobile.active(), bodyClass:document.body.className,
          canvasCSS:[Math.round(r.width),Math.round(r.height)], blocked:!!document.querySelector('.rotate-gate')};})()`);
console.log('landscape', JSON.stringify(land));
const cv=await p.evaluate(()=>{const r=document.getElementById('screen').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2];});
await p.evaluate('window.SwoobahXLPlay.__placeAt(28,23)');
await p.touchscreen.touchStart(cv[0],cv[1]); await p.touchscreen.touchMove(cv[0],cv[1]-90); await p.touchscreen.touchEnd();
await new Promise(r=>setTimeout(r,200));
console.log('landscape swipe-up want', await p.evaluate('(function(){var w=window.SwoobahXLPlay.__play().want;return w?w.join(","):null;})()'));
await p.screenshot({path:'output/mobile-s38/pixel7-7-landscape.png'});
await b.close();

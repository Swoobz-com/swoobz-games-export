/* S38 — does the TOUCH actually reach the engine? A real tap and a real swipe, and the
 * must-fail control: the same tap with no round running must change nothing. */
import puppeteer from 'puppeteer-core';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const VW=412,VH=915,DPR=2.625;
const b=await puppeteer.launch({executablePath:CHROME,headless:false,args:[`--window-size=${VW+16},${VH+120}`],
  defaultViewport:{width:VW,height:VH,deviceScaleFactor:DPR,isMobile:true,hasTouch:true}});
const p=(await b.pages())[0];
p.on('pageerror',e=>console.log('PAGEERROR',e.message));
await p.goto('http://127.0.0.1:5188/boardxl.html',{waitUntil:'load'});
await p.waitForFunction('window.BOARD_XL_READY === true',{timeout:30000});
await p.waitForFunction('window.SwoobahXLPlay.__artReady().all',{timeout:30000});
await new Promise(r=>setTimeout(r,1200));
const want=()=>p.evaluate('(function(){var w=window.SwoobahXLPlay.__play().want; return w?w.join(","):null;})()');
const box=async(sel)=>p.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2];},sel);

/* CONTROL: no round running -> a tap must not queue anything */
const c0=await want();
let [x,y]=await box('#pad .up'); await p.touchscreen.tap(x,y);
const c1=await want();
console.log('CONTROL no-round: want', c0, '->', c1, c0===c1?'(unchanged, correct)':'LEAKED');

await p.evaluate('document.getElementById("go").click()');
await new Promise(r=>setTimeout(r,500));
const results={};
for (const dir of ['up','lf','rt','dn']) {
  await p.evaluate('window.SwoobahXLPlay.__placeAt(28,23)');
  [x,y]=await box('#pad .'+dir);
  await p.touchscreen.tap(x,y);
  await new Promise(r=>setTimeout(r,120));
  results['tap-'+dir]=await want();
}
/* the swipe over the board */
const cv=await p.evaluate(()=>{const r=document.getElementById('screen').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2];});
await p.evaluate('window.SwoobahXLPlay.__placeAt(28,23)');
await p.touchscreen.touchStart(cv[0],cv[1]);
await p.touchscreen.touchMove(cv[0]-90,cv[1]);
await p.touchscreen.touchEnd();
await new Promise(r=>setTimeout(r,120));
results['swipe-left']=await want();
console.log(JSON.stringify(results,null,1));
await b.close();

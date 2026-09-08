import puppeteer from 'puppeteer-core';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const VW=412,VH=915,DPR=2.625;
const b=await puppeteer.launch({executablePath:CHROME,headless:false,args:[`--window-size=${VW+16},${VH+120}`],defaultViewport:{width:VW,height:VH,deviceScaleFactor:DPR,isMobile:true,hasTouch:true}});
const p=(await b.pages())[0];
await p.goto('http://127.0.0.1:5188/boardxl.html',{waitUntil:'load'});
await p.waitForFunction('window.BOARD_XL_READY === true',{timeout:30000});
await p.waitForFunction('window.SwoobahXLPlay.__artReady().all',{timeout:30000});
await new Promise(r=>setTimeout(r,1500));
const out=await p.evaluate(`(function(){
  var B=window.SwoobahBoardXL,P=window.SwoobahXLPlay;
  var cv=document.getElementById('screen'),g=cv.getContext('2d');
  function time(f,n){var t0=performance.now();for(var i=0;i<n;i++)f();return (performance.now()-t0)/n;}
  var eaten=P.eatenMask();
  var plate=time(function(){B.draw(g,cv.width,cv.height,{grid:false,gridLava:true,marks:false,t:0,eaten:eaten});},30);
  var full =time(function(){B.draw(g,cv.width,cv.height,{grid:false,gridLava:true,marks:true,t:0,eaten:eaten});},30);
  var cast =time(function(){P.draw(g);},30);
  return {plateOnlyMs:Math.round(plate*100)/100, boardWithMarksMs:Math.round(full*100)/100, castMs:Math.round(cast*100)/100, canvas:[cv.width,cv.height]};
})()`);
console.log(JSON.stringify(out));
await b.close();

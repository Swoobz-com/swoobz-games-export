/* probe-xraycoverage.mjs — WHY DOES THE SHIPPED _qa-xray READ 0.00 NOW?
 * It samples every coin at V.cell(c,r) and never asks whether the follow camera
 * left that coin on the canvas. Read only; no js/ file is touched. */
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe', headless:true, args:['--no-sandbox','--force-color-profile=srgb']});
const p = await b.newPage();
await p.goto('http://127.0.0.1:' + (process.argv[2]||'5191') + '/', {waitUntil:'load'});
await new Promise(r=>setTimeout(r,300));
console.log(await p.evaluate(() => {
  const G=window.SwoobahGame,M=window.SwoobahMaze,V=G.VIEW,K=6;
  const W=Math.round(V.W*K),H=Math.round(V.H*K);
  const out={};
  for (const z of [V.CAM.zoom(), 1.0001, 1]) {
    V.CAM.zoom(z);
    const cv=document.createElement('canvas');cv.width=W;cv.height=H;
    G.__setContextsForTest(cv.getContext('2d'),cv);
    G.render(G.newGame());                       // settle the camera as _qa-xray does
    const g=M.build();let inside=0,total=0;
    for(let r=0;r<M.H;r++)for(let c=0;c<M.W;c++){const k=M.key(c,r);
      if(!g.orbs[k]&&!g.power[k])continue;total++;
      const cell=V.cell(c,r),x=cell.cx*K,y=cell.cy*K;
      if(x>=0&&x<W&&y>=0&&y<H)inside++;}
    out['z'+z]={totalCoins:total, centresOnCanvas:inside, offCanvas:total-inside};
  }
  return out;
}));
await b.close();

import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless:'new', args:['--no-sandbox'] });
const page = await browser.newPage(); await page.goto('http://localhost:5340/', {waitUntil:'domcontentloaded'});
const r = await page.evaluate(async () => {
  const img = new Image(); img.crossOrigin='anonymous'; img.src = '/assets/background.png';
  await img.decode();
  const W=img.naturalWidth,H=img.naturalHeight;
  const c=document.createElement('canvas'); c.width=W; c.height=H;
  const ctx=c.getContext('2d'); ctx.drawImage(img,0,0);
  const scan=(x0,x1,y0,y1)=>{
    const d=ctx.getImageData(x0,y0,x1-x0,y1-y0).data;
    let minX=1e9,minY=1e9,maxX=-1,maxY=-1,count=0;
    for(let y=0;y<(y1-y0);y++)for(let x=0;x<(x1-x0);x++){
      const i=((y)*(x1-x0)+x)*4; const R=d[i],G=d[i+1],B=d[i+2];
      if(R>110 && G>70 && B<125 && R>B+35 && G>B+8 && R>=G-10){
        count++; const ax=x+x0,ay=y+y0;
        if(ax<minX)minX=ax; if(ax>maxX)maxX=ax; if(ay<minY)minY=ay; if(ay>maxY)maxY=ay;
      }
    }
    return {count,minX,maxX,minY,maxY,cx:Math.round((minX+maxX)/2),cy:Math.round((minY+maxY)/2)};
  };
  return { W,H,
    p1: scan(0,470,0,470),
    p2: scan(W-470,W,0,470),
    CAL_p1:{cx:Math.round(0.07*W),cy:Math.round(0.133*H),r:Math.round(0.0475*W)},
    CAL_p2:{cx:Math.round(0.93*W),cy:Math.round(0.133*H),r:Math.round(0.0475*W)} };
});
console.log(JSON.stringify(r,null,2));
await browser.close();

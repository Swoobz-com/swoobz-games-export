/* verify-tiles.mjs — re-audit the PNGs THAT WERE WRITTEN, not the buffers that
 * made them. A generator that checks its own in-memory result cannot catch an
 * encode-side surprise, and the file is what stage 2 would ship. */
import puppeteer from 'puppeteer-core';
const PORT = process.argv[2] || '5191';
const b = await puppeteer.launch({ executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe', headless:true, args:['--no-sandbox','--force-color-profile=srgb']});
const p = await b.newPage();
await p.goto(`http://127.0.0.1:${PORT}/output/lavatiles/probe-sheet.html`, {waitUntil:'load'});
const r = await p.evaluate(async (PORT) => {
  const names = ['TILE-TL-floor-128.png','TILE-TR-lip-128.png','TILE-BL-lava-128.png','TILE-BR-rim-128.png'];
  const out = {};
  for (const n of names) {
    const img = await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=`http://127.0.0.1:${PORT}/output/lavatiles/${n}`;});
    const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;
    const x=cv.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);
    const d=x.getImageData(0,0,cv.width,cv.height).data;
    let cyan=0,purple=0,black=0,white=0,minV=255,maxV=0;
    for(let i=0;i<d.length;i+=4){
      const R=d[i],G=d[i+1],B=d[i+2];
      const mx=Math.max(R,G,B),mn=Math.min(R,G,B),c=mx-mn;
      let h=0; if(c){ if(mx===R)h=((G-B)/c)%6; else if(mx===G)h=(B-R)/c+2; else h=(R-G)/c+4; h*=60; if(h<0)h+=360;}
      const sat=mx?c/mx:0;
      if(sat>0.20&&mx>60&&h>=150&&h<=210)cyan++;
      if(sat>0.20&&mx>60&&h>=260&&h<=320)purple++;
      if(R===0&&G===0&&B===0)black++;
      if(R===255&&G===255&&B===255)white++;
      minV=Math.min(minV,mx);maxV=Math.max(maxV,mx);
    }
    /* the wrap, measured on the FILE */
    const W=cv.width,H=cv.height;
    const colStep=(a,b2)=>{let s=0;for(let y=0;y<H;y++)for(let k=0;k<3;k++)s+=Math.abs(d[(y*W+a)*4+k]-d[(y*W+b2)*4+k]);return s/(H*3);};
    const rowStep=(a,b2)=>{let s=0;for(let xx=0;xx<W;xx++)for(let k=0;k<3;k++)s+=Math.abs(d[(a*W+xx)*4+k]-d[(b2*W+xx)*4+k]);return s/(W*3);};
    let ic=0,ir=0; for(let xx=1;xx<W-1;xx++)ic+=colStep(xx,xx+1); for(let y=1;y<H-1;y++)ir+=rowStep(y,y+1);
    ic/=(W-2); ir/=(H-2);
    out[n]={size:`${W}x${H}`,cyan,purple,pureBlack:black,pureWhite:white,darkest:minV,brightest:maxV,
      wrapX:+colStep(W-1,0).toFixed(3),interiorX:+ic.toFixed(3),ratioX:+(colStep(W-1,0)/ic).toFixed(3),
      wrapY:+rowStep(H-1,0).toFixed(3),interiorY:+ir.toFixed(3),ratioY:+(rowStep(H-1,0)/ir).toFixed(3)};
  }
  return out;
}, PORT);
await b.close();
for(const [k,v] of Object.entries(r)) console.log(k.padEnd(26), JSON.stringify(v));

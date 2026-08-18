// Build a precisely-labeled 18x13 grid overlay on RECT.jpg for cell-by-cell reading.
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const [,,src,out,zoom]=process.argv;
const Z = +(zoom||3);
const COLS=18, ROWS=13;
const b=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
const p=await b.newPage();
await p.goto('file:///'+src);
const d=await p.evaluate(async(Z,COLS,ROWS)=>{
  const img=document.querySelector('img'); await img.decode();
  const W=img.naturalWidth, H=img.naturalHeight;
  const c=document.createElement('canvas'); c.width=W*Z; c.height=H*Z;
  const x=c.getContext('2d'); x.imageSmoothingEnabled=false;
  x.drawImage(img,0,0,W,H,0,0,W*Z,H*Z);
  const cw = (W*Z)/COLS, ch=(H*Z)/ROWS;
  x.strokeStyle='rgba(255,0,255,0.9)'; x.lineWidth=1;
  for (let cIdx=0; cIdx<=COLS; cIdx++){
    x.beginPath(); x.moveTo(cIdx*cw,0); x.lineTo(cIdx*cw,H*Z); x.stroke();
  }
  for (let rIdx=0; rIdx<=ROWS; rIdx++){
    x.beginPath(); x.moveTo(0,rIdx*ch); x.lineTo(W*Z,rIdx*ch); x.stroke();
  }
  x.font = `bold ${Math.round(Z*8)}px monospace`;
  for (let cIdx=0; cIdx<COLS; cIdx++){
    for (let rIdx=0; rIdx<ROWS; rIdx++){
      const label = cIdx+','+rIdx;
      x.strokeStyle='black'; x.lineWidth=3;
      x.strokeText(label, cIdx*cw+3, rIdx*ch+Math.round(Z*10));
      x.fillStyle='yellow';
      x.fillText(label, cIdx*cw+3, rIdx*ch+Math.round(Z*10));
    }
  }
  return c.toDataURL('image/png');
}, Z, COLS, ROWS);
writeFileSync(out, Buffer.from(d.split(',')[1],'base64'));
await b.close();
console.log('ok '+out);

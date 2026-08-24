import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const [,,src,x0,y0,w,h,out,zoom]=process.argv;
const b=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--force-color-profile=srgb','--allow-file-access-from-files']});
const p=await b.newPage();
await p.setViewport({width:1600,height:1600});
await p.goto('file:///'+src);
const d=await p.evaluate(async(x0,y0,w,h,z)=>{
  const img=document.querySelector('img'); await img.decode();
  const c=document.createElement('canvas'); c.width=w*z; c.height=h*z;
  const x=c.getContext('2d'); x.imageSmoothingEnabled=false;
  x.drawImage(img,x0,y0,w,h,0,0,w*z,h*z);
  return c.toDataURL('image/png');
},+x0,+y0,+w,+h,+(zoom||1));
writeFileSync(out,Buffer.from(d.split(',')[1],'base64'));
await b.close();
console.log('ok '+out);

import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
const [,, outDir, ...specs] = process.argv;
const b = await puppeteer.launch({ executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true, args:['--no-sandbox','--force-color-profile=srgb'] });
const p = await b.newPage();
await p.goto('about:blank');
for (const s of specs) {
  const [file, x, y, w, h, zoom] = s.split(':');
  const b64 = readFileSync(`${outDir}/${file}`).toString('base64');
  const url = await p.evaluate(async (b64,x,y,w,h,z) => {
    const img = await new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src='data:image/png;base64,'+b64;});
    const cv=document.createElement('canvas');cv.width=w*z;cv.height=h*z;
    const c=cv.getContext('2d');c.imageSmoothingEnabled=false;
    c.drawImage(img,+x,+y,+w,+h,0,0,w*z,h*z);
    return cv.toDataURL('image/png');
  }, b64, +x, +y, +w, +h, +zoom);
  writeFileSync(`${outDir}/CROP-${file}`, Buffer.from(url.split(',')[1],'base64'));
  console.log('wrote CROP-'+file);
}
await b.close();

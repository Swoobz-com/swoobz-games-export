import puppeteer from 'puppeteer-core';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const [,,src]=process.argv;
const b=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--allow-file-access-from-files']});
const p=await b.newPage();
await p.goto('file:///'+src);
const dim=await p.evaluate(async()=>{
  const img=document.querySelector('img'); await img.decode();
  return [img.naturalWidth, img.naturalHeight];
});
console.log(dim);
await b.close();

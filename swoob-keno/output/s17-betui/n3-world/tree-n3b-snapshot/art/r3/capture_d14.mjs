// Preview only. No server, no game-file writes. All local requests are fulfilled from disk.
import {createRequire} from 'node:module';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../..');
const out=path.join(here,'backdrop/revision-20260919/d14');
const puppeteer=createRequire(path.join(root,'../package.json'))('puppeteer-core');
const profile=await mkdtemp(path.join(os.tmpdir(),'keno-d14-'));
const browser=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',userDataDir:profile,args:['--no-sandbox','--disable-background-networking']});
const reports={};
try{
 for(const [key,w,h,dpr] of [['desktop',1440,900,1]]){
  const page=await browser.newPage();
  await page.setViewport({width:w,height:h,deviceScaleFactor:dpr,isMobile:key==='phone',hasTouch:key==='phone'});
  await page.setRequestInterception(true);
  page.on('request',async req=>{
   const u=new URL(req.url());
   if(u.hostname!=='r3-preview.local'){await req.continue();return;}
   try{const file=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));if(!file.startsWith(root+path.sep))throw new Error('outside root');const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2','.json':'application/json'}[path.extname(file)]||'application/octet-stream';await req.respond({status:200,contentType:type,body:await readFile(file)});}catch{await req.respond({status:404,body:'not found'});}
  });
  await page.goto('http://r3-preview.local/',{waitUntil:'networkidle0'});
  await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(()=>document.documentElement.classList.add('gfx'));
  await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important;}'});
  reports[key]=await page.evaluate(()=>{const r=e=>{const a=e.getBoundingClientRect();return [a.x,a.y,a.right,a.bottom]};return {viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,cells:[...document.querySelectorAll('.cell')].map(r),board:r(document.querySelector('#board')),stage:r(document.querySelector('#stage')),panels:[...document.querySelectorAll('.marquee,.controls,.money')].map(r)}});
  await page.screenshot({path:path.join(out,key+'-live-original.png')});
  
  // Remove ONLY the page ground. Panel/cell/chrome paints remain exactly the live styles.
  await page.addStyleTag({content:'html,body {background:transparent !important;} .ground {display:none !important;} html::before,html::after,body::before,body::after {display:none !important;}'});
  await page.screenshot({path:path.join(out,key+'-live-overlay.png'),omitBackground:true});
  // Separate dependency preview: explicit, not represented as the unmodified game.
  await page.addStyleTag({content:'#board, #stage, .stage-wrap {background:transparent !important;box-shadow:none !important;}'});
  await page.screenshot({path:path.join(out,key+'-transparent-board-overlay.png'),omitBackground:true});
  await page.close();
 }
 await writeFile(path.join(out,'live-geometry.json'),JSON.stringify(reports,null,2));
 console.log(JSON.stringify(Object.fromEntries(Object.entries(reports).map(([k,v])=>[k,{view:v.viewport,dpr:v.dpr,board:v.board,first:v.cells[0],last:v.cells.at(-1)}])),null,2));
}finally{await browser.close();await rm(profile,{recursive:true,force:true});}

import { createRequire } from 'node:module';
const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const ROOT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno';
const OUT=ROOT+'/concept/s9-art-target/_work/';
const profile = await mkdtemp(join(tmpdir(), 'keno-s9cap-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox','--allow-file-access-from-files'] });
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try {
  // real game
  const g = await browser.newPage(); await g.setViewport({width:1920,height:1080,deviceScaleFactor:1});
  const ge=[]; g.on('pageerror',e=>ge.push(String(e)));
  await g.goto('http://127.0.0.1:5341/', {waitUntil:'load'}); await sleep(2500);
  await g.screenshot({path: OUT+'game_raw.png'});
  console.log('game errs', ge);
  // preview
  const p = await browser.newPage(); await p.setViewport({width:1920,height:1080,deviceScaleFactor:1});
  const pe=[]; p.on('pageerror',e=>pe.push(String(e)));
  await p.goto(pathToFileURL(ROOT+'/preview-s8/keno-s8-motions.html').href, {waitUntil:'load'}); await sleep(2000);
  const tiles = await p.evaluate(()=>S8.tiles());
  if (tiles!==40) { await p.evaluate(()=>__s8.setBoard(40)); await sleep(1200); }
  await p.screenshot({path: OUT+'prev_board.png'});
  console.log('prev errs', pe, 'tiles', await p.evaluate(()=>S8.tiles()), 'fit', JSON.stringify(await p.evaluate(()=>__s8.fit())));
} finally { await browser.close(); await rm(profile,{recursive:true,force:true}); }

/* Four beats of the Warden death, cropped tight around the tile, at desktop
 * scale. Purpose: is the death still LEGIBLE at the new board size? */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const b=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--force-color-profile=srgb']});
const p=await b.newPage();
await p.setViewport({width:1440,height:900,deviceScaleFactor:1});
await p.goto('http://127.0.0.1:'+(process.argv[2]||'5188')+'/',{waitUntil:'load'});
await new Promise(r=>setTimeout(r,600));
const url=await p.evaluate(async()=>{
  const G=window.SwoobahGame,M=window.SwoobahMaze,E=window.SwoobahEntities,V=G.VIEW;
  const s=G.newGame(); s.hunters=[];
  s.round.phase={kind:'active'}; s.round.rung=3; s.round.survived=3;
  s.round.wagerLamports=10000000n; s.phase='play'; s.warden=null; s.idleFrames=0;
  const col=6,row=5; s.player.x=col*8+7; s.player.y=row*8+4;
  s.player.col=col; s.player.row=row; s.player.dir='left'; s.player.wantDir=null;
  s.grid.orbs[M.key(col,row)]=true;
  let g=0; while(s.phase==='play'&&g<300){G.tick(s);g++;}
  const K=6, CROP=9, cw=CROP*V.TILE*K, ch=CROP*V.TILE*K;
  /* THROUGH THE CAMERA — this file's own docstring says its job is "is the
   * death still legible at the new board size", which it could not answer
   * while cropping with the flat mapping the camera retired. */
  const wc=V.cell(s.warden.col,s.warden.row);
  const cx0=wc.cx-CROP*V.TILE/2, cy0=wc.cy-CROP*V.TILE/2;
  const beats=[2,8,20,52,84,148];
  const out=document.createElement('canvas');
  out.width=cw*beats.length/2; out.height=ch*2;
  const ox=out.getContext('2d'); ox.imageSmoothingEnabled=false;
  const tmp=document.createElement('canvas'); tmp.width=V.W*K; tmp.height=V.H*K;
  const tx=tmp.getContext('2d');
  let bi=0, f=0;
  const total=window.SwoobahTables.TIMING.PRE_DEATH_PAUSE+window.SwoobahTables.TIMING.DEATH_ANIM_FRAMES;
  for(f=0;f<=total;f++){
    if(beats.includes(f)){
      G.__setContextsForTest(tx,tmp); G.render(s);
      ox.drawImage(tmp, cx0*K, cy0*K, cw, ch, (bi%3)*cw, Math.floor(bi/3)*ch, cw, ch);
      ox.fillStyle='#7CFF7C'; ox.font='20px monospace';
      ox.fillText('f'+f, (bi%3)*cw+8, Math.floor(bi/3)*ch+24);
      bi++;
    }
    G.tick(s);
  }
  return out.toDataURL('image/png');
});
mkdirSync('shots-death-2d',{recursive:true});
writeFileSync('shots-death-2d/beats.png',Buffer.from(url.split(',')[1],'base64'));
await b.close(); console.log('ok shots-death-2d/beats.png');

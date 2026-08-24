import puppeteer from 'puppeteer-core';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const b=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--force-color-profile=srgb']});
const p=await b.newPage();
await p.goto('http://127.0.0.1:'+(process.argv[2]||'5188')+'/',{waitUntil:'load'});
await new Promise(r=>setTimeout(r,400));
console.log(JSON.stringify(await p.evaluate(()=>{
  const G=window.SwoobahGame,M=window.SwoobahMaze,V=G.VIEW,W=V.W*2,H=V.H*2;
  const mk=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;
    return {c,x:c.getContext('2d',{willReadFrequently:true})};};
  const A=mk(),B=mk();
  function moved(mut){
    const s=G.newGame(); s.round.phase={kind:'bet-entry'}; s.phase='idle'; mut(s);
    G.__setContextsForTest(A.x,A.c); s.frame=0; G.render(s);
    const d0=A.x.getImageData(0,0,W,H).data; let worst=0;
    for(const f of [3,6,9,13,19,26,40,53]){
      G.__setContextsForTest(B.x,B.c); s.frame=f; G.render(s);
      const d1=B.x.getImageData(0,0,W,H).data; let n=0;
      for(let i=0;i<d0.length;i+=4) if(d0[i]!==d1[i]||d0[i+1]!==d1[i+1]||d0[i+2]!==d1[i+2]) n++;
      if(n>worst) worst=n;
    }
    return worst;
  }
  const all=moved(()=>{});
  const noOrbs=moved(s=>{for(let i=0;i<s.grid.power.length;i++) s.grid.power[i]=false;});
  const noPlayer=moved(s=>{s.player.x=-999;s.player.y=-999;});
  return {attractTotal:all, withoutPowerOrbs:noOrbs, withoutAvatar:noPlayer, totalPx:W*H};
}),null,1));
await b.close();

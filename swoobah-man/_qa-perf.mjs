/* Frame-time census on the real rAF clock, at device truth. The premium board
 * adds two blurred shadow passes over a 600-tile compound path; they are meant
 * to be paid once into a cache and never again. Measure that. */
import puppeteer from 'puppeteer-core';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT=process.argv[2]||'5188';
const PROFILES=[
  {name:'desktop-1440x900',width:1440,height:900,dpr:1,mobile:false},
  {name:'pixel7-412x915',width:412,height:915,dpr:3,mobile:true},
  {name:'iphone14pro-393x852',width:393,height:852,dpr:3,mobile:true},
];
const b=await puppeteer.launch({executablePath:CHROME,headless:true,
  args:['--no-sandbox','--force-color-profile=srgb','--hide-scrollbars']});
for(const p of PROFILES){
  const pg=await b.newPage();
  await pg.setViewport({width:p.width,height:p.height,deviceScaleFactor:p.dpr,isMobile:p.mobile,hasTouch:p.mobile});
  const cdp=await pg.createCDPSession();
  await cdp.send('Emulation.setEmulatedMedia',{features:p.mobile
    ?[{name:'hover',value:'none'},{name:'pointer',value:'coarse'}]
    :[{name:'hover',value:'hover'},{name:'pointer',value:'fine'}]});
  await pg.goto('http://127.0.0.1:'+PORT+'/',{waitUntil:'load'});
  await new Promise(r=>setTimeout(r,600));
  const r=await pg.evaluate(async()=>{
    document.getElementById('cta').click();
    await new Promise(r=>setTimeout(r,400));
    const S=SwoobahGame.state();
    const dirs=['left','up','right','down'];
    let i=0;
    const id=setInterval(()=>{S.player.wantDir=dirs[(i++)%4];},180);
    const dt=[]; let last=performance.now();
    await new Promise(res=>{
      let n=0;
      const step=(t)=>{dt.push(t-last); last=t; if(++n<150) requestAnimationFrame(step); else res();};
      requestAnimationFrame(step);
    });
    clearInterval(id);
    dt.shift();
    const s=[...dt].sort((a,b)=>a-b);
    return {frames:dt.length, mean:+(dt.reduce((a,b)=>a+b,0)/dt.length).toFixed(2),
            p50:+s[Math.floor(s.length*0.5)].toFixed(2), p95:+s[Math.floor(s.length*0.95)].toFixed(2),
            max:+s[s.length-1].toFixed(2), over17ms:s.filter(v=>v>17).length,
            canvas:[document.querySelector('canvas').width,document.querySelector('canvas').height]};
  });
  console.log(p.name.padEnd(22), JSON.stringify(r));
  await pg.close();
}
await b.close();

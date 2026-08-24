import puppeteer from 'puppeteer-core';
const CHROME='C:/Program Files/Google/Chrome/Application/chrome.exe';
const b=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--force-color-profile=srgb','--allow-file-access-from-files']});
const p=await b.newPage();
await p.goto('file:///C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/concept-art/32-premium-2d.jpg');
const r=await p.evaluate(async()=>{
  const img=document.querySelector('img');
  await img.decode();
  const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
  const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);
  const d=x.getImageData(0,0,c.width,c.height).data;
  const W=c.width,H=c.height;
  const hex=(i)=>'#'+[d[i],d[i+1],d[i+2]].map(v=>v.toString(16).padStart(2,'0')).join('');
  const at=(px,py)=>hex(((py*W)+px)*4);
  // histogram of quantised colours
  const hist=new Map();
  for(let y=0;y<H;y+=3)for(let px=0;px<W;px+=3){const i=((y*W)+px)*4;
    const k=[d[i]>>3<<3,d[i+1]>>3<<3,d[i+2]>>3<<3].join(',');hist.set(k,(hist.get(k)||0)+1);}
  const top=[...hist.entries()].sort((a,c2)=>c2[1]-a[1]).slice(0,14)
    .map(([k,n])=>({hex:'#'+k.split(',').map(v=>(+v).toString(16).padStart(2,'0')).join(''),pct:+(n*100/(Math.ceil(H/3)*Math.ceil(W/3))).toFixed(2)}));
  return {W,H,top,
    outerCorner:at(20,20), outerMid:at(30,Math.floor(H/2)),
    frameBody:at(Math.floor(W*0.06),Math.floor(H*0.30)),
    interiorFloor:at(Math.floor(W*0.42),Math.floor(H*0.115)),
    samples:{}};
});
console.log(JSON.stringify(r,null,1));
await b.close();

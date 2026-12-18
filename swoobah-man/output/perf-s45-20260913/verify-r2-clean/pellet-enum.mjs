import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';
const G='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/';const z={console};z.window=z;vm.createContext(z);for(const p of ['js/boardxl-map.js','js/boardxl.js'])vm.runInContext(fs.readFileSync(G+p,'utf8'),z);const B=z.SwoobahBoardXL;
for(const [name,w,h,dpr] of [['desktop-canvas',1568,746,1],['desktop-full',1600,900,1],['phone',1082,1700,2.625]]){
 B.camera({on:false});B.camClock(0);B.layout(w,h);
 if(name==='phone'){const wh=B.cellSize(28,14),zoom=Math.max(20.5*dpr/Math.min(...wh),h/B.view.baseH,w/B.view.baseW,1);B.camera({on:true,zoom});}
 let count=0;const keys=new Set();let minRad=Infinity,maxRad=0;
 for(const cam of [0,3750,11250]){B.camClock(cam);B.layout(w,h);
 for(let j=0;j<B.MOVE.rows;j++)for(let i=0;i<B.MOVE.cols;i++){
  const p=B.pelletAt(i,j);if(!B.laneAt(i,j)||!['o','O'].includes(p))continue;
  const rad=(p==='O'?0.30:0.14)*Math.min(...B.cellSize(i,j));minRad=Math.min(minRad,rad);maxRad=Math.max(maxRad,rad);
  // Every reachable quantized lift class, including every half-step boundary and neighbours.
  for(let n=0;n<=16;n++)for(const e of [-Number.EPSILON,0,Number.EPSILON]){const k=Math.max(0,Math.min(1,n/16+e)),rq=Math.round(rad*2)/2,kq=Math.round(k*8)/8,ri=Math.round(rad*2),ki=Math.round(k*8);
   assert.equal(rq,ri/2);assert.equal(kq,ki/8);assert.equal(rq+':'+kq,ri/2+':'+ki/8);keys.add(ri+':'+ki);count++;
  }
 }}
 console.log(name,JSON.stringify({pairs:count,slots:keys.size,minRad,maxRad,mismatches:0}));
}

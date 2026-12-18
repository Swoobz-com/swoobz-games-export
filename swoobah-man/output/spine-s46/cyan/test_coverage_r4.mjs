// Flat-alpha fractional-boundary comparison: stock, R3, R4; no fixture influences candidate.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import * as stock from './renderer-library.mjs';import * as r3 from './renderer-r3-library.mjs';import * as r4 from './renderer-r4-library.mjs';
const H=path.dirname(fileURLToPath(import.meta.url)),P=path.join(H,'r4/flat-control');fs.mkdirSync(P,{recursive:true});
const doc={skeleton:{spine:'4.2.43',images:'./'},bones:[{name:'root'}],slots:[{name:'body',bone:'root',attachment:'body'}],skins:[{name:'default',attachments:{body:{body:{type:'mesh',path:'flat',width:16,height:16,uvs:[0,1,1,1,1,0,0,0],vertices:[0,0,16,0,16,16,0,16],triangles:[0,1,2,0,2,3],hull:4}}}}],animations:{}};
async function render(lib,file){const ld=await lib.loadSkeleton({doc,file:path.join(P,'control.json'),imagesDir:P}),sk=lib.pose(ld,{},0),c=lib.createCanvas(64,64),x=c.getContext('2d');x.translate(8.35,48.65);x.scale(2,-2);lib.drawSkeleton(x,ld,sk);fs.writeFileSync(path.join(P,file),c.toBuffer('image/png'));return x.getImageData(0,0,64,64).data;}
const all=[];
for(const alpha of [128,255]){
 const c=stock.createCanvas(16,16),x=c.getContext('2d'),d=x.createImageData(16,16);for(let i=0;i<d.data.length;i+=4){d.data[i]=90;d.data[i+1]=150;d.data[i+2]=170;d.data[i+3]=alpha;}x.putImageData(d,0,0);fs.writeFileSync(path.join(P,'flat.png'),c.toBuffer('image/png'));
 const a=await render(stock,`stock-${alpha}.png`),b=await render(r3,`r3-${alpha}.png`),z=await render(r4,`r4-${alpha}.png`);let inside=0,edge=0;
 for(let y=0;y<64;y++)for(let xx=0;xx<64;xx++){const i=(y*64+xx)*4;
  if(xx>=13&&xx<=35&&y>=22&&y<=43)for(let k=0;k<4;k++)inside=Math.max(inside,Math.abs(z[i+k]-b[i+k]));
  if((xx>=7&&xx<=11)||(xx>=38&&xx<=42)||(y>=15&&y<=19)||(y>=47&&y<=50))edge=Math.max(edge,Math.abs(z[i+3]-a[i+3]));
 }
 const profile=arr=>Array.from({length:10},(_,k)=>arr[(30*64+5+k)*4+3]);
 all.push({flat_alpha:alpha,interior_R4_vs_R3_max_RGBA:inside,outer_edge_R4_vs_stock_max_alpha:edge,profile_y30_x5to14:{stock:profile(a),r3:profile(b),r4:profile(z)}});
}
fs.writeFileSync(path.join(P,'result.json'),JSON.stringify(all,null,2)+'\n');console.log(all);

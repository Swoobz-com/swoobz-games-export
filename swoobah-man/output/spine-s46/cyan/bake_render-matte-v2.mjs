import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadSkeleton,pose,drawSkeleton,createCanvas} from './renderer-library.mjs';
const H=path.dirname(fileURLToPath(import.meta.url));
const file=path.join(H,'cyan-matte-v2.json');
const doc=JSON.parse(fs.readFileSync(file,'utf8'));
const loaded=await loadSkeleton({doc,file});
function render(sk,name,only=null){
 const c=createCanvas(600,560),ctx=c.getContext('2d');
 ctx.translate(300,520);ctx.scale(5,-5);
 const alpha=[];
 if(only)for(const slot of sk.slots){alpha.push(slot.color.a);if(!only.includes(slot.data.name))slot.color.a=0;}
 drawSkeleton(ctx,loaded,sk);
 if(only)sk.slots.forEach((slot,index)=>slot.color.a=alpha[index]);
 fs.writeFileSync(path.join(H,name),c.toBuffer('image/png'));
}
const time=12/30;
const sk=pose(loaded,{animation:'idle',skin:'side',loop:true},time);
render(sk,'idle-side-matte-v2-f0012.png',['body','bottom-wave','highlight']);
render(sk,'idle-side-full-v2-f0012.png');
console.log(JSON.stringify({json:file,images:doc.skeleton.images,skin:'side',animation:'idle',frame:12,time}));

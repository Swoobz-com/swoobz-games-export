import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import * as stock from '../../renderer-library.mjs';import * as adapter from '../../renderer-r4-library.mjs';
const V=path.dirname(fileURLToPath(import.meta.url)),H=path.resolve(V,'../..'),doc=JSON.parse(fs.readFileSync(path.join(H,'cyan.json')));
fs.writeFileSync(path.join(V,'slots.json'),JSON.stringify(doc.slots,null,2));
function paint(lib,ld,sk,file){const c=lib.createCanvas(600,560),x=c.getContext('2d');x.translate(300,520);x.scale(5,-5);lib.drawSkeleton(x,ld,sk);fs.writeFileSync(file,c.toBuffer('image/png'));}
for(const variant of ['custom','stock','original','original-stock'])for(const group of (variant==='custom'?['full','body','hem','face','nodeform']:['full','body'])){
 const lib=variant.endsWith('stock')?stock:adapter,d=structuredClone(doc);
 for(const s of d.slots){const keep=group==='full'||(['body','nodeform'].includes(group)?s.name==='body':group==='hem'?s.name==='bottom-wave':/eye|pupil|mouth/.test(s.name));if(!keep){s.attachment=null;for(const a of Object.values(d.animations))delete a.slots?.[s.name];}}
 if(group==='nodeform')delete d.animations.idle.attachments;
 const ld=await lib.loadSkeleton({doc:d,file:path.join(H,'cyan.json'),imagesDir:path.join(H,variant.startsWith('original')?'images':'images-matte-v2')}),sp=ld.spine;
 for(const skin of ['front','side','back']){
 const dir=path.join(V,variant,group,skin);fs.mkdirSync(dir,{recursive:true});paint(lib,ld,lib.pose(ld,{skin},0),path.join(dir,'setup.png'));
 const sk=new sp.Skeleton(ld.skeletonData);sk.setSkinByName(skin);sk.setToSetupPose();const st=new sp.AnimationState(new sp.AnimationStateData(ld.skeletonData));st.setAnimation(0,'idle',true);st.apply(sk);sk.updateWorldTransform(sp.Physics.update);
 const N=variant==='custom'&&group==='full'?103:51;
 for(let f=0;f<N;f++){paint(lib,ld,sk,path.join(dir,`${f}.png`));if(f===13)paint(lib,ld,sk,path.join(dir,'13-repeat.png'));for(let k=0;k<4;k++){st.update(1/120);st.apply(sk);sk.update(1/120);sk.updateWorldTransform(sp.Physics.update);}}
 }console.log(variant,group);
}
const file=path.join(H,'source/cyan.json'),ld=await stock.loadSkeleton({doc:JSON.parse(fs.readFileSync(file)),file,imagesDir:path.join(H,'images')});for(const skin of ['front','side','back'])paint(stock,ld,stock.pose(ld,{skin},0),path.join(V,`s41-${skin}.png`));

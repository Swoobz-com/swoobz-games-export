// Standard MCP rasterizer + official Spine4.2; persistent clock, no phase resets.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {loadSkeleton,pose,drawSkeleton,createCanvas} from './renderer-r4-library.mjs';
const H=path.dirname(fileURLToPath(import.meta.url));const doc=JSON.parse(fs.readFileSync(path.join(H,'cyan.json')));
const probe=process.argv[2]==='probe',skins=probe?['side']:['front','side','back'];
function render(ld,sk,file){const c=createCanvas(600,560),x=c.getContext('2d');x.translate(300,520);x.scale(5,-5);drawSkeleton(x,ld,sk);fs.writeFileSync(file,c.toBuffer('image/png'));}
for(const material of ['images-matte-v2','images'])for(const group of ['full','body','matte','eye-mask']){
 const view=material==='images'?['side']:skins;
 const copy=structuredClone(doc);for(const s of copy.slots){const keep=group==='full'||(group==='body'?s.name==='body':group==='eye-mask'?(/eye|pupil|mouth/.test(s.name)):!(/eye|pupil|mouth/.test(s.name)));if(!keep){s.attachment=null;delete copy.animations.idle.slots?.[s.name];}}
 const ld=await loadSkeleton({doc:copy,file:path.join(H,'cyan.json'),imagesDir:path.join(H,material)});const sp=ld.spine;
 for(const skin of view){const folder=material==='images'?'images-original':group;const dir=path.join(H,'r4',folder,material==='images'?group+'-'+skin:skin);fs.mkdirSync(dir,{recursive:true});
  render(ld,pose(ld,{skin},0),path.join(dir,'setup.png'));const sk=new sp.Skeleton(ld.skeletonData);sk.setSkinByName(skin);sk.setToSetupPose();const state=new sp.AnimationState(new sp.AnimationStateData(ld.skeletonData));state.setAnimation(0,'idle',true);state.apply(sk);sk.updateWorldTransform(sp.Physics.update);
  const count=group==='full'&&material!=='images'?103:51;
  for(let f=0;f<count;f++){render(ld,sk,path.join(dir,`${f}.png`));for(let j=0;j<4;j++){state.update(1/120);state.apply(sk);sk.update(1/120);sk.updateWorldTransform(sp.Physics.update);}}
 }
 console.log(material,group,view);
}
const old=JSON.parse(fs.readFileSync(path.join(H,'source/cyan.json'))),ol=await loadSkeleton({doc:old,file:path.join(H,'source/cyan.json'),imagesDir:path.join(H,'images')});
for(const skin of skins)render(ol,pose(ol,{skin},0),path.join(H,'r4',`s41-${skin}.png`));

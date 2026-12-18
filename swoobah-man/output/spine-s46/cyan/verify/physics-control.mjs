import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {loadSkeleton,drawSkeleton,createCanvas} from '../renderer-library.mjs';
const V=path.dirname(fileURLToPath(import.meta.url)),H=path.dirname(V),doc=JSON.parse(fs.readFileSync(path.join(H,'cyan-physics.json')));
for(const s of doc.slots)if(s.name!=='bottom-wave'){s.attachment=null;for(const a of Object.values(doc.animations))if(a.slots?.[s.name])delete a.slots[s.name];}
const file=path.join(V,'physics-control.json');fs.writeFileSync(file,JSON.stringify(doc));const ld=await loadSkeleton({doc,file,imagesDir:path.join(H,'images')}),sp=ld.spine,sk=new sp.Skeleton(ld.skeletonData);sk.setSkinByName('front');sk.setToSetupPose();const st=new sp.AnimationState(new sp.AnimationStateData(ld.skeletonData));st.setAnimation(0,'idle',true);st.apply(sk);sk.updateWorldTransform(sp.Physics.update);
function tick(){st.update(1/240);st.apply(sk);sk.update(1/240);sk.updateWorldTransform(sp.Physics.update);}
function render(p){const c=createCanvas(600,560),x=c.getContext('2d');x.translate(300,520);x.scale(5,-5);drawSkeleton(x,ld,sk);fs.writeFileSync(p,c.toBuffer('image/png'));}
for(let n=0;n<20*408;n++)tick();const dir=path.join(V,'physics-test');fs.mkdirSync(dir,{recursive:true});
for(let n=0;n<=408;n++){if(n%8===0)render(path.join(dir,`cycle-${n/8}.png`));if(n<408)tick();}
for(let n=0;n<=720;n++){if(n%8===0)render(path.join(dir,`hold-${n/8}.png`));sk.update(1/240);sk.updateWorldTransform(sp.Physics.update);}
console.log('Independently simulated 20 warmup cycles, cycle21, and three-second held-driver decay.');

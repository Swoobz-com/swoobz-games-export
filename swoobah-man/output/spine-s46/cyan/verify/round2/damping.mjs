import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {loadSkeleton,drawSkeleton,createCanvas} from '../../renderer-library.mjs';
const V=path.dirname(fileURLToPath(import.meta.url)),H=path.resolve(V,'../..'),candidate=JSON.parse(fs.readFileSync(path.join(H,'cyan.json'))),source=JSON.parse(fs.readFileSync(path.join(H,'cyan-physics.json')));
const matches=Array.from({length:6},(_,i)=>{let n=`hem-${i+1}`;return {bone:n,candidate_equals_r1:JSON.stringify(candidate.animations.idle.bones[n])===JSON.stringify(JSON.parse(fs.readFileSync(path.join(H,'r1/cyan.json'))).animations.idle.bones[n])};});
for(const s of source.slots)if(s.name!=='bottom-wave'){s.attachment=null;for(const a of Object.values(source.animations))delete a.slots?.[s.name];}
const ld=await loadSkeleton({doc:source,file:path.join(H,'cyan-physics.json'),imagesDir:path.join(H,'images')}),sp=ld.spine,sk=new sp.Skeleton(ld.skeletonData);sk.setSkinByName('front');sk.setToSetupPose();const st=new sp.AnimationState(new sp.AnimationStateData(ld.skeletonData));st.setAnimation(0,'idle',true);st.apply(sk);sk.updateWorldTransform(sp.Physics.update);
function advance(driver){if(driver){st.update(1/240);st.apply(sk);}sk.update(1/240);sk.updateWorldTransform(sp.Physics.update);}
function image(file){const c=createCanvas(600,560),x=c.getContext('2d');x.translate(300,520);x.scale(5,-5);drawSkeleton(x,ld,sk);fs.writeFileSync(file,c.toBuffer('image/png'));}
for(let n=0;n<20*408;n++)advance(true);const dir=path.join(V,'physics');fs.mkdirSync(dir,{recursive:true});const cycle=[],hold=[];
for(let n=0;n<=408;n++){if(n%8===0){image(path.join(dir,`cycle-${n/8}.png`));cycle.push(sk.physicsConstraints.map(p=>p.xOffset));}if(n<408)advance(true);}
for(let n=0;n<=720;n++){if(n%8===0){image(path.join(dir,`hold-${n/8}.png`));hold.push(sk.physicsConstraints.map(p=>p.xOffset));}advance(false);}
fs.writeFileSync(path.join(V,'damping.json'),JSON.stringify({matches,cycle,hold,source:'cyan-physics.json independently resimulated20cycles; held driver3s',candidate_physics_mix:candidate.physics.map(p=>p.mix)},null,2));

import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {loadSkeleton,pose,drawSkeleton,createCanvas} from '../renderer-library.mjs';
const V=path.dirname(fileURLToPath(import.meta.url)),H=path.dirname(V);const base=JSON.parse(fs.readFileSync(path.join(H,'cyan.json')));
function render(ld,sk,p){const c=createCanvas(600,560),x=c.getContext('2d');x.translate(300,520);x.scale(5,-5);drawSkeleton(x,ld,sk);fs.writeFileSync(p,c.toBuffer('image/png'));}
for(const kind of ['no-deform','old-matte','eyes','mouth']){
 const file0=kind==='old-matte'?path.resolve(H,'../../spine-s41/cyan/cyan.json'):path.join(H,'cyan.json');const doc=JSON.parse(fs.readFileSync(file0));
 if(kind==='no-deform')delete doc.animations.idle.deform;
 else for(const s of doc.slots){const keep=kind==='old-matte'?!/eye|pupil|mouth/.test(s.name):kind==='mouth'?s.name==='mouth':/^(eye|pupil)-/.test(s.name);if(!keep){s.attachment=null;for(const anim of Object.values(doc.animations))if(anim.slots?.[s.name])delete anim.slots[s.name];}}
 const file=path.join(V,kind+'.json');fs.writeFileSync(file,JSON.stringify(doc));const ld=await loadSkeleton({doc,file,imagesDir:path.join(path.dirname(file0),'images')});
 for(const skin of ['front','side','back']){const dir=path.join(V,kind,skin);fs.mkdirSync(dir,{recursive:true});if(kind==='old-matte')render(ld,pose(ld,{skin},0),path.join(dir,'setup.png'));else for(let f=0;f<(kind==='no-deform'?2:51);f++)render(ld,pose(ld,{skin,animation:'idle',loop:true},f/30),path.join(dir,`${f}.png`));}
 console.log(kind);
}

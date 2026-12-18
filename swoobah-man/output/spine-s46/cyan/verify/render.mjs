import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {loadSkeleton,pose,drawSkeleton,createCanvas} from '../renderer-library.mjs';
const V=path.dirname(fileURLToPath(import.meta.url)),H=path.dirname(V),doc=JSON.parse(fs.readFileSync(path.join(H,'cyan.json')));
fs.writeFileSync(path.join(V,'slots.json'),JSON.stringify(doc.slots,null,2));
const sets={full:doc.slots.map(s=>s.name),matte:doc.slots.filter(s=>!/eye|pupil|mouth/.test(s.name)).map(s=>s.name),hem:['bottom-wave'],face:doc.slots.filter(s=>/eye|pupil|mouth/.test(s.name)).map(s=>s.name),body:['body']};
function render(ld,sk,p){const c=createCanvas(600,560),x=c.getContext('2d');x.translate(300,520);x.scale(5,-5);drawSkeleton(x,ld,sk);fs.writeFileSync(p,c.toBuffer('image/png'));}
for(const [group,names] of Object.entries(sets)){
 const copy=structuredClone(doc);for(const s of copy.slots)if(!names.includes(s.name)){s.attachment=null; for(const anim of Object.values(copy.animations||{}))if(anim.slots?.[s.name])delete anim.slots[s.name];}
 const file=path.join(V,group+'.json');fs.writeFileSync(file,JSON.stringify(copy));const opt={doc:copy,file,imagesDir:path.join(H,'images')},ld=await loadSkeleton(opt);
 for(const skin of ['front','side','back']){const dir=path.join(V,group,skin);fs.mkdirSync(dir,{recursive:true});
 render(ld,pose(ld,{skin},0),path.join(dir,'setup.png'));
 for(let f=0;f<(group==='full'?60:51);f++)render(ld,pose(ld,{skin,animation:'idle',loop:true},f/30),path.join(dir,`${f}.png`));}
 console.log('rendered',group);
}
const oldfile=path.resolve(H,'../../spine-s41/cyan/cyan.json');const old=JSON.parse(fs.readFileSync(oldfile));const opt={doc:old,file:oldfile,imagesDir:path.join(path.dirname(oldfile),'images')},ld=await loadSkeleton(opt);
for(const skin of ['front','side','back'])render(ld,pose(ld,{skin},0),path.join(V,`old-${skin}.png`));

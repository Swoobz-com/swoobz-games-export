// Independent continued-clock samples through standard unmodified MCP pose(). No modulo reset.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {loadSkeleton,pose,drawSkeleton,createCanvas} from './renderer-library.mjs';
const H=path.dirname(fileURLToPath(import.meta.url));const doc=JSON.parse(fs.readFileSync(path.join(H,'cyan.json')));
const skins=process.argv[2]==='probe'?['side']:['front','side','back'];
const sets={full:doc.slots.map(s=>s.name),body:['body'],hem:['bottom-wave'],face:doc.slots.filter(s=>/eye|pupil|mouth/.test(s.name)).map(s=>s.name)};
function render(ld,sk,p){const c=createCanvas(600,560),x=c.getContext('2d');x.translate(300,520);x.scale(5,-5);drawSkeleton(x,ld,sk);fs.writeFileSync(p,c.toBuffer('image/png'));}
for(const [kind,slots] of Object.entries(sets)){
 const copy=structuredClone(doc);for(const s of copy.slots)if(!slots.includes(s.name)){s.attachment=null;delete copy.animations.idle.slots?.[s.name];}
 const ld=await loadSkeleton({doc:copy,file:path.join(H,'cyan.json'),imagesDir:path.join(H,'images')});
 for(const skin of skins){const dir=path.join(H,'r2',kind,skin);fs.mkdirSync(dir,{recursive:true});render(ld,pose(ld,{skin},0),path.join(dir,'setup.png'));
 for(let f=0;f<(kind==='full'?103:51);f++)render(ld,pose(ld,{skin,animation:'idle',loop:true},f/30),path.join(dir,`${f}.png`));}
 console.log('R2',kind,skins);
}
// Deleting the EFFECTIVE deform path must change pixels. Body-only control isolates item 1.
const zero=structuredClone(doc);delete zero.animations.idle.attachments;
for(const s of zero.slots)if(s.name!=='body'){s.attachment=null;delete zero.animations.idle.slots?.[s.name];}
const zl=await loadSkeleton({doc:zero,file:path.join(H,'cyan.json'),imagesDir:path.join(H,'images')});
for(const skin of skins){const dir=path.join(H,'r2/no-deform',skin);fs.mkdirSync(dir,{recursive:true});for(const f of [0,13,26,38])render(zl,pose(zl,{skin,animation:'idle',loop:true},f/30),path.join(dir,`${f}.png`));}

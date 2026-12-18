// Uses the installed MCP's own bundled official Spine 4.2 runtime and rasterizer.
// bootstrap.py exposes its internal functions in an output-local COPY only.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadSkeleton,pose,drawSkeleton,createCanvas} from './renderer-library.mjs';
const H=path.dirname(fileURLToPath(import.meta.url));
const read=n=>JSON.parse(fs.readFileSync(path.join(H,n),'utf8'));
const write=(n,v)=>fs.writeFileSync(path.join(H,n),JSON.stringify(v,null,1)+'\n');
const mkdir=n=>fs.mkdirSync(path.join(H,n),{recursive:true});
const mode=process.argv[2]||'all';
const skins=['front','side','back'];
const opts=(doc,file)=>({doc,file:path.join(H,file),imagesDir:path.join(H,'images')});
const canvas=()=>createCanvas(600,560);
function render(loaded,sk,file,only=null){
 const c=canvas(),ctx=c.getContext('2d');ctx.translate(300,520);ctx.scale(5,-5);
 const colours=[];
 if(only)for(const s of sk.slots){colours.push(s.color.a);if(!only.includes(s.data.name))s.color.a=0;}
 drawSkeleton(ctx,loaded,sk);
 if(only)sk.slots.forEach((s,i)=>s.color.a=colours[i]);
 fs.writeFileSync(path.join(H,file),c.toBuffer('image/png'));return c;
}
function bbox(c){const d=c.getContext('2d').getImageData(0,0,600,560).data;let x0=600,y0=560,x1=-1,y1=-1;
 for(let y=0;y<560;y++)for(let x=0;x<600;x++)if(d[(y*600+x)*4+3]>=128){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
 return {bbox_hi:[x0,y0,x1+1,y1+1],height_px:(y1-y0+1)/4};}
if(mode==='baseline'){
 const doc=read('source/cyan.json'),o=opts(doc,'source/cyan.json'),loaded=await loadSkeleton(o);mkdir('baseline');const out={};
 for(const skin of skins){const sk=pose(loaded,{...o,skin},0);out[skin]=bbox(render(loaded,sk,`baseline/setup-${skin}-hi.png`));render(loaded,sk,`baseline/matte-${skin}-hi.png`,['body','bottom-wave','highlight']);}
 write('baseline.json',out);console.log(JSON.stringify(out));process.exit(0);
}
const cfg=read('cast-config.json'),doc=read('cyan-physics.json'),o=opts(doc,'cyan-physics.json');
const loaded=await loadSkeleton(o),sp=loaded.spine;
const sk=new sp.Skeleton(loaded.skeletonData);sk.setSkinByName('front');sk.setToSetupPose();
const st=new sp.AnimationState(new sp.AnimationStateData(loaded.skeletonData));st.setAnimation(0,'idle',true);st.apply(sk);sk.updateWorldTransform(sp.Physics.update);
const DT=1/240,TICKS=Math.round(cfg.period_s/DT),warm=cfg.warmup_cycles*TICKS;
function tick(){st.update(DT);st.apply(sk);sk.update(DT);sk.updateWorldTransform(sp.Physics.update);}
for(let n=0;n<warm;n++)tick();
const names=Array.from({length:cfg.segments},(_,i)=>`hem-${i+1}`);
function snap(){return Object.fromEntries(names.map(name=>{const b=sk.findBone(name),p=b.parent,dx=b.worldX-p.worldX,dy=b.worldY-p.worldY,det=p.a*p.d-p.b*p.c;
 return [name,{x:(dx*p.d-dy*p.b)/det-b.data.x,y:(dy*p.a-dx*p.c)/det-b.data.y,worldX:b.worldX,worldY:b.worldY}];}));}
const samples=[];for(let k=0;k<=TICKS;k++){if(k%2===0)samples.push(snap());if(k<TICKS)tick();}
const closure={};for(const n of names)closure[n]={world_dx:samples.at(-1)[n].worldX-samples[0][n].worldX,world_dy:samples.at(-1)[n].worldY-samples[0][n].worldY};
const final=structuredClone(doc),N=samples.length-1;
for(const n of names){const ks=samples.map((v,i)=>({time:i===0?0:i===N?cfg.period_s:(i-.5)/120,x:v[n].x,y:v[n].y,curve:'stepped'}));
 ks.at(-1).x=ks[0].x;ks.at(-1).y=ks[0].y;delete ks.at(-1).curve;
 final.animations.idle.bones[n]={translate:ks};}
// These are the exact settled results of cyan-physics.json, not an invented oscillator.
// Disable solver in the baked export to avoid applying secondary motion twice.
for(const p of final.physics)p.mix=0;
write('cyan.json',final);write('physics-bake.json',{runtime:'official spine-core-42 4.2.120 bundled by spine-mcp',dt:DT,warmup_cycles:cfg.warmup_cycles,sampling_fps:120,closure,samples});
// Free-decay control: hold the driver at its current pose, advance ONLY solver time.
const decay=[];for(let k=0;k<=720;k++){if(k%8===0)decay.push({time:k*DT,offsets:sk.physicsConstraints.map(p=>p.xOffset)});sk.update(DT);sk.updateWorldTransform(sp.Physics.update);}
write('physics-free-decay.json',decay);
const output=await loadSkeleton(opts(final,'cyan.json')),oldDoc=read('source/cyan.json'),old=await loadSkeleton(opts(oldDoc,'source/cyan.json'));
const markers=['hover','face',...names];const colours=['#ff0000','#00ff00','#0000ff','#ffff00','#ff00ff','#00ffff','#ff8000','#8000ff'];
function diagnostic(s,file){const c=canvas(),ctx=c.getContext('2d');for(let i=0;i<markers.length;i++){const b=s.findBone(markers[i]);let baseY=0;for(let p=b;p;p=p.parent)baseY+=p.data.y;ctx.fillStyle=colours[i];ctx.beginPath();ctx.arc(300+b.worldX*5,30+i*65-(b.worldY-baseY)*5,3,0,2*Math.PI);ctx.fill();}fs.writeFileSync(path.join(H,file),c.toBuffer('image/png'));}
const traces={};
for(const skin of skins){for(const dir of ['hi','diagnostics','matte-hi','old-hi'])mkdir(`${dir}/${skin}`);traces[skin]=[];
 const setup=pose(output,{skin},0);render(output,setup,`baseline/new-setup-${skin}-hi.png`);
 for(let f=0;f<60;f++){const time=(f%51)/30;const s=pose(output,{animation:'idle',skin,loop:true},time);const name=`f_${String(f).padStart(4,'0')}.png`;
 render(output,s,`hi/${skin}/${name}`);render(output,s,`matte-hi/${skin}/${name}`,['body','bottom-wave','highlight']);diagnostic(s,`diagnostics/${skin}/${name}`);
 const os=pose(old,{animation:'idle',skin,loop:true},time);render(old,os,`old-hi/${skin}/${name}`);
 traces[skin].push({time,bones:Object.fromEntries(markers.map(n=>{const b=s.findBone(n);return[n,[b.worldX,b.worldY]];}))});
 }
 console.log('Rendered',skin,'60 composite + matte + diagnostics + old frames');
}
write('runtime-traces.json',traces);write('diagnostic-colours.json',Object.fromEntries(markers.map((n,i)=>[n,colours[i]])));
console.log('Actual physics-cycle endpoint residual',closure);

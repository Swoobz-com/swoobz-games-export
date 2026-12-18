// Positive/adverse controls for single-pass mesh rasterization, not an art modification.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import * as fixed from './renderer-r3-library.mjs';import * as native from './renderer-library.mjs';
const H=path.dirname(fileURLToPath(import.meta.url)),P=path.join(H,'r3/raster-controls');fs.mkdirSync(P,{recursive:true});
const c=fixed.createCanvas(16,16),x=c.getContext('2d');const im=x.createImageData(16,16);for(let i=0;i<im.data.length;i+=4){im.data[i]=90;im.data[i+1]=150;im.data[i+2]=170;im.data[i+3]=128;}x.putImageData(im,0,0);fs.writeFileSync(path.join(P,'flat.png'),c.toBuffer('image/png'));
const doc={skeleton:{spine:'4.2.43',images:'./'},bones:[{name:'root'}],slots:[{name:'body',bone:'root',attachment:'body'}],skins:[{name:'default',attachments:{body:{body:{type:'mesh',path:'flat',width:16,height:16,uvs:[0,1,1,1,1,0,0,0],vertices:[0,0,16,0,16,16,0,16],triangles:[0,1,2,0,2,3],hull:4}}}}],animations:{}};
async function paint(lib,d,file){const ld=await lib.loadSkeleton({doc:d,file:path.join(P,'fixture.json'),imagesDir:P});const sk=lib.pose(ld,{},0),c=lib.createCanvas(64,64),x=c.getContext('2d');x.translate(8,48);x.scale(2,-2);lib.drawSkeleton(x,ld,sk);fs.writeFileSync(path.join(P,file),c.toBuffer('image/png'));return x.getImageData(0,0,64,64).data;}
const a=await paint(fixed,doc,'single-pass.png'),b=await paint(native,doc,'stock-clip.png');const flip=structuredClone(doc);flip.skins[0].attachments.body.body.triangles=[0,1,3,1,2,3];const z=await paint(fixed,flip,'other-diagonal.png');
let minA=255,maxA=0,minB=255,maxB=0,delta=0;
for(let y=19;y<45;y++)for(let xx=11;xx<37;xx++){const i=(y*64+xx)*4+3;minA=Math.min(minA,a[i]);maxA=Math.max(maxA,a[i]);minB=Math.min(minB,b[i]);maxB=Math.max(maxB,b[i]);}
for(let i=0;i<a.length;i++)delta=Math.max(delta,Math.abs(a[i]-z[i]));
const result={expected_interior_alpha:128,single_pass_interior_alpha:[minA,maxA],stock_clipping_interior_alpha:[minB,maxB],diagonal_swap_max_RGBA_delta:delta,pass:minA===128&&maxA===128&&delta===0&&minB<128};
fs.writeFileSync(path.join(P,'result.json'),JSON.stringify(result,null,2)+'\n');console.log(result);if(!result.pass)process.exitCode=1;

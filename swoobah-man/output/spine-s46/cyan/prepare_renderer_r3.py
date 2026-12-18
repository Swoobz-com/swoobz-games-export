"""Expose a single-pass shared-mesh raster path in an output-local MCP bundle COPY.
The official runtime, skinning, constraints and animation sampler are untouched.
Only body mesh rasterization changes: shared-edge pixels are assigned once, not alpha blended twice.
"""
from pathlib import Path
import hashlib,json
H=Path(__file__).resolve().parent
s=(H/'renderer-library.mjs').read_text(encoding='utf-8')
old='yield { positions, uvs: texcoords, indices, count, texture, alpha, tint, blend: slot.data.blendMode };'
assert old in s;s=s.replace(old,'yield { positions, uvs: texcoords, indices, count, texture, alpha, tint, blend: slot.data.blendMode, slotName: slot.data.name };')
code=r'''
const r3TexturePixels = new WeakMap();
function drawSharedMeshOnce(ctx,img,m) {
 let tex=r3TexturePixels.get(img);
 if(!tex){const c=createCanvas(img.width,img.height),x=c.getContext('2d');x.drawImage(img,0,0);tex=x.getImageData(0,0,img.width,img.height).data;r3TexturePixels.set(img,tex);}
 const width=ctx.canvas.width,height=ctx.canvas.height,layer=createCanvas(width,height),lctx=layer.getContext('2d');
 const out=lctx.createImageData(width,height),dst=out.data,owned=new Uint8Array(width*height),tr=ctx.getTransform();
 const p=m.positions,uv=m.uvs,idx=m.indices,tw=img.width,th=img.height;
 for(let k=0;k<m.count;k+=3){
  const ia=idx[k],ib=idx[k+1],ic=idx[k+2];
  const ax=tr.a*p[ia*2]+tr.c*p[ia*2+1]+tr.e,ay=tr.b*p[ia*2]+tr.d*p[ia*2+1]+tr.f;
  const bx=tr.a*p[ib*2]+tr.c*p[ib*2+1]+tr.e,by=tr.b*p[ib*2]+tr.d*p[ib*2+1]+tr.f;
  const cx=tr.a*p[ic*2]+tr.c*p[ic*2+1]+tr.e,cy=tr.b*p[ic*2]+tr.d*p[ic*2+1]+tr.f;
  const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(det)<1e-10)continue;
  const minX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),maxX=Math.min(width-1,Math.ceil(Math.max(ax,bx,cx)));
  const minY=Math.max(0,Math.floor(Math.min(ay,by,cy))),maxY=Math.min(height-1,Math.ceil(Math.max(ay,by,cy)));
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
   const pix=y*width+x;if(owned[pix])continue;
   const a=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/det,b=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/det,c=1-a-b;
   if(a<-.000001||b<-.000001||c<-.000001)continue;owned[pix]=1;
   const u=(uv[ia*2]*a+uv[ib*2]*b+uv[ic*2]*c)*tw-.5,v=(uv[ia*2+1]*a+uv[ib*2+1]*b+uv[ic*2+1]*c)*th-.5;
   const u0=Math.floor(u),v0=Math.floor(v),du=u-u0,dv=v-v0;
   let alpha=0,r=0,g=0,bl=0;
   for(let iy=0;iy<2;iy++)for(let ix=0;ix<2;ix++){
    const tx=u0+ix,ty=v0+iy;if(tx<0||tx>=tw||ty<0||ty>=th)continue;
    const f=(ix?du:1-du)*(iy?dv:1-dv),i=(ty*tw+tx)*4,w=f*tex[i+3];alpha+=w;r+=w*tex[i];g+=w*tex[i+1];bl+=w*tex[i+2];
   }
   const j=pix*4;if(alpha>0){dst[j]=Math.round(r/alpha);dst[j+1]=Math.round(g/alpha);dst[j+2]=Math.round(bl/alpha);dst[j+3]=Math.round(alpha);}
  }
 }
 lctx.putImageData(out,0,0);ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(layer,0,0);ctx.restore();
}
'''
s=s.replace('function drawSkeleton(ctx, loaded, skeleton) {',code+'\nfunction drawSkeleton(ctx, loaded, skeleton) {')
old='const p = m.positions, uv = m.uvs, idx = m.indices;'
assert old in s;s=s.replace(old,"if (m.slotName === 'body' && !(m.count === 6 && isQuad(m.indices))) { drawSharedMeshOnce(ctx,img,m); continue; }\n    "+old)
(H/'renderer-r3-library.mjs').write_text(s,encoding='utf-8',newline='\n')
(H/'r3/render-adapter.json').write_text(json.dumps({'base':'renderer-library.mjs, output-local copy of installed MCP bundle','base_md5':hashlib.md5((H/'renderer-library.mjs').read_bytes()).hexdigest(),'adapter_md5':hashlib.md5((H/'renderer-r3-library.mjs').read_bytes()).hexdigest(),'change':'body mesh only: pixel-center barycentric UV lookup, premultiplied bilinear texture sampling, one pixel owner, one source-over body draw','no_change':['official Spine4.2 pose calculation','all other slots','source images','fixed camera','premultiplied4x box downsample'],'warning':'Stock MCP triangle-clip preview still shows seams; use this render adapter for faithful shared-mesh single-pass preview. No stock-MCP byte-equivalence claim for the body.'},indent=2)+'\n',encoding='utf-8',newline='\n')
print('Prepared local single-pass body mesh renderer')

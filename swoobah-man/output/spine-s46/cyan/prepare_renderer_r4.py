"""R4: stock alpha coverage on a narrow OUTER body boundary only.
Inputs are immutable R3 renderer and unchanged rig. RGB and alpha in the interior remain R3.
The band is3devicepixels at the fixed600x560/4xdelivery render contract.
"""
from pathlib import Path
import json,hashlib
H=Path(__file__).resolve().parent
source=H/'r3/archive/renderer-r3-library.mjs';s=source.read_text(encoding='utf-8')
s=s.replace('slotName: slot.data.name };','slotName: slot.data.name, hasHemLayer: !!skeleton.findSlot("bottom-wave") };')
needle=' lctx.putImageData(out,0,0);ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(layer,0,0);ctx.restore();'
assert s.count(needle)==1
code=r'''
 // Match installed MCP OUTER alpha coverage, including triangle-clip AA where it
 // crosses the art outline. Never copy stock alpha holes in the body interior.
 const stock=createCanvas(width,height),sc=stock.getContext('2d');
 sc.setTransform(tr.a,tr.b,tr.c,tr.d,tr.e,tr.f);
 for(let j=0;j<m.count;j+=3){const a=idx[j],b=idx[j+1],c=idx[j+2];
  drawTriangle(sc,img,p[a*2],p[a*2+1],uv[a*2],uv[a*2+1],p[b*2],p[b*2+1],uv[b*2],uv[b*2+1],p[c*2],p[c*2+1],uv[c*2],uv[c*2+1]);
 }
 const coverage=sc.getImageData(0,0,width,height).data,dist=new Uint16Array(width*height),INF=65500;
 for(let i=0;i<dist.length;i++)dist[i]=dst[i*4+3]>=128?INF:0;
 // Exact chessboard distance transform. Only the boundary band is changed.
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=y*width+x;if(!dist[i])continue;let d=dist[i];
  if(x)d=Math.min(d,dist[i-1]+1);if(y){d=Math.min(d,dist[i-width]+1);if(x)d=Math.min(d,dist[i-width-1]+1);if(x+1<width)d=Math.min(d,dist[i-width+1]+1);}dist[i]=d;
 }
 for(let y=height-1;y>=0;y--)for(let x=width-1;x>=0;x--){const i=y*width+x;if(!dist[i])continue;let d=dist[i];
  if(x+1<width)d=Math.min(d,dist[i+1]+1);if(y+1<height){d=Math.min(d,dist[i+width]+1);if(x)d=Math.min(d,dist[i+width-1]+1);if(x+1<width)d=Math.min(d,dist[i+width+1]+1);}dist[i]=d;
 }
 // The body texture's bottom is an INTERNAL layer cut underneath the hem,
 // not an outer silhouette. Preserve R3 coverage across that join as well.
 let cutY=-Infinity;
 if(m.hasHemLayer)for(let j=0;j<uv.length;j+=2)if(uv[j+1]>=.9999)cutY=Math.max(cutY,tr.b*p[j]+tr.d*p[j+1]+tr.f);
 for(let i=0;i<dist.length;i++)if(dist[i]<=3 && Math.abs(Math.floor(i/width)+.5-cutY)>3){const j=i*4;
  // RGB remains from the single-pass sample, except newly covered outer pixels.
  if(dst[j+3]===0&&coverage[j+3]>0){dst[j]=coverage[j];dst[j+1]=coverage[j+1];dst[j+2]=coverage[j+2];}
  dst[j+3]=coverage[j+3];
 }
'''
s=s.replace(needle,code+needle)
(H/'renderer-r4-library.mjs').write_text(s,encoding='utf-8',newline='\n')
server=s.replace('export { loadSkeleton, pose, drawSkeleton, createCanvas, renderFrame };','var transport = new StdioServerTransport();\nawait server.connect(transport);\nconsole.error("[spine-mcp-r4 outer-coverage] ready");')
(H/'renderer-r4-server.mjs').write_text(server,encoding='utf-8',newline='\n')
(H/'r4/renderer-change.json').write_text(json.dumps({'source':str(source),'source_md5':hashlib.md5(source.read_bytes()).hexdigest(),'output_md5':hashlib.md5((H/'renderer-r4-library.mjs').read_bytes()).hexdigest(),'scope':'Only outeralpha coverage in3hi-pixel chessboard band of single-pass bodyalpha128 contour. No deformation, UV, image, timeline or interior RGB/alpha changes.','alpha_rule':'Compute actual stock pertriangle clip-and-source-over coverage on a scratch canvas. Replace boundaryalpha only; stock interiorclipholes never copied.','contract':'600x560 fixedcamera/scale5 ->150x140 premultiplied4xBOX','evidence':'coverage-prediction.json prices0..5pixel bands;3 reaches0predicted discrepancies withnochangesdeeperthan3.'},indent=2)+'\n',encoding='utf-8',newline='\n')
print('Prepared R4 boundary-only coverage adapter; rig untouched')

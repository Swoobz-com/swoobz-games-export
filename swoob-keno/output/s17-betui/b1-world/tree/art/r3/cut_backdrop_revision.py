"""Backdrop-only cut/register/grade. Native masters and KEEP classes untouched."""
import sys,json
from pathlib import Path
sys.dont_write_bytecode=True
import numpy as np,cv2
from PIL import Image,ImageFilter,ImageDraw
R=Path(__file__).resolve().parent
V=R/'backdrop/revision-20260919'
sys.path.insert(0,str(R))
import geom as G
LIVE=json.loads((V/'live-geometry.json').read_text())
LUMA=np.array([.2126,.7152,.0722],np.float32)
def rgb(im): return np.asarray(im.convert('RGB')).astype(np.float32)
def lum(a): return a@LUMA
def load(n): return Image.open(V/n).convert('RGB')
def rectmask(shape,box):
 m=np.zeros(shape[:2],bool);x,y,z,t=map(int,box);m[y:t,x:z]=1;return m
def stats(a): return {n:round(float(f(a)),4) for n,f in [('mean',np.mean),('max',np.max),('std',np.std)]}
def relative(a):
 s=np.asarray(a)/255.;return np.where(s<=.04045,s/12.92,((s+.055)/1.055)**2.4)@LUMA

def cover(im,view,out):
 w,h=im.size;vw,vh=view;scale=max(vw/w,vh/h);ww=vw/scale;hh=vh/scale
 ox=(w-ww)/2;oy=(h-hh)/2
 im=im.transform(out,Image.Transform.EXTENT,(ox,oy,ox+ww,oy+hh),Image.Resampling.BICUBIC)
 return im,{'source_size':[w,h],'view':view,'source_crop':[ox,oy,ww,hh],'offset':[ox,oy],'zoom':1.,'source_to_view_scale':scale,'source_to_shipped_scale':[out[0]/ww,out[1]/hh],'shipped':out}

def warm_cut(im,roi):
 w,h=im.size;sx=w/1440;sy=h/804
 box=tuple(int(round(v*(sx if i%2==0 else sy))) for i,v in enumerate(roi))
 piece=im.crop(box);a=rgb(piece)
 warm=(a[...,0]>.90*a[...,1])&(a[...,0]>1.04*a[...,2])
 warm=cv2.morphologyEx(warm.astype('uint8'),cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
 n,lab,st,_=cv2.connectedComponentsWithStats(warm,8)
 mask=(lab==max(range(1,n),key=lambda i:st[i,4])).astype('uint8')*255
 contours,_=cv2.findContours(mask,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
 cv2.drawContours(mask,contours,-1,255,cv2.FILLED)
 ys,xs=np.where(mask>0);tight=(int(xs.min()),int(ys.min()),int(xs.max()+1),int(ys.max()+1))
 rgba=Image.fromarray(np.dstack([a.astype('uint8'),mask]),'RGBA').crop(tight)
 return rgba,{'raw_roi':box,'tight_within_roi':tight}

def paste_shadow(base,piece,box,scale):
 dest=tuple(int(round(q*scale)) for q in box);x0,y0,x1,y1=dest
 p=piece.resize((x1-x0,y1-y0),Image.Resampling.LANCZOS)
 shadow=Image.new('RGBA',base.size,(0,0,0,0))
 sh=Image.new('RGBA',p.size,(10,40,48,0));sh.putalpha(p.getchannel('A').point(lambda x:int(x*.28)))
 shadow.alpha_composite(sh,(x0-int(5*scale),y0+int(6*scale)))
 shadow=shadow.filter(ImageFilter.GaussianBlur(4*scale));base.alpha_composite(shadow);base.alpha_composite(p,(x0,y0))
 return dest

def wood_alpha(piece):
 a=rgb(piece);m=((a[...,0]>a[...,1]*1.055)&(a[...,1]>a[...,2]*1.12)).astype('uint8')*255
 m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
 contours,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
 m[:]=0
 for c in contours:
  if cv2.contourArea(c)>100: cv2.drawContours(m,[c],-1,255,cv2.FILLED)
 piece.putalpha(Image.fromarray(m).filter(ImageFilter.GaussianBlur(.65)))
 return piece

def save_wood_matte(piece,raft,out,scale,key):
 m=Image.new('L',out,0);x,y,z,t=[round(q*scale) for q in raft]
 m.paste(piece.getchannel('A').resize((z-x,t-y),Image.Resampling.LANCZOS),(x,y));m.save(V/(key+'-raft-matte.png'))

def desktop():
 view=(1440,900);out=(2880,1800);scale=2.
 src=load('desktop-native.png');base,meta=cover(src,view,out)
 small=np.array(base.resize(view,Image.Resampling.LANCZOS));rm=np.zeros((900,1440),np.uint8)
 rois=[(535,53,916,416),(350,38,536,281),(915,38,1100,281),(340,647,579,900),(893,647,1100,900)]
 for x,y,z,t in rois: rm[y:t,x:z]=255
 repaired=cv2.inpaint(cv2.resize(small,(720,450)),cv2.resize(rm,(720,450),interpolation=cv2.INTER_NEAREST),8,cv2.INPAINT_TELEA)
 repaired=Image.fromarray(repaired).resize(out,Image.Resampling.BICUBIC)
 mask=Image.fromarray(rm).resize(out,Image.Resampling.NEAREST).filter(ImageFilter.GaussianBlur(10))
 base=Image.composite(repaired,base,mask).convert('RGBA')
 b=LIVE['desktop']['board'];c=LIVE['desktop']['cells'][0];cw=c[2]-c[0];ch=c[3]-c[1]
 raft=[round(b[0]-cw/2),round(b[1]-ch/2),round(b[2]+cw/2),round(b[3]+ch/2)]
 woodsrc=load('desktop-B-native.png');ww,hh=woodsrc.size
 wb=[round(340/1440*ww),round(161/804*hh),round(1098/1440*ww),round(643/804*hh)]
 wood=wood_alpha(woodsrc.crop(wb).convert('RGBA'));save_wood_matte(wood,raft,out,scale,'desktop')
 paste_shadow(base,wood,raft,scale)
 positions={'tl':[468,8,538,78],'tr':[882,8,952,78],'bl':[466,545,562,643],'br':[870,545,966,643]}
 src_rois={'tl':(406,49,534,181),'tr':(907,49,1037,181),'bl':(402,610,541,762),'br':(904,610,1039,762)}
 guns={}
 for k in positions:
  piece,pm=warm_cut(src,src_rois[k]);paste_shadow(base,piece,positions[k],scale)
  guns[k]={'view_bbox':positions[k],**pm}
 meta.update(raft_view=raft,raft_source=wb,raft_source_file='desktop-B-native.png',guns=guns,repair_rois_view=rois,repair_resolution=[720,450],repair='Telea inpaint within old generated raft/bastion rectangles; repair blended into original harbour; timber and generated cannons cut and registered separately; source shadows replaced by soft silhouette shadows',procedural_registration=True)
 return base.convert('RGB'),meta

def phone():
 view=(1082,2402);out=(1623,3603);src=load('phone-native.png');a=rgb(src);h,w=a.shape[:2]
 left=np.median(a[:,5:70],axis=1);right=np.median(a[:,w-70:w-5],axis=1)
 blend=np.linspace(0,1,w,dtype=np.float32)[None,:,None]
 water=left[:,None,:]*(1-blend)+right[:,None,:]*blend
 mask=Image.new('L',(w,h),0);d=ImageDraw.Draw(mask);d.rectangle((120,220,w-100,3950),fill=255);mask=mask.filter(ImageFilter.GaussianBlur(40))
 clean=Image.composite(Image.fromarray(np.uint8(np.clip(water,0,255))),src,mask)
 base,meta=cover(clean,view,out);base=base.convert('RGBA')
 raft=[40,137,1042,1715];wb=[254,278,2831,3618];wood=wood_alpha(src.crop(wb).convert('RGBA'));save_wood_matte(wood,raft,out,1.5,'phone')
 paste_shadow(base,wood,raft,1.5)
 native_guns={'left':[730,4120,1270,4970],'right':[1830,4120,2390,4970]}
 ox,oy=meta['offset'];s=meta['source_to_view_scale']
 guns={k:{'raw_roi':b,'view_bbox':[(b[0]-ox)*s,(b[1]-oy)*s,(b[2]-ox)*s,(b[3]-oy)*s]} for k,b in native_guns.items()}
 meta.update(raft_view=raft,raft_source=wb,raft_source_file='phone-native.png',guns=guns,repair='Old raft and shadow replaced by same-row water interpolated from native far side margins, feather40 source px; timber registered to requested envelope',procedural_registration=True)
 return base.convert('RGB'),meta

def grade(im,meta):
 a=rgb(im);sc=im.width/meta['view'][0];box=[round(q*sc) for q in meta['raft_view']];mask=rectmask(a.shape,box);l=lum(a)
 key='desktop' if meta['view'][0]==1440 else 'phone'
 matte=np.array(Image.open(V/(key+'-raft-matte.png'))).astype(np.float32)/255
 woodfactor=109/l[matte>.98].mean()
 outerfactor=130/l[~mask].mean()
 gain=matte*woodfactor+(1-matte)*outerfactor
 a*=gain[...,None]
 graded=lum(a);shoulder=np.ones(graded.shape,np.float32);shoulder[mask]=np.minimum(1,157.5/np.maximum(graded[mask],1e-6))
 a*=shoulder[...,None]
 meta['highlight_shoulder']='RGB-ratio-preserving local multiply only where graded raft exceeds L157.5; no per-channel gamma'
 meta['highlight_shoulder_pixels']=int((shoulder<1).sum())
 im=Image.fromarray(np.uint8(np.clip(np.rint(a),0,255)))
 meta.update(raft_shipped=box,rgb_multiply_raft=float(woodfactor),rgb_multiply_outer=float(outerfactor),ungraded_raft=stats(l[mask]),ungraded_outer=stats(l[~mask]))
 return im

def measure(im,meta,key):
 a=rgb(im);l=lum(a);mask=rectmask(a.shape,meta['raft_shipped']);b=l[mask];outer=l[~mask];rel=relative(a);face=np.array([27,32,40]);faceRel=relative(face)
 contrast=(np.maximum(rel[mask],faceRel)+.05)/(np.minimum(rel[mask],faceRel)+.05)
 r={'layer':'shipped opaque backdrop, no UI','luma_definition':'BT.709 encoded RGB, 0..255; contrast uses WCAG sRGB linearisation','source':'spec section7 amended + user 2026-09-19','raft_window_shipped':meta['raft_shipped'],'raft_window_view':meta['raft_view'],'raft_pixels':int(mask.sum()),'raft':stats(b),'outer':stats(outer),'whole':stats(l),'pixels_over160_in_raft':int((b>160).sum()),'cell_face_rgb':face.tolist(),'cell_vs_raft_wcag':{'min':round(float(contrast.min()),4),'mean':round(float(contrast.mean()),4),'max':round(float(contrast.max()),4),'percent_pixels_at_least4_5':round(float((contrast>=4.5).mean()*100),4)},'gates':{}}
 for name,ok in [('raft_mean_80_115',80<=b.mean()<=115),('raft_max_le160',b.max()<=160),('raft_std_le28',b.std()<=28),('raft_no_pixels_gt160',(b>160).sum()==0),('outer_mean100_150',100<=outer.mean()<=150),('cell_timber_contrast_ge4_5',contrast.min()>=4.5)]:r['gates'][name]='PASS' if ok else 'FAIL'
 if key=='phone':r['gates']['whole_std_ge20']='PASS' if l.std()>=20 else 'FAIL'
 overlay=Image.open(V/(key+'-live-overlay.png')).convert('RGBA');ov=np.array(overlay);alpha=ov[...,3]/255
 r['chrome_capture']={'method':'Fresh live DOM, page ground removed only; not threshold-derived screenshot alpha','size':overlay.size,'transparent_fraction':float((alpha==0).mean())}
 guns={}
 for n,g in meta['guns'].items():
  bb=g['view_bbox'];x,y,z,t=[round(q) for q in bb];a0=alpha[max(0,y):min(t,alpha.shape[0]),max(0,x):min(z,alpha.shape[1])]
  guns[n]={'bbox_in_view':bb,'visible_fraction_bbox_under_live_chrome':round(float((1-a0).mean()),4),'inside_required_column_or_bottom':bool(380<=bb[0] and bb[2]<=1060) if key=='desktop' else bool(bb[1]>=.714*meta['view'][1] and bb[3]<=meta['view'][1])}
 r['guns']=guns;r['gates']['cannon_column' if key=='desktop' else 'cannons_bottom28_6']='PASS' if all(g['inside_required_column_or_bottom'] for g in guns.values()) else 'FAIL'
 r['gates']['cannons_visible_in_live_composite']='FAIL' if any(g['visible_fraction_bbox_under_live_chrome']<.9 for g in guns.values()) else 'PASS'
 v=im.resize(meta['view'],Image.Resampling.LANCZOS);vl=lum(rgb(v));x,y,z,t=meta['raft_view'];patch=vl[y+5:t-5,x+5:z-5];hp=patch-cv2.GaussianBlur(patch,(0,0),1.0)
 r['plank_frequency']={'window_view':[x+5,y+5,z-5,t-5],'highpass_rms_L_at_view_pixels':round(float(np.sqrt(np.mean(hp**2))),4),'threshold':'No numeric threshold specified; visual check mandatory; not an invented pass gate'}
 live=np.array(Image.open(V/(key+'-live-original.png')).convert('RGB'));dpr=LIVE[key]['dpr'];cs=[]
 for cb in LIVE[key]['cells']:
  x,y,z,t=[int(round(q*dpr)) for q in cb];cell=live[y+4:t-4,x+4:z-4];ll=lum(cell.astype(float));glyph=cell[ll>110];facepx=cell[(ll>=20)&(ll<50)]
  if len(glyph) and len(facepx):
   fg=np.percentile(relative(glyph),90);bg=np.median(relative(facepx));cs.append(float((fg+.05)/(bg+.05)))
 r['live_number_to_cell_contrast']={'layer':'Live unpicked glyph against own face, NOT backdrop contrast','worst_cell_p90_glyph_vs_median_face':round(min(cs),4),'cells_measured':len(cs),'gate_ge4_5':'PASS' if min(cs)>=4.5 else 'FAIL'}
 return r

def composites(key,im,meta):
 base=im.resize(meta['view'],Image.Resampling.LANCZOS).convert('RGBA')
 for suffix in ['live-overlay','transparent-board-overlay']:
  ov=Image.open(V/(key+'-'+suffix+'.png')).convert('RGBA');comp=Image.alpha_composite(base,ov);comp.convert('RGB').save(V/(key+'-'+suffix.replace('overlay','composite')+'.png'))

def main():
 results={};transforms={}
 for key,fn in [('desktop',desktop),('phone',phone)]:
  im,meta=fn();im=grade(im,meta);im.save(R/'backdrop'/f'{key}.png');transforms[key]=meta
  results[key]=measure(Image.open(R/'backdrop'/f'{key}.png'),meta,key);composites(key,im,meta)
  prev=im.copy();prev.thumbnail((1440,1440));prev.save(V/(key+'-shipped-preview.png'))
 (V/'numbers.json').write_text(json.dumps(results,indent=2));(V/'transforms.json').write_text(json.dumps(transforms,indent=2))
 print(json.dumps({k:{'raft':v['raft'],'outer':v['outer'],'whole':v['whole'],'gates':v['gates'],'contrast':v['cell_vs_raft_wcag'],'glyph':v['live_number_to_cell_contrast'],'guns':v['guns']} for k,v in results.items()},indent=2))
if __name__=='__main__': main()

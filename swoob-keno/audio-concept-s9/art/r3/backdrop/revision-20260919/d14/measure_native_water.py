"""Independent file-based measurements and live-rectangle placement proof."""
from pathlib import Path
import json,hashlib
import cv2
import numpy as np
from scipy.ndimage import distance_transform_edt
from PIL import Image,ImageDraw,ImageFont
D=Path(__file__).resolve().parent;R=D.parents[2]
old=np.array(Image.open(D/'desktop-proof-native.png').convert('RGB'))
a=np.array(Image.open(D/'desktop-proof-native-water.png').convert('RGB'))
m=np.array(Image.open(D/'desktop-proof-native-water-mask.png'))>0
labels=np.array(Image.open(D/'desktop-proof-native-water-labels.png'))
inside_dist=distance_transform_edt(m)
outside_dist,nearest=distance_transform_edt(~m,return_indices=True)
inner=m&(inside_dist<=8);outer=(~m)&(outside_dist<=8)
nearlabels=labels[nearest[0],nearest[1]]

def circle(h):
    rad=np.radians(h)
    return float(np.degrees(np.arctan2(np.sin(rad).mean(),np.cos(rad).mean()))%360)
def hd(x,y):return float(abs((x-y+180)%360-180))
def warm(ar):
    r,g,b=ar.astype(np.float32).transpose(2,0,1)
    return (r>1.055*g)&(g>1.12*b)
def maxcc(mask):
    n,l,st,c=cv2.connectedComponentsWithStats(mask.astype('uint8'))
    return int(st[1:,4].max()) if n>1 else 0

def instrument(ar):
    hsv=cv2.cvtColor(ar.astype('float32')/255,cv2.COLOR_RGB2HSV)
    lum=ar.astype(float)@np.array([.2126,.7152,.0722])
    rows=[]
    for k in range(1,49):
        ii=inner&(labels==k);oo=outer&(nearlabels==k)
        assert ii.any() and oo.any()
        hi=circle(hsv[ii,0]);ho=circle(hsv[oo,0]);li=float(lum[ii].mean());lo=float(lum[oo].mean())
        rows.append({'raft_id':k,'inner_n':int(ii.sum()),'outer_n':int(oo.sum()),'inner_h_deg':hi,'outer_h_deg':ho,'abs_dH_deg':hd(hi,ho),'inner_L_255':li,'outer_L_255':lo,'abs_dL_255':abs(li-lo),'inner_sat':float(hsv[ii,1].mean()),'outer_sat':float(hsv[oo,1].mean())})
    hp=lum-cv2.GaussianBlur(lum,(0,0),3)
    ei=float(np.mean(hp[m]**2));eo=float(np.mean(hp[outer]**2))
    return {'regions':rows,'mean_abs_dH_deg':float(np.mean([q['abs_dH_deg'] for q in rows])),'max_abs_dH_deg':max(q['abs_dH_deg'] for q in rows),'mean_abs_dL_255':float(np.mean([q['abs_dL_255'] for q in rows])),'max_abs_dL_255':max(q['abs_dL_255'] for q in rows),'highpass_inside_mean_square':ei,'highpass_outside_mean_square':eo,'highpass_ratio':ei/eo,'wood_in_mask':int((warm(ar)&m).sum()),'largest_connected_wood_px':maxcc(warm(ar)&m),'mask_L':float(lum[m].mean()),'mask_hue_deg':circle(hsv[m,0]),'mask_sat':float(hsv[m,1].mean())}

before=instrument(old);after=instrument(a)
g=json.loads((R/'live-rects.json').read_text())['viewports']['desktop-1440x900']
# Exact plateotty mapping: 2752x1536 ->1440x804 +48 px reflected water top/bottom.
def to_desktop(ar):
    s=np.array(Image.fromarray(ar).resize((1440,804),Image.Resampling.LANCZOS))
    return Image.fromarray(np.pad(s,((48,48),(0,0),(0,0)),mode='reflect')).convert('RGBA')
base=to_desktop(a);baseold=to_desktop(old)
sprite=Image.open(R/'deck/raft_cell.png').convert('RGBA')
overlay=Image.new('RGBA',(1440,900));allcells=np.zeros((900,1440),bool)
font=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',22)
for c in g['cells']:
    x=round(c['x']);y=round(c['y']);cw=round(c['right'])-x;ch=round(c['height'])
    allcells[y:y+ch,x:x+cw]=True
    im=sprite.resize((cw,round(sprite.height*cw/sprite.width)),Image.Resampling.LANCZOS)
    ry=round(c['y']+c['height']-im.height-3)
    overlay.alpha_composite(im,(x,ry))
    ImageDraw.Draw(overlay).text((c['x']+c['width']/2,ry+im.height*.49),str(c['number']),font=font,anchor='mm',fill=(243,230,200,255))
proof=Image.alpha_composite(base,overlay).convert('RGB')
proof.save(D/'desktop-proof-water-composite.png')
base.convert('RGB').save(D/'desktop-proof-water-preview.png')
oldzone=np.zeros((900,1440),bool);oldzone[350:713,330:1110]=True
cov=np.array(overlay)[:,:,3]/255
oldwarm=warm(np.array(baseold)[:,:,:3])&oldzone
newwarm=warm(np.array(base)[:,:,:3])&oldzone
x0,x1=int(np.floor(330*2752/1440)),int(np.ceil(1110*2752/1440))
y0,y1=int(np.floor((350-48)*1536/804)),int(np.ceil((713-48)*1536/804))
roi=np.zeros(m.shape,bool);roi[y0:y1,x0:x1]=True
# Literal live board rectangle also intersects both intact ships at the top.
bd=g['board'];bx0=int(np.floor(bd['x']*2752/1440));bx1=int(np.ceil(bd['right']*2752/1440));by0=int(np.floor((bd['y']-48)*1536/804));by1=int(np.ceil((bd['bottom']-48)*1536/804))
live=np.zeros(m.shape,bool);live[by0:by1,bx0:bx1]=True
Image.fromarray(a[by0:by1,bx0:bx1]).save(D/'desktop-proof-native-water-full-board-crop.png')
wood_native=int((warm(a)&roi).sum());wood_live=int((warm(a)&live).sum())
nums={
 'source':'User dispatch 2026-09-20; live-rects.json; mapping from deck/build_pick_proof.py',
 'method':'48 hue components, convex outer contours; 12px ellipse dilation +18px downward contact shadow. Native 256x208 water donor patches,64px weighted overlaps,seed20260920; patch-mean normalization,1.30x donor detail gain; native Poisson colour correction red-black SOR omega1.91,residual<.002. No resampling,Telea,NS or generation.',
 'image_spend_usd':0,'fal_calls':0,
 'source_sha256':hashlib.sha256((D/'desktop-proof-native.png').read_bytes()).hexdigest(),
 'output_sha256':hashlib.sha256((D/'desktop-proof-native-water.png').read_bytes()).hexdigest(),
 'size':list(Image.open(D/'desktop-proof-native-water.png').size),
 'png_signature':(D/'desktop-proof-native-water.png').read_bytes()[:8].hex(),
 'mask_px':int(m.sum()),'segmented_rafts':48,
 'outside_mask_differing_px':int(np.count_nonzero(np.any(a!=old,axis=2)&~m)),
 'ring_width_native_px':8,
 'luminance_definition':'Yprime=.2126R+.7152G+.0722B, sRGB code 0..255; not CIELAB L or linear luminance',
 'hue_definition':'Circular HSV hue; mean absolute difference of paired region inner/outer8px circular means across48 raft regions',
 'highpass_definition':'Mean squared (Yprime-Gaussian(Yprime,sigma3)) in mask / outside8px water ring',
 'wood_proxy_definition':'R>1.055G AND G>1.12B; colour proxy, not semantic segmentation',
 'before':before,'after':after,
 'raft_region_native_xyxy':[x0,y0,x1,y1],
 'wood_raft_region_before':int((warm(old)&roi).sum()),'wood_raft_region_after':wood_native,
 'full_live_board_native_xyxy':[bx0,by0,bx1,by1],
 'wood_full_live_board_after':wood_live,
 'wood_full_live_board_outside_mask':int((warm(a)&live&~m).sum()),
 'visible_oldraft_proxy_at1440_before':int((oldwarm&(cov<.95)).sum()),
 'visible_oldraft_proxy_at1440_after':int((newwarm&(cov<.95)).sum()),
 'gutter_oldraft_proxy_at1440_after':int((newwarm&(cov<.95)&~allcells).sum()),
 'composite_cells':40,'composite_size':[1440,900],
 'independent_visual_qa':'not performed; maker opens native crop and placement composite'
}
nums['gates']={
 'native_dimensions_png':{'pass':nums['size']==[2752,1536] and nums['png_signature']=='89504e470d0a1a0a','value':'2752x1536 PNG'},
 'outside_mask':{'pass':nums['outside_mask_differing_px']==0,'value':nums['outside_mask_differing_px'],'threshold':'=0px'},
 'hue_continuity':{'pass':after['mean_abs_dH_deg']<4,'value':after['mean_abs_dH_deg'],'threshold':'<4deg'},
 'luminance_continuity':{'pass':after['mean_abs_dL_255']<6,'value':after['mean_abs_dL_255'],'threshold':'<6/255'},
 'highpass_energy':{'pass':(1/1.5)<=after['highpass_ratio']<=1.5,'value':after['highpass_ratio'],'threshold':'[0.667,1.5]x; numeric proxy does not prove absence of seams'},
 'wood_oldraft_region':{'pass':wood_native<500,'value':wood_native,'threshold':'<500px; prior plateotty census mapped to native'},
 'wood_full_live_board_literal':{'pass':wood_live<500,'value':wood_live,'threshold':'<500px; includes preserved ships outside raft mask'},
 'visible_oldraft_proxy':{'pass':nums['visible_oldraft_proxy_at1440_after']==0,'value':nums['visible_oldraft_proxy_at1440_after'],'threshold':'0px at1440x900 under new sprites'}
}
(D/'desktop-proof-native-water-numbers.json').write_text(json.dumps(nums,indent=2))
canvas=Image.new('RGB',(1440,1658),'#12161c');draw=ImageDraw.Draw(canvas)
font2=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',20)
for ar,x,title in [(old,0,'BEFORE:48 baked rafts'),(a,720,'AFTER:native local water repair')]:
    draw.text((x+12,10),title,fill='white',font=font2)
    canvas.paste(Image.fromarray(ar).resize((720,402),Image.Resampling.LANCZOS),(x,38))
draw.text((12,450),'Native board crop shown smaller here; open board-crop PNG for 1:1 pixels',fill='white',font=font2)
crop=Image.open(D/'desktop-proof-native-water-board-crop.png');canvas.paste(crop.resize((1440,697),Image.Resampling.LANCZOS),(0,482))
draw.text((12,1190),'40 current raft sprites at measured live positions (static placement proof)',fill='white',font=font2)
canvas.paste(proof.resize((688,430),Image.Resampling.LANCZOS),(376,1224))
canvas.save(D/'desktop-proof-native-water-montage.png')
for name,v in nums['gates'].items():print(name,v['value'],'PASS' if v['pass'] else 'FAIL')
print('before/after largest wood component:',before['largest_connected_wood_px'],after['largest_connected_wood_px'])
print('mean region hue BEFORE/AFTER:',before['mean_abs_dH_deg'],after['mean_abs_dH_deg'])
print('mean region luminance BEFORE/AFTER:',before['mean_abs_dL_255'],after['mean_abs_dL_255'])

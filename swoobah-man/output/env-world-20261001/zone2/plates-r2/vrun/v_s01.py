# verotty independent re-measure: S01 rebuild (A1), halo (A2), ghost at extreme poses (A3), location (A6)
import numpy as np, json, cv2
from PIL import Image
from skimage.color import rgb2lab
W='C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
OUT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone2/plates-r2/vrun/'
plate=np.array(Image.open(W+'characterpacman/board-plate-XL.png').convert('RGB')).astype(np.float64)
S=np.array(Image.open(W+'assets/env-world/zone2/layers/S01.png')).astype(np.float64)
U=np.array(Image.open(W+'assets/env-world/zone2/clean/S01-under.png')).astype(np.float64)
SX,SY,UX,UY=1701,290,1701,290; PIV=(1717.2,302.3)
R={}
def over(dst,src,x,y):
    h,w=src.shape[:2]; a=src[...,3:4]/255.
    d=dst[y:y+h,x:x+w]; dst[y:y+h,x:x+w]=src[...,:3]*a+d*(1-a); return dst
LV=lambda im: (im[...,0]>150)&(im[...,1]<120)
# ---- A1 rebuild
reb=over(over(plate.copy(),U,UX,UY),S,SX,SY)
d=np.abs(np.round(reb)-plate).max(-1)
R['A1']={'whole_plate_px_diff_gt0':int((d>0).sum()),'max_level':float(d.max()),'mean_level_in_layer_box':float(d[SY:SY+25,SX:SX+32].mean()),
 'mean_level_in_under_box':float(d[UY:UY+25,UX:UX+32].mean()),'px_gt1':int((d>1).sum())}
R['alpha']={'S01_a255':int((S[...,3]==255).sum()),'S01_partial':int(((S[...,3]>0)&(S[...,3]<255)).sum()),'S01_a0':int((S[...,3]==0).sum()),
 'U_a255':int((U[...,3]==255).sum()),'U_partial':int(((U[...,3]>0)&(U[...,3]<255)).sum()),'U_a0':int((U[...,3]==0).sum())}
pc=plate[SY:SY+25,SX:SX+32]; m=S[...,3]>0
R['A1']['S01_rgb_vs_plate_where_a>0_maxabs']=float(np.abs(S[...,:3][m]-pc[m]).max())
# ---- A6 location
crop=plate[230:340,1660:1800]; L=rgb2lab(crop/255.)[...,0]; body=~LV(crop)
def boxstat(x0,y0,x1,y1):
    b=body[y0-230:y1-230,x0-1660:x1-1660]; l=L[y0-230:y1-230,x0-1660:x1-1660]
    return {'nonlava_px':int(b.sum()),'frac':round(float(b.mean()),3),'meanL':round(float(l.mean()),2)}
R['A6']={'claimed_1703_292_1731_313':boxstat(1703,292,1731,313),'inventory_1738_252_1766_273':boxstat(1738,252,1766,273)}
sa=S[...,3]==255; ys,xs=np.nonzero(sa); R['A6']['S01_opaque_bbox_plate']=[int(xs.min()+SX),int(ys.min()+SY),int(xs.max()+SX+1),int(ys.max()+SY+1)]
nl=sa&~LV(S); ys,xs=np.nonzero(nl)
R['A6']['S01_nonlava_body_bbox_plate']=[int(xs.min()+SX),int(ys.min()+SY),int(xs.max()+SX+1),int(ys.max()+SY+1)]
R['A6']['S01_nonlava_body_px']=int(nl.sum())
cl=np.kron(crop,np.ones((4,4,1))).astype(np.uint8).copy()
for (x0,y0,x1,y1,c) in ((1703,292,1731,313,(0,255,0)),(1738,252,1766,273,(0,128,255))):
    cv2.rectangle(cl,((x0-1660)*4,(y0-230)*4),((x1-1660)*4,(y1-230)*4),c,1)
Image.fromarray(cl).save(OUT+'A6_location_plate_4x.png')
# ---- A2 halo
fr=(S[...,3]>0)&(S[...,3]<255)
for nm,g in (('light',235.),('dark',16.)):
    c=S[...,:3]*(S[...,3:4]/255.)+g*(1-S[...,3:4]/255.)
    Image.fromarray(np.kron(c,np.ones((4,4,1))).clip(0,255).astype(np.uint8)).save(OUT+f'A2_S01_on_{nm}_4x.png')
fc=S[...,:3][fr]/255.
dist,idx=cv2.distanceTransformWithLabels((S[...,3]<255).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
oy,ox=np.nonzero(S[...,3]==255); lut=np.zeros((idx.max()+1,2),int); lut[idx[S[...,3]==255]]=np.stack([oy,ox],1)
fy,fx=np.nonzero(fr); nn=lut[idx[fy,fx]]
diff=np.abs(S[fy,fx,:3]-S[nn[:,0],nn[:,1],:3]).max(-1)
fl=rgb2lab((S[fy,fx,:3]/255.)[None])[0]; nl_=rgb2lab((S[nn[:,0],nn[:,1],:3]/255.)[None])[0]
R['A2']={'fringe_px':int(fr.sum()),'fringe_vs_nearest_opaque_rgb_p95':float(np.percentile(diff,95)),'max':float(diff.max()),
 'fringe_dL_vs_nearest_opaque_mean':float(np.abs(fl[:,0]-nl_[:,0]).mean()),'dL_p95':float(np.percentile(np.abs(fl[:,0]-nl_[:,0]),95)),
 'fringe_mean_rgb':[round(float(v),3) for v in fc.mean(0)],'fringe_min_maxchannel':float((fc.max(1)).min()),
 'fringe_px_pale(all ch>0.6)':int((fc.min(1)>0.6).sum()),'fringe_px_dark(maxch<0.35)':int((fc.max(1)<0.35).sum()),
 'fringe_px_nonlava_colour':int((~LV(S[fy,fx][None]))[0].sum()),
 'fringe_vs_plate_maxabs_rgb':float(np.abs(S[fy,fx,:3]-pc[fy,fx]).max())}
# ---- A3 ghost
base=over(plate.copy(),U,UX,UY)
pm=S.copy(); pm[...,:3]*=pm[...,3:4]/255.; pm=pm.astype(np.float32)
def posed_at(img,dy,rt,ox,oy,sc):
    src=pm if sc==1 else cv2.resize(pm,(32*sc,25*sc),interpolation=cv2.INTER_LINEAR)
    M=cv2.getRotationMatrix2D(((PIV[0]-SX)*sc,(PIV[1]-SY)*sc),-rt,1.0); M[0,2]+=(SX-ox)*sc; M[1,2]+=(SY-oy+dy)*sc
    lay=cv2.warpAffine(src,M,(img.shape[1],img.shape[0]),flags=cv2.INTER_LINEAR).astype(np.float64)
    return lay[...,:3]+img*(1-lay[...,3:4]/255.), lay[...,3]/255.
th=np.linspace(0,2*np.pi,20001); f=np.sin(th)+0.18*np.sin(2*th+1)
eu=round(float(4*1.6*f.max()),2); ed=round(float(4*1.6*f.min()),2)
R['A3_engine_effective_dy_px']=[ed,eu]
poses=[(0,0),(-4,-6),(-4,6),(4,-6),(4,6),(ed,-6),(ed,6),(eu,-6),(eu,6)]
cx0,cy0,cx1,cy1=1660,255,1780,345
ua=np.zeros(plate.shape[:2],bool); ua[UY:UY+25,UX:UX+32]=U[...,3]>0
dil10=cv2.dilate(ua.astype(np.uint8),np.ones((21,21)))>0; dil3=cv2.dilate(ua.astype(np.uint8),np.ones((7,7)))>0; ring=dil10&~dil3
labB=rgb2lab(base[200:400,1450:1800]/255.)[...,0]; labP=rgb2lab(plate[200:400,1450:1800]/255.)[...,0]
uac=ua[200:400,1450:1800]; rgc=ring[200:400,1450:1800]; lvc=LV(plate[200:400,1450:1800])
st={'fill_meanL':float(labB[uac].mean()),'ring_meanL':float(labB[rgc].mean()),'fill_stdL':float(labB[uac].std()),'ring_stdL':float(labB[rgc].std())}
st['fill_minus_ring_dL']=st['fill_meanL']-st['ring_meanL']
vals=[];bvals=[]
bl=cv2.GaussianBlur(labP.astype(np.float32),(0,0),3); blB=cv2.GaussianBlur(labB.astype(np.float32),(0,0),3)
for ox in range(-250,60,10):
    for oy in range(-50,51,10):
        if abs(ox)<40 and abs(oy)<40: continue
        r2=np.roll(np.roll(uac,oy,0),ox,1); g2=np.roll(np.roll(rgc,oy,0),ox,1)
        if lvc[r2].mean()>0.97 and lvc[g2].mean()>0.9:
            vals.append(float(labP[r2].mean()-labP[g2].mean())); bvals.append(float(bl[r2].max()-bl[g2].mean()))
st['natural_n']=len(vals)
if vals:
    st['natural_dL_p5_p50_p95']=[round(float(np.percentile(vals,q)),2) for q in (5,50,95)]
    st['natural_blur3_peak_p50_p95_max']=[round(float(np.percentile(bvals,q)),2) for q in (50,95)]+[round(max(bvals),2)]
st['fill_blur3_peak_minus_ring']=float(blB[uac].max()-blB[rgc].mean())
yy,xx=np.unravel_index(np.argmax(np.where(uac,blB,-1)),blB.shape); st['fill_blur3_peak_at_plate']=[int(xx+1450),int(yy+200)]
R['A3']=st
def lbl(img,t):
    img=np.ascontiguousarray(img.clip(0,255).astype(np.uint8)); cv2.putText(img,t,(3,12),cv2.FONT_HERSHEY_SIMPLEX,0.4,(255,255,255),1); return img
crop1=base[cy0:cy1,cx0:cx1]; crop3=cv2.resize(crop1.astype(np.float32),None,fx=3,fy=3,interpolation=cv2.INTER_LINEAR).astype(np.float64)
t1=[];t3=[];ex={}
restA=np.zeros(crop1.shape[:2]); restA[SY-cy0:SY-cy0+25,SX-cx0:SX-cx0+32]=S[...,3]/255.
L1=rgb2lab(crop1/255.)[...,0]; ringL=st['ring_meanL']
for dy,rt in poses:
    c1,a1=posed_at(crop1,dy,rt,cx0,cy0,1); c3,_=posed_at(crop3,dy,rt,cx0,cy0,3)
    t1.append(lbl(np.kron(c1,np.ones((3,3,1))),f'1x(nn3) dy{dy} r{rt}')); t3.append(lbl(c3,f'3x dy{dy} r{rt}'))
    e=(restA>0.5)&(a1<0.5); ex[f'dy{dy}_r{rt}']={'exposed_px':int(e.sum()),'exposed_meanL_minus_ring':round(float(L1[e].mean()-ringL),2) if e.any() else None}
R['A3_exposed']=ex
grid=lambda T: np.concatenate([np.concatenate(T[k:k+3],1) for k in range(0,9,3)],0)
Image.fromarray(grid(t1)).save(OUT+'A3_ghost_poses_1x_nn3.png'); Image.fromarray(grid(t3)).save(OUT+'A3_ghost_poses_3x.png')
Image.fromarray(np.kron(crop1,np.ones((4,4,1))).clip(0,255).astype(np.uint8)).save(OUT+'A3_underfill_bare_4x.png')
Image.fromarray(np.kron(((L1-np.median(L1))*4+128).clip(0,255).astype(np.uint8),np.ones((4,4),np.uint8)).astype(np.uint8)).save(OUT+'A3_underfill_Lstretch4_4x.png')
Lp=rgb2lab(plate[cy0:cy1,cx0:cx1]/255.)[...,0]
Image.fromarray(np.kron(((Lp-np.median(L1))*4+128).clip(0,255).astype(np.uint8),np.ones((4,4),np.uint8)).astype(np.uint8)).save(OUT+'A3_plate_Lstretch4_4x_reference.png')
ph=[]
for dy,rt in (poses[0],poses[5],poses[8]):
    reg=base[150:450,1500:1900]; c,_=posed_at(reg,dy,rt,1500,150,1)
    sm=cv2.resize(c.astype(np.float32),None,fx=0.42,fy=0.42,interpolation=cv2.INTER_AREA)
    ph.append(lbl(np.kron(sm,np.ones((3,3,1))),f'phone0.42 (shown x3) dy{dy} r{rt}'))
Image.fromarray(np.concatenate(ph,0)).save(OUT+'A3_phone042_poses_view3x.png')
json.dump(R,open(OUT+'v_s01_numbers.json','w'),indent=1)
print(json.dumps(R))

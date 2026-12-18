import json
from st3_lib import *
from scipy.ndimage import map_coordinates
d=np.load('hole.npz'); hole=d['hole']; veil=d['veil']; mut=d['mutable']
out=np.load('comp_after.npy'); om=np.load('qg_d4.npz')['om']
hot=hot_mask_plate(); hotd=ndi.binary_dilation(hot,structure=disk(4))
def seam(img,reg,excl,sep=2.5):
    d_out=ndi.distance_transform_edt(~reg); d_in=ndi.distance_transform_edt(reg)
    sd=np.where(reg,-d_in,d_out); gy,gx=np.gradient(ndi.gaussian_filter(sd,1.0))
    lab=rgb2lab(img/255.0); L=lab[...,0]; hue=np.degrees(np.arctan2(lab[...,2],lab[...,1]))
    def pairs(d_o,off):
        ys,xs=np.nonzero((sd>=d_o-0.5)&(sd<d_o+0.5)); n=np.hypot(gx[ys,xs],gy[ys,xs])+1e-9
        yq=ys-gy[ys,xs]/n*off; xq=xs-gx[ys,xs]/n*off
        ok=~excl[ys,xs]&~(excl[np.clip(yq.round().astype(int),0,excl.shape[0]-1),np.clip(xq.round().astype(int),0,excl.shape[1]-1)])
        La=L[ys,xs]; Lb=map_coordinates(L,[yq,xq],order=1); ha=hue[ys,xs]; hb=map_coordinates(hue,[yq,xq],order=1)
        dh=np.abs((ha-hb+180)%360-180); dl=np.abs(La-Lb)
        return dl[ok],dh[ok]
    s=pairs(sep,2*sep)
    b=[pairs(sep+6*k+3,5.0) for k in (0,1,2)]
    return s,b
res={}
for name,excl in (('all',np.zeros_like(hot)),('no_ember',hotd)):
    s,b=seam(out.astype(float),om,excl)
    res[name]={'seam_dL_mean':float(s[0].mean()),'seam_dHue_mean':float(s[1].mean()),'n':int(len(s[0])),
      'ring_baseline_dL':[float(x[0].mean()) for x in b],'ring_baseline_dHue':[float(x[1].mean()) for x in b],
      'seam_dL_p90':float(np.percentile(s[0],90)),'ring_dL_p90':[float(np.percentile(x[0],90)) for x in b]}
# before (old patch) seam for comparison: composite old patch
old=Image.open(W+'clean/ST3-repair.prev.png') if __import__('os').path.exists(W+'clean/ST3-repair.prev.png') else Image.open(W+'clean/ST3-repair.png')
comp=Image.fromarray(PLATE).convert('RGBA'); comp.alpha_composite(old.convert('RGBA'),(2037,482)); oldimg=np.asarray(comp.convert('RGB'))
oa=np.zeros(PLATE.shape[:2],bool); a=np.asarray(old.convert('RGBA'))[...,3]; oa[482:482+a.shape[0],2037:2037+a.shape[1]]=a>128
s,b=seam(oldimg.astype(float),oa,hotd)
res['old_patch_no_ember']={'seam_dL_mean':float(s[0].mean()),'seam_dHue_mean':float(s[1].mean()),'n':int(len(s[0])),'ring_baseline_dL':[float(x[0].mean()) for x in b],'ring_baseline_dHue':[float(x[1].mean()) for x in b]}
# remnant gate
labf=rgb2lab(out/255.0); L=labf[...,0]; C=np.hypot(labf[...,1],labf[...,2]); H=np.degrees(np.arctan2(labf[...,2],labf[...,1]))
vl=rgb2lab(PLATE/255.0)
vmed=np.median(vl[veil],axis=0); res['veil_median_lab']=vmed.round(1).tolist()
dE=np.sqrt(((labf-vmed)**2).sum(-1))
dEp=np.sqrt(((vl-vmed)**2).sum(-1))
def clusters(m):
    lab,n=ndi.label(m); 
    return 0 if n==0 else int(max(ndi.sum(m,lab,range(1,n+1))))
interior=ndi.binary_erosion(om,iterations=1)
nonhot=~hotd
crit={'veil_like_dE<14':lambda dE_,L_,H_,C_: dE_<14,
      'pale (L>38 & C<26)':lambda dE_,L_,H_,C_: (L_>38)&(C_<26),
      'orange hue (ab-angle>20deg & L>28)':lambda dE_,L_,H_,C_: (H_>20)&(L_>28)&(H_<80)}
res['remnant']={}
labp=vl; Lp=vl[...,0]; Cp=np.hypot(vl[...,1],vl[...,2]); Hp=np.degrees(np.arctan2(vl[...,2],vl[...,1]))
ring=ndi.binary_dilation(hole,structure=disk(30))&~ndi.binary_dilation(hole,structure=disk(6))
for k,f in crit.items():
    m_new=f(dE,L,H,C)&om&nonhot
    m_old=f(dEp,Lp,Hp,Cp)&veil
    m_ring=f(dEp,Lp,Hp,Cp)&ring&nonhot
    res['remnant'][k]={'fill_px':int(m_new.sum()),'fill_max_cluster':clusters(m_new),'plate_before_px_in_veil':int(m_old.sum()),'plate_before_max_cluster':clusters(m_old),'ring_(non-ember)_px':int(m_ring.sum()),'ring_max_cluster':clusters(m_ring)}
# pellets: bright pinkish-orange dots
res['changed_px']=int(om.sum())
json.dump(res,open('numbers.json','w'),indent=1)
print(json.dumps(res,indent=1))

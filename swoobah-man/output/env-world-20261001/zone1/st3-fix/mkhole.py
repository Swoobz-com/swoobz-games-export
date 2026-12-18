from st3_lib import *
v=veil_mask()
_hsv=rgb2hsv(PLATE/255.0); _h=(_hsv[...,0]*360+30)%360-30; _s=_hsv[...,1]; _v=_hsv[...,2]
_box=np.zeros(PLATE.shape[:2],bool); _box[505:606,2040:2185]=True
_pel=_box&(_v>0.72)&(_h>-3)&(_h<28)&(_s>0.25)&(_s<0.8)
_lab,_n=ndi.label(_pel,structure=np.ones((3,3)))
pellets=np.zeros_like(v)
for _i in range(1,_n+1):
    m=_lab==_i; c=PLATE[m].mean(0)
    if c[1]/c[0]<0.62: pellets|=m
v=v|ndi.binary_dilation(pellets,structure=disk(4))
np.save('pellets_mask.npy',pellets)
hsv=rgb2hsv(PLATE/255.0); hue=(hsv[...,0]*360+30)%360-30
prot=hot_mask_plate()|((hsv[...,1]>0.70)&(hue>-5)&(hue<40))
hole=ndi.binary_dilation(v,structure=disk(3))&~(prot&~v)
hole=ndi.binary_opening(hole,structure=disk(1))|v
hot=ndi.binary_dilation(prot,structure=disk(1))&~hole
mutable=(ndi.binary_dilation(hole,structure=disk(4))&~hot)|hole
np.savez('hole.npz',hole=hole,mutable=mutable,veil=v)
print('veil',v.sum(),'hole',hole.sum(),'mutable',mutable.sum(),'bbox',np.nonzero(hole.any(0))[0][[0,-1]],np.nonzero(hole.any(1))[0][[0,-1]])

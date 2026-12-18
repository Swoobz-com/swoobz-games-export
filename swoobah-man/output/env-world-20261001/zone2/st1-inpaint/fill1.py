from common import *
from skimage.restoration import inpaint_biharmonic
w=PLATE[Y0:Y1,X0:X1]
mask=np.load('mask_full.npy'); spark=np.load('spark.npy')
# protect the lava vein/sparks that are outside mask automatically (known pixels)
m2=mask&~spark
f=inpaint_biharmonic(w/255.0,m2,channel_axis=-1)*255
np.save('fill_bih.npy',f)
k=3
cat=np.concatenate([w,f],1)
Image.fromarray(np.clip(cat,0,255).astype(np.uint8)).resize((cat.shape[1]*2,cat.shape[0]*2),Image.LANCZOS).save('fill_bih_dbg.png')

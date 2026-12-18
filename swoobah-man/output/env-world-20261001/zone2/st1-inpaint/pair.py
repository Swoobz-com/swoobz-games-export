from zoom import *
import sys
F=np.load('F_final.npy'); full=PLATE.copy(); full[Y0:Y1,X0:X1]=F
box=(895,60,1015,260); k=5
zoom(PLATE,box,k,'chk_before.png'); zoom(full,box,k,'chk_after.png')
a=np.asarray(Image.open('chk_before.png'));b=np.asarray(Image.open('chk_after.png'))
Image.fromarray(np.concatenate([a,b],1)).save('chk_pair.png')

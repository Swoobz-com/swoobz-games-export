import os; os.environ['PYTHONDONTWRITEBYTECODE']='1'
exec(open('roi.py').read())
import numpy as np, subprocess
e=clip('desktop-full',1118,370,1180,440); np.save('roi-E1b-full.npy',e)
sheet(e,list(range(150,300,9)),3,'E1-site1149-desktop-x3-150ms.png',cols=9,label='E1 (site 1149,411) desktop-full x3 every 150 ms')
w,h=210,240; x0,y0=834,1506
raw=subprocess.run(['ffmpeg','-v','error','-i','../video/phone-full.mp4','-vf',f'crop={w}:{h}:{x0}:{y0},scale=in_color_matrix=bt709:in_range=tv:w={w//3}:h={h//3}:flags=area,format=rgb24','-f','rawvideo','-'],capture_output=True,check=True).stdout
p=np.frombuffer(raw,np.uint8).reshape(-1,h//3,w//3,3)
sheet(p,list(range(150,300,9)),4,'E1-site1149-phoneCSS-x4-150ms.png',cols=9,label='E1 phone-full at CSS px (area /3) x4 nearest every 150 ms')
sheet(p,list(range(150,300,18)),1,'E1-site1149-phoneCSS-1x.png',label='CSS 1:1')

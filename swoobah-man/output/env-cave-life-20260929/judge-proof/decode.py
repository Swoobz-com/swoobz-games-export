# judge-proof: decode the proof MP4s (read-only) into numpy arrays cached under judge-proof/frames
import os, sys, subprocess, numpy as np
os.environ['PYTHONDONTWRITEBYTECODE']='1'
P='../proof/'
def dec(name,w,h):
    out=f'frames/{name}.npy'
    if os.path.exists(out): return np.load(out,mmap_mode='r')
    cmd=['ffmpeg','-v','error','-i',P+name+'.mp4','-vf','scale=in_color_matrix=bt709:in_range=tv,format=rgb24','-f','rawvideo','-']
    raw=subprocess.run(cmd,capture_output=True,check=True).stdout
    a=np.frombuffer(raw,np.uint8).reshape(-1,h,w,3); np.save(out,a); return a
if __name__=='__main__':
    for n,w,h in [('desktop-5s',1568,846),('reduced-5s',1568,846),('fixed-crop-5s',390,446),('current-vs-new-pool-or-site',546,424)]:
        a=dec(n,w,h); print(n,a.shape)

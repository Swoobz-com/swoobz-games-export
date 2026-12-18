import subprocess, numpy as np, sys
W,H=112,64
def frames(p):
    raw=subprocess.run(["ffmpeg","-v","error","-i",p,"-vf",f"scale={W}:{H}","-pix_fmt","gray","-f","rawvideo","-"],capture_output=True).stdout
    n=len(raw)//(W*H)
    return np.frombuffer(raw,np.uint8)[:n*W*H].reshape(n,H,W).astype(np.float32)
for p in sys.argv[1:]:
    f=frames(p); d=np.abs(np.diff(f,axis=0)).mean(axis=(1,2))
    print("==",p)
    for th in (3.0,4.0,5.0):
        best=(0,0,0); start=None
        for i,v in enumerate(d):
            if v<th:
                if start is None: start=i
            else:
                if start is not None:
                    if i-start>best[0]: best=(i-start,start,i)
                    start=None
        if start is not None and len(d)-start>best[0]: best=(len(d)-start,start,len(d))
        print(f"  th={th}: longest low-motion run {best[1]}-{best[2]} = {best[0]} frames ({best[0]/24:.2f}s)")

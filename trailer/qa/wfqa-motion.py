import subprocess, numpy as np, sys
W,H=112,64
def frames(p):
    cmd=["ffmpeg","-v","error","-i",p,"-vf",f"scale={W}:{H}","-pix_fmt","gray","-f","rawvideo","-"]
    raw=subprocess.run(cmd,capture_output=True).stdout
    n=len(raw)//(W*H)
    return np.frombuffer(raw,np.uint8)[:n*W*H].reshape(n,H,W).astype(np.float32)
for p in sys.argv[1:]:
    f=frames(p)
    d=np.abs(np.diff(f,axis=0)).mean(axis=(1,2))
    print(f"== {p}  n={len(f)}  mean_diff={d.mean():.2f}  median={np.median(d):.2f}")
    # dead runs: consecutive diffs below thresh
    th=1.5
    runs=[];start=None
    for i,v in enumerate(d):
        if v<th:
            if start is None: start=i
        else:
            if start is not None:
                runs.append((start,i)); start=None
    if start is not None: runs.append((start,len(d)))
    for a,b in runs:
        if b-a>=12:
            print(f"   LOW-MOTION frames {a}-{b} ({(b-a)/24:.2f}s) maxdiff={d[a:b].max():.2f}")
    print("   first 8 diffs:", " ".join(f"{v:.1f}" for v in d[:8]))
    # cut detection
    cuts=[i+1 for i,v in enumerate(d) if v>18]
    print("   big-jump frames:", cuts)

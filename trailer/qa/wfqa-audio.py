import subprocess, numpy as np, sys
def pcm(path, sr=48000):
    p = subprocess.run(["ffmpeg","-v","quiet","-i",path,"-f","s16le","-acodec","pcm_s16le","-ac","2","-ar",str(sr),"-"],capture_output=True)
    a = np.frombuffer(p.stdout, dtype=np.int16).astype(np.float32)/32768.0
    return a.reshape(-1,2)
for f in sys.argv[1:]:
    x = pcm(f)
    sr=48000
    n = len(x)
    print("==",f,"samples",n,"dur",n/sr)
    # 40ms windows
    w = int(sr*0.04)
    m = n//w
    y = x[:m*w].reshape(m,w,2)
    rms = np.sqrt((y**2).mean(axis=(1,2)))
    db = 20*np.log10(np.maximum(rms,1e-7))
    peak = np.abs(y).max(axis=(1,2))
    # silence runs
    sil = db < -60
    print("windows",m,"silent(<-60dB)",sil.sum())
    # print runs of silence
    runs=[];i=0
    while i<m:
        if sil[i]:
            j=i
            while j<m and sil[j]: j+=1
            runs.append((i,j,(j-i)*0.04))
            i=j
        else: i+=1
    print("silence runs (win_start,win_end,sec):",runs[:40])
    # correlation between channels
    c = np.corrcoef(x[:,0],x[:,1])[0,1]
    print("L/R corr %.4f"%c, "identical:", np.array_equal(x[:,0],x[:,1]))
    # clipping
    print("samples at |1.0|:", int((np.abs(x)>=0.999).sum()))
    # envelope printout every 0.5s
    step=int(0.5/0.04)
    env = [ (round(i*0.04,2), round(float(db[i]),1), round(float(peak[i]),3)) for i in range(0,m,step)]
    print("env(t,dbRMS,peak):")
    for k in range(0,len(env),6):
        print("  ", env[k:k+6])

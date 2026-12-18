import numpy as np, sys, json
from au import *
from scipy.signal import stft
def flux(m):
    f,t,Z=stft(m,SR,nperseg=2048,noverlap=2048-480)   # hop 10 ms
    A=np.log1p(np.abs(Z)*100); d=np.maximum(0,np.diff(A,axis=1)).sum(0); return d, 0.01
def tempo(d,hop):
    d=d-d.mean(); ac=np.correlate(d,d,'full')[len(d)-1:]
    lags=np.arange(len(ac))*hop; bpm=60/np.maximum(lags,1e-9); ok=(bpm>60)&(bpm<180)
    i=np.argmax(np.where(ok,ac,-1e9)); # refine parabolic
    y0,y1,y2=ac[i-1],ac[i],ac[i+1]; di=0.5*(y0-y2)/(y0-2*y1+y2); return 60/((i+di)*hop)
if __name__=='__main__':
    for k in sys.argv[1:]:
        x=load(k); m=x.mean(1); d,hop=flux(m); b=tempo(d,hop)
        e,h=rms_env(m,3000,1000); st=db(e)
        f,t,Z=stft(m,SR,nperseg=4096); P=np.abs(Z)**2; cen=(f[:,None]*P).sum(0)/P.sum(0)
        print(k,'dur %.2f s tempo %.2f BPM | 3s-RMS dB per s:'%(len(m)/SR,b),' '.join('%.0f'%v for v in st))
        print('   centroid median %.0f Hz, first 2s %.0f, last 2s %.0f | last 1s RMS %.1f dB vs median %.1f'%(np.median(cen),cen[t<2].mean(),cen[t>t[-1]-2].mean(),db(np.sqrt(np.mean(m[-SR:]**2))),np.median(st)))
        print('  ',lufs(k))

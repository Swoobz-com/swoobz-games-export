import subprocess
files=[f'picks-story/{n}.mp4' for n in ['1-run','2-ambush','3-delivery','4-seal','5-lotus-of-letters','6-world','7-title']]
D=[float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout) for f in files]
XF=[0.25,0.25,0.6,0.6,0.4,0.6]; TR=['fade','fade','fadeblack','fade','fade','fadeblack']
inp=[]; [inp.extend(['-i',f]) for f in files]
fc=[f"[{i}:v]fps=25,scale=1344:768,setsar=1,format=yuv420p[p{i}]" for i in range(len(files))]
cur='[p0]'; acur='[0:a]'; off=D[0]
for i in range(1,len(files)):
    d=XF[i-1]; off-=d
    fc.append(f"{cur}[p{i}]xfade=transition={TR[i-1]}:duration={d}:offset={off:.3f}[v{i}]")
    fc.append(f"{acur}[{i}:a]acrossfade=d={d}[a{i}]"); cur=f'[v{i}]'; acur=f'[a{i}]'; off+=D[i]
grade="curves=master='0/0 0.06/0.03 0.5/0.5 1/1',colorbalance=rs=-0.03:bs=0.05:rh=0.03,eq=saturation=0.97:contrast=1.05,vignette=PI/4.8,unsharp=3:3:0.3"
fc.append(f"{cur}{grade},format=yuv420p[vout]")
subprocess.run(['ffmpeg','-y','-v','error']+inp+['-filter_complex',';'.join(fc),'-map','[vout]','-map',acur,'-r','25','-c:v','libx264','-crf','16','-preset','slow','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','story-visual.mp4'],check=True)
print('story-visual.mp4',round(sum(D)-sum(XF),2))

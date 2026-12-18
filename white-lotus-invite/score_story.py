"""Run AFTER topping up fal: uploads story-visual.mp4, generates 2 scores + SFX with Sonilo, mixes A/B, makes share copies."""
import fal_client, requests, os, subprocess, numpy as np, concurrent.futures as cf, json
url=fal_client.upload_file('story-visual.mp4'); os.makedirs('audio-story',exist_ok=True)
MUSIC=("Cinematic hybrid score for a mysterious secret-society short film: opens with a tense pulsing low string ostinato and rain-soaked urban percussion for a rooftop chase and an alley fight, sharp hits on the impacts, then falls silent into a sacred passage of deep drone, ethereal female choir and a single koto note as a letter opens inside a lotus, then swells into a huge, slow, majestic rise with taiko and choir as ten letters fly across the world, a deep resonant temple bell on the title, then a reverent fade. No lyrics.")
SFX=("Cinematic foley: heavy rain on rooftops, running footsteps and a hard landing, coat flapping, punches and body impacts, a steel pipe clattering, water splashing, an envelope sliding through a brass slot, wax seal crack, paper unfolding, an ethereal shimmer as light rises, ten whooshes as letters shoot away as light, wind in different landscapes, waves, campfire, aurora hum, a train platform, a deep soft sub whoosh on the title. No music, no voices.")
def music():
    r=fal_client.subscribe('sonilo/v1.1/video-to-music',arguments={'video_url':url,'prompt':MUSIC,'prompt_influence':0.75,'num_samples':2})
    for i,a in enumerate(r['audios']): open(f'audio-story/music-{i+1}.m4a','wb').write(requests.get(a['url']).content)
def sfx():
    r=fal_client.subscribe('sonilo/v1.1/video-to-sound-effects',arguments={'video_url':url,'prompt':SFX,'audio_format':'wav'})
    open('audio-story/sfx-1.wav','wb').write(requests.get(r['audios'][0]['url']).content)
with cf.ThreadPoolExecutor(2) as ex: list(ex.map(lambda f:f(),[music,sfx]))
dur=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0','story-visual.mp4'],capture_output=True,text=True).stdout)
for tag,m in [('A','audio-story/music-1.m4a'),('B','audio-story/music-2.m4a')]:
    fc=f"[0:a]volume=-16dB,highpass=f=140[bed];[1:a]volume=-1dB[mus];[2:a]volume=0dB[sfx];[bed][mus][sfx]amix=inputs=3:weights=1 1 1:normalize=0,afade=t=out:st={dur-1.2:.2f}:d=1.2,loudnorm=I=-15:TP=-1.0:LRA=11,alimiter=limit=0.95[a]"
    subprocess.run(['ffmpeg','-y','-v','error','-i','story-visual.mp4','-i',m,'-i','audio-story/sfx-1.wav','-filter_complex',fc,'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','256k',f'WHITE-LOTUS-story-{tag}.mp4'],check=True)
    subprocess.run(['ffmpeg','-y','-v','error','-i',f'WHITE-LOTUS-story-{tag}.mp4','-c:v','libx264','-crf','21','-preset','slow','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',f'WHITE-LOTUS-story-{tag}-share.mp4'],check=True)
    print('wrote',tag)

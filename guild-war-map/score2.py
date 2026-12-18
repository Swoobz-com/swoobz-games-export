"""Score + SFX for GUILD-WAR-MAP-visual.mp4 via fal Sonilo (video-to-music, video-to-sound-effects), then mix.
No voice anywhere. Usage: python score.py"""
import os, subprocess, json, fal_client, requests

VIS = "GUILD-WAR-MAP-v2-visual.mp4"
os.makedirs("audio-v2", exist_ok=True)
MUSIC = ("Fast aggressive epic trailer score at 140 BPM, pounding taiko war drums, braams, hybrid orchestral hits on every banner slam every 1.4 seconds, rising riser into a massive drop, "
         "a huge impact and choir-less brass wall under the title card, a final sub-boom, then a short tail. "
         "Instrumental only, no vocals, no singing, no voice, no choir words.")
SFX = ("Heavy cloth war banners whooshing down and slamming into the ground with a wooden thud and a spike strike, "
       "deep sub impact, ember crackle, wind, a low rumble on the red rings. No voices, no speech.")

url = fal_client.upload_file(VIS)
print("uploaded", url)
r = fal_client.subscribe("sonilo/v1.1/video-to-music", arguments={"video_url": url, "prompt": MUSIC, "prompt_influence": 0.75, "num_samples": 2})
json.dump(r, open("audio-v2/music.json", "w"), indent=1)
auds = r.get("audios") or r.get("audio_files") or [r.get("audio")]
for i, a in enumerate(auds):
    u = a["url"] if isinstance(a, dict) else a
    open(f"audio-v2/music-{i+1}.wav", "wb").write(requests.get(u).content)
    print("music", i + 1)
r = fal_client.subscribe("sonilo/v1.1/video-to-sound-effects", arguments={"video_url": url, "prompt": SFX, "audio_format": "wav"})
json.dump(r, open("audio-v2/sfx.json", "w"), indent=1)
a = r.get("audio") or (r.get("audios") or [None])[0]
open("audio-v2/sfx.wav", "wb").write(requests.get(a["url"] if isinstance(a, dict) else a).content)
print("sfx")

dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", VIS]).decode().strip())
for k in (1, 2):
    fc = (f"[1:a]volume=-1dB[mus];[2:a]volume=-2dB[sfx];[mus][sfx]amix=inputs=2:weights=1 1:normalize=0,"
          f"afade=t=out:st={dur-1.4:.2f}:d=1.4,loudnorm=I=-15:TP=-1.0:LRA=11,alimiter=limit=0.95[a]")
    out = f"GUILD-WAR-MAP-v2-{'A' if k==1 else 'B'}.mp4"
    subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-i", VIS, "-i", f"audio-v2/music-{k}.wav", "-i", "audio-v2/sfx.wav",
                           "-filter_complex", fc, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", out])
    subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-i", out, "-c:v", "libx264", "-crf", "23", "-preset", "fast", "-c:a", "copy",
                           "-movflags", "+faststart", out.replace(".mp4", "-share.mp4")])
    print("wrote", out)

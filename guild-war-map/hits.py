"""Deterministic impact hits at the v2 slam times (sub boom + noise burst + click), then remix A/B."""
import numpy as np, subprocess, wave

SR = 48000
VIS = "GUILD-WAR-MAP-v2-visual.mp4"
SLAMS = [(2.6, 1.0), (4.0, 1.0), (5.4, 1.0), (6.8, 1.0), (8.2, 1.0), (9.6, 1.1), (10.9, 1.3),
         (15.55, 0.9), (16.1, 0.9), (16.65, 1.0), (17.6, 1.3)]
CUTS = [13.2, 13.56, 13.92, 14.28, 14.64, 15.0]
dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", VIS]).decode())
out = np.zeros(int((dur + 1) * SR), np.float32)
rng = np.random.default_rng(3)


def hit(t, g, sub=True):
    n = int(0.9 * SR)
    tt = np.arange(n) / SR
    s = np.zeros(n, np.float32)
    if sub:
        f = 90 * np.exp(-tt * 6) + 38
        ph = np.cumsum(2 * np.pi * f / SR)
        s += np.sin(ph) * np.exp(-tt * 4.5) * 0.9
    noise = rng.standard_normal(n).astype(np.float32)
    # band-limit the noise crudely with a moving average, decaying fast
    k = 12
    noise = np.convolve(noise, np.ones(k) / k, mode="same")
    s += noise * np.exp(-tt * 28) * 0.8
    s += rng.standard_normal(n).astype(np.float32) * np.exp(-tt * 140) * 0.5   # click
    i = int(t * SR)
    out[i:i + n] += s * g


for t, g in SLAMS:
    hit(t, g)
for t in CUTS:
    hit(t, 0.45, sub=False)
out = np.tanh(out * 1.2) * 0.9
with wave.open("audio-v2/hits.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out * 32767).astype(np.int16).tobytes())
print("hits.wav", len(SLAMS), "slams")

for k in (1, 2):
    fc = (f"[1:a]volume=-3dB[mus];[2:a]volume=-3dB[sfx];[3:a]volume=+1dB[hit];[mus][sfx][hit]amix=inputs=3:weights=1 1 1:normalize=0,"
          f"afade=t=out:st={dur-1.2:.2f}:d=1.2,loudnorm=I=-15:TP=-1.0:LRA=11,alimiter=limit=0.95[a]")
    o = f"GUILD-WAR-MAP-v2-{'A' if k == 1 else 'B'}.mp4"
    subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-i", VIS, "-i", f"audio-v2/music-{k}.wav", "-i", "audio-v2/sfx.wav", "-i", "audio-v2/hits.wav",
                           "-filter_complex", fc, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", o])
    subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-i", o, "-c:v", "libx264", "-crf", "23", "-preset", "fast", "-c:a", "copy",
                           "-movflags", "+faststart", o.replace(".mp4", "-share.mp4")])
    print("wrote", o)

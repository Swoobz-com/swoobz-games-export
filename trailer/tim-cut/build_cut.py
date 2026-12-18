"""Rebuild Tim's 0908 cut from the source fight clips with rhythm, hit-stops, flash transitions and a grade.
Output: cut-visual.mp4 (25 fps, 1344x768, foley kept as a quiet bed on its own track)."""
import subprocess, json, os, re, sys
V = "../STANDOFF-cinematic-losse-clips"
SPD = 1.25
OUT = "work"; os.makedirs(OUT, exist_ok=True)
FPS = 25

def run(cmd): subprocess.run(cmd, check=True)

def yavg(path):
    """per-frame mean luma via raw gray frames (robust on Windows)"""
    import numpy as np
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", "fps=25,scale=48:27", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
                       capture_output=True)
    a = np.frombuffer(p.stdout, dtype=np.uint8)
    n = len(a) // (48*27)
    a = a[:n*48*27].reshape(n, 48*27).mean(axis=1)
    return [(i/25.0, float(v)) for i, v in enumerate(a)]

def impact_time(path, lo=0.6, hi=None):
    rows = yavg(path)
    dur = rows[-1][0]
    hi = hi or dur - 0.4
    best, bt = -1, None
    for i in range(1, len(rows)):
        t, y = rows[i]
        if t < lo or t > hi: continue
        jump = y - rows[i-1][1]           # brightness spike = the flash on the clash
        if jump > best: best, bt = jump, t
    return bt, dur

# ladder order, with a target length for each fight (escalating tempo), impact placed at ~62 % of the window
FIGHTS = [
 ("01-lantern-jetty-hero-vs-black-knight", 3.0),
 ("02-ash-garden-court-hero-vs-oni", 2.8),
 ("03-bamboo-stream-hero-vs-black-knight", 2.6),
 ("04-torchlit-pass-hero-vs-lich", 2.4),
 ("05-riverbank-ford-hero-vs-oni", 2.2),
 ("06-hollow-bell-court-hero-vs-lich", 2.0),
 ("07-ember-pagoda-hero-vs-lion-serpent", 1.9),
 ("08-red-mist-basin-hero-vs-lion-serpent", 1.8),
 ("09-moat-bridge-boss-appears", 3.2),
 ("10-scarlet-sanctum-final-duel", None),   # full clip, no trim
]
HOLD = 0.12       # hit-stop length (3 frames)
segs = []
plan = []
for name, L in FIGHTS:
    src = f"{V}/{name}.mp4"
    imp, dur = impact_time(src)
    imp, dur = imp / SPD, dur / SPD
    if L is None:
        start, end = 0.0, dur
    else:
        start = max(0.0, imp - L * 0.62)
        end = min(dur, start + L)
        start = max(0.0, end - L)
    out = f"{OUT}/{name}.mp4"
    # A: start..impact  |  hit-stop: frozen impact frame with white flash  |  B: impact..end
    a_len = imp - start; b_len = end - imp
    fc = (f"[0:v]setpts=PTS/{SPD}[sv];[0:a]atempo={SPD}[sa];"
          f"[sv]split=3[s1][s2][s3];"
          f"[s1]trim=start={start:.3f}:end={imp:.3f},setpts=PTS-STARTPTS[a];"
          f"[s2]trim=start={imp:.3f}:end={imp+0.04:.3f},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration={HOLD:.3f},"
          f"trim=0:{HOLD:.3f},setpts=PTS-STARTPTS,fade=t=in:st=0:d={HOLD:.3f}:color=white:alpha=0[h];"
          f"[s3]trim=start={imp:.3f}:end={end:.3f},setpts=PTS-STARTPTS[b];"
          f"[a][h][b]concat=n=3:v=1:a=0,fps={FPS}[v];"
          f"[sa]atrim=start={start:.3f}:end={end:.3f},asetpts=PTS-STARTPTS,apad=pad_dur={HOLD:.3f}[au]")
    run(["ffmpeg", "-y", "-v", "error", "-i", src, "-filter_complex", fc, "-map", "[v]", "-map", "[au]",
         "-c:v", "libx264", "-crf", "16", "-preset", "fast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", out])
    segs.append(out)
    plan.append({"clip": name, "src_impact": round(imp, 2), "start": round(start, 2), "end": round(end, 2), "len": round(end - start + HOLD, 2)})
    print(f"{name}: impact {imp:.2f}s  window {start:.2f}-{end:.2f}")

# idents: Swoobz trimmed to slam+hold (find slam = brightest jump), logo full end version
sw_src = "../picks/swoobz.mp4"; lg_src = "../picks/logo-end.mp4"
sw_imp, sw_dur = impact_time(sw_src, lo=0.3)
sw_start = max(0.0, sw_imp - 1.4); sw_end = min(sw_dur, sw_imp + 1.6)
run(["ffmpeg", "-y", "-v", "error", "-i", sw_src, "-ss", f"{sw_start:.3f}", "-to", f"{sw_end:.3f}", "-r", str(FPS),
     "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", f"{OUT}/00-swoobz.mp4"])
run(["ffmpeg", "-y", "-v", "error", "-i", lg_src, "-r", str(FPS), "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p",
     "-c:a", "aac", "-b:a", "192k", f"{OUT}/99-logo.mp4"])
order = [f"{OUT}/00-swoobz.mp4"] + segs + [f"{OUT}/99-logo.mp4"]

# durations
def dur(p): return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True).stdout.strip())
D = [dur(p) for p in order]

# xfade chain: black dip after Swoobz and before logo, white-cyan flash between fights
XF = 0.16
inputs = [];
for p in order: inputs += ["-i", p]
fc = []
cur = "[0:v]"; acur = "[0:a]"; offset = D[0]
for i in range(1, len(order)):
    trans = "fadeblack" if i in (1, len(order)-1) else "fadewhite"
    d = 0.30 if trans == "fadeblack" else XF
    offset -= d
    fc.append(f"{cur}[{i}:v]xfade=transition={trans}:duration={d:.3f}:offset={offset:.3f}[v{i}]")
    fc.append(f"{acur}[{i}:a]acrossfade=d={d:.3f}:c1=tri:c2=tri[a{i}]")
    cur = f"[v{i}]"; acur = f"[a{i}]"; offset += D[i]
# grade: crushed blacks, slight teal shadows / warm highlights, vignette, tiny sharpen
grade = ("curves=master='0/0 0.08/0.03 0.5/0.5 1/1',"
         "colorbalance=rs=-0.04:gs=0.0:bs=0.06:rh=0.05:bh=-0.03,"
         "eq=saturation=1.08:contrast=1.05,vignette=PI/4.5,unsharp=3:3:0.4")
fc.append(f"{cur}{grade},format=yuv420p[vout]")
fc.append(f"{acur}volume=1.0[aout]")
run(["ffmpeg", "-y", "-v", "error"] + inputs + ["-filter_complex", ";".join(fc), "-map", "[vout]", "-map", "[aout]",
     "-r", str(FPS), "-c:v", "libx264", "-crf", "16", "-preset", "slow", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
     "cut-visual.mp4"])
json.dump({"plan": plan, "order": order, "durations": D, "swoobz": [sw_start, sw_end]}, open("cut-plan.json", "w"), indent=1)
print("cut-visual.mp4", sum(D) - 0.3*2 - XF*(len(order)-3))

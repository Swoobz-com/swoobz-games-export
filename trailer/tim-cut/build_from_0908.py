"""Tim's 0908 edit as the base: keep every scene, drop 23.53-24.73 s, add hit-stops on the strongest impact flashes,
grade, output cut2-visual.mp4 at 1920x1080 25 fps with his foley kept."""
import subprocess, numpy as np, json
SRC = "0908.mp4"; FPS = 30
REMOVE = (23.53, 24.73)
HOLD = 0.10

def run(c): subprocess.run(c, check=True)
def luma(path):
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={FPS},scale=48:27", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True)
    a = np.frombuffer(p.stdout, dtype=np.uint8); n = len(a) // (48*27)
    return a[:n*48*27].reshape(n, 48*27).mean(axis=1)

y = luma(SRC); dur = len(y) / FPS
jump = np.diff(y)
# impact candidates: brightness spikes inside the fight section, outside the removed scene, min 1.4 s apart
cands = sorted([(jump[i], (i+1)/FPS) for i in range(len(jump)) if 5.6 < (i+1)/FPS < 33.3 and not (REMOVE[0]-0.3 < (i+1)/FPS < REMOVE[1]+0.3)], reverse=True)
imps = []
for j, t in cands:
    if all(abs(t - u) > 1.4 for u in imps): imps.append(t)
    if len(imps) == 9: break
imps.sort()
print("impacts:", [round(t, 2) for t in imps])

# build the segment list on the source timeline: [start,end] pieces, with a hold inserted at every impact
edges = [0.0] + imps + [REMOVE[0], REMOVE[1]] + [dur]
edges = sorted(set(edges))
pieces = []
for a, b in zip(edges, edges[1:]):
    if a >= REMOVE[0] and b <= REMOVE[1]: continue          # dropped scene
    pieces.append(("seg", a, b))
    if b in imps: pieces.append(("hold", b, b))
# filtergraph
fc = []; labels = []
vin = "[0:v]scale=1920:-2,crop=1920:1080,setsar=1"
fc.append(f"{vin},split={len(pieces)}" + "".join(f"[s{i}]" for i in range(len(pieces))))
for i, (kind, a, b) in enumerate(pieces):
    if kind == "seg":
        fc.append(f"[s{i}]trim=start={a:.3f}:end={b:.3f},setpts=PTS-STARTPTS[v{i}]")
    else:
        fc.append(f"[s{i}]trim=start={a:.3f}:end={a+0.034:.3f},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration={HOLD},trim=0:{HOLD},setpts=PTS-STARTPTS,"
                  f"fade=t=in:st=0:d={HOLD}:color=white[v{i}]")
    labels.append(f"[v{i}]")
fc.append("".join(labels) + f"concat=n={len(pieces)}:v=1:a=0,fps=25[vc]")
# audio: two spans around the removed scene, joined with a short crossfade; holds are not in the audio (0.1 s drift x9 = 0.9 s max) -> pad audio per hold instead
# simpler and exact: build audio with the same pieces (silence for holds)
fa = []; alabels = []
fc.append(f"[0:a]asplit={len(pieces)}" + "".join(f"[as{i}]" for i in range(len(pieces))))
for i, (kind, a, b) in enumerate(pieces):
    if kind == "seg":
        fc.append(f"[as{i}]atrim=start={a:.3f}:end={b:.3f},asetpts=PTS-STARTPTS[a{i}]")
    else:
        fc.append(f"[as{i}]atrim=start={a:.3f}:end={a+HOLD:.3f},asetpts=PTS-STARTPTS,volume=0.3[a{i}]")
    alabels.append(f"[a{i}]")
fc.append("".join(alabels) + f"concat=n={len(pieces)}:v=0:a=1[ac]")
grade = ("curves=master='0/0 0.08/0.035 0.5/0.5 1/1',colorbalance=rs=-0.04:bs=0.06:rh=0.05:bh=-0.03,"
         "eq=saturation=1.08:contrast=1.05,vignette=PI/4.6,unsharp=3:3:0.35")
fc.append(f"[vc]{grade},format=yuv420p[vout]")
run(["ffmpeg", "-y", "-v", "error", "-i", SRC, "-filter_complex", ";".join(fc), "-map", "[vout]", "-map", "[ac]",
     "-c:v", "libx264", "-crf", "16", "-preset", "slow", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "cut2-visual.mp4"])
json.dump({"impacts_src": imps, "removed": REMOVE, "pieces": pieces}, open("cut2-plan.json", "w"), indent=1)
print("done")

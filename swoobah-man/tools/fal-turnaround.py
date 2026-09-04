"""fal-turnaround.py -- ONE approved keyed sprite -> a 4-view turnaround row (front / left / back / right) on chroma green.

    python tools/fal-turnaround.py <sprite.png> <outdir> <who> "<identity line>" [--model fal-ai/nano-banana/edit]

Composites the RGBA sprite on flat #00FF00 (1024 box, character ~62 %) as the reference, asks the
edit model for the SAME character as a row of four views at the board's camera (high angle, ~60
degrees from above), saves <outdir>/<who>-turnaround-raw.png + .json. Slicing/keying is done by
tools/slicesheet.py afterwards (--grid 4x1 --names front,left,back,right). FAL_KEY in the env.
Written 2026-09-05 for the Blender skins folder (docs/BLENDER-3D-BRIEF.md).
"""
import sys, os, json, time, subprocess
import fal_client
from PIL import Image

DEFAULT = 'fal-ai/nano-banana/edit'


def opt(name, default):
    a = sys.argv
    return a[a.index(name) + 1] if name in a else default


src, outdir, who, identity = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
model = opt('--model', DEFAULT)
os.makedirs(outdir, exist_ok=True)

# 1. the reference: the keyed sprite on flat chroma green, big
sp = Image.open(src).convert('RGBA')
box = 1024
big = sp.resize((640, 640), Image.LANCZOS)
ref = Image.new('RGB', (box, box), (0, 255, 0))
ref.paste(big, ((box - 640) // 2, (box - 640) // 2), big)
refp = os.path.join(outdir, f'{who}-ref-green.jpg')
ref.save(refp, quality=95)

prompt = (
    "A character TURNAROUND sheet of the SAME character as the reference image: a single row of FOUR views, "
    "evenly spaced, identical size and identical scale, in this order from left to right: FRONT view (exactly as "
    "the reference), LEFT PROFILE view (the character turned 90 degrees so we see its left side), BACK view "
    "(turned 180 degrees, we see its back), RIGHT PROFILE view (turned 270 degrees). All four seen from the SAME "
    "high camera about 60 degrees from above so the top of the character shows in every view. "
    + identity + " "
    "Keep exactly the same materials, colours, proportions and soft matte hand-painted 3D look as the reference: "
    "smooth matte surfaces, soft ambient occlusion, gentle painted gradients, no micro-texture, no grain, no glossy "
    "highlights. Same lighting in every view: dim cool key from the top-left, a warm glow from below with a soft "
    "rim on the underside, soft bloom on the glowing accent. "
    "On one flat solid pure chroma-green background (#00FF00, bright lime green) that fills the whole frame edge "
    "to edge, generous green margin around each view, no floor, no shadow, no ground glow, no text, no labels, "
    "no arrows, no grid lines. NEGATIVE: photoreal, glossy, plastic sheen, fur, grain, hard outline, eye-level, "
    "text, dark green background, arms, legs, feet."
)

t0 = time.time()
url = fal_client.upload_file(refp)
args = {'prompt': prompt, 'image_urls': [url], 'num_images': 1}
if 'seedream' in model:
    args = {'prompt': prompt, 'image_urls': [url], 'image_size': {'width': 2048, 'height': 1024}}
res = fal_client.subscribe(model, arguments=args, with_logs=False)
imgs = res.get('images') or [res.get('image')]
u = imgs[0]['url']
out = os.path.join(outdir, f'{who}-turnaround-raw.png')
subprocess.run(['curl', '-s', '-o', out, u], check=True)
json.dump({'src': src, 'ref': refp, 'out': out, 'model': model, 'prompt': prompt,
           'seconds': round(time.time() - t0, 1), 'url': u,
           'result': {k: v for k, v in res.items() if k not in ('images', 'image')}},
          open(out.replace('.png', '.json'), 'w'), indent=2)
im = Image.open(out)
print(f'  {out} {im.size} {os.path.getsize(out) // 1024}KB in {time.time() - t0:.0f}s via {model}')

"""fal-view.py -- turn the ONE approved character still into another VIEW with an image-edit model.

    python tools/fal-view.py <src.png> <out.png> "<view instruction>" [--model M]

Uploads the still (chroma green, as generated), asks the edit model for the same character from
another angle on the same flat green, downloads the result. Default model: nano-banana/edit
(Gemini image edit, cents per image, strong at keeping identity). FAL_KEY in the environment.
"""
import sys, os, json, subprocess, time
import fal_client

DEFAULT = 'fal-ai/nano-banana/edit'


def opt(name, default):
    a = sys.argv
    return a[a.index(name) + 1] if name in a else default


src, out, instr = sys.argv[1], sys.argv[2], sys.argv[3]
model = opt('--model', DEFAULT)
url = fal_client.upload_file(src)
prompt = (
    "Same character as the image, same material, same purple sunglasses, same size, same camera height "
    "(high angle, about 60 degrees from above), same soft 3D look, same lighting, same flat solid chroma-green "
    "background filling the whole frame, centred with generous margin, no floor, no shadow, no text. " + instr
)
t0 = time.time()
args = {'prompt': prompt, 'image_urls': [url]}
if 'seedream' in model:
    args = {'prompt': prompt, 'image_urls': [url], 'image_size': {'width': 1536, 'height': 1536}}
res = fal_client.subscribe(model, arguments=args, with_logs=False)
imgs = res.get('images') or [res.get('image')]
u = imgs[0]['url']
subprocess.run(['curl', '-s', '-o', out, u], check=True)
json.dump({'src': src, 'out': out, 'model': model, 'prompt': prompt, 'seconds': round(time.time() - t0, 1), 'url': u,
           'result': {k: v for k, v in res.items() if k not in ('images', 'image')}}, open(out.replace('.png', '.json'), 'w'), indent=2)
print(f'  {out} {os.path.getsize(out) // 1024}KB in {time.time() - t0:.0f}s via {model}')

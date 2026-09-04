"""fal-gen.py -- one image from a prompt (+ optional reference images) on fal.ai.

    python tools/fal-gen.py <out.png> --prompt <file.txt> [--ref img1.png --ref img2.png] [--model M] [--ar 1:1]

Models used here: fal-ai/nano-banana/edit (default when refs given; Gemini image edit, cents),
fal-ai/nano-banana (text only), fal-ai/bytedance/seedream/v4/edit (refs), fal-ai/bytedance/seedream/v4/text-to-image.
Writes <out>.json beside the image with model, prompt, refs, seconds. FAL_KEY in the environment.
"""
import sys, os, json, subprocess, time
import fal_client


def opts(name):
    a = sys.argv; return [a[i + 1] for i, v in enumerate(a) if v == name]


out = sys.argv[1]
prompt = open(opts('--prompt')[0], encoding='utf-8').read().strip()
refs = opts('--ref')
model = (opts('--model') or [('fal-ai/nano-banana/edit' if refs else 'fal-ai/nano-banana')])[0]
ar = (opts('--ar') or ['1:1'])[0]
urls = [fal_client.upload_file(r) for r in refs]
args = {'prompt': prompt}
if 'nano-banana' in model:
    if urls: args['image_urls'] = urls
    args['aspect_ratio'] = ar; args['output_format'] = 'png'
elif 'seedream' in model:
    if urls: args['image_urls'] = urls
    w, h = {'1:1': (2048, 2048), '16:9': (2560, 1440), '4:3': (2304, 1728)}[ar]
    args['image_size'] = {'width': w, 'height': h}
t0 = time.time()
res = fal_client.subscribe(model, arguments=args, with_logs=False)
imgs = res.get('images') or [res.get('image')]
u = imgs[0]['url']
subprocess.run(['curl', '-s', '-o', out, u], check=True)
json.dump({'out': out, 'model': model, 'prompt': prompt, 'refs': refs, 'seconds': round(time.time() - t0, 1), 'url': u},
          open(os.path.splitext(out)[0] + '.json', 'w'), indent=2)
print(f'  {out} {os.path.getsize(out) // 1024}KB in {time.time() - t0:.0f}s via {model}')

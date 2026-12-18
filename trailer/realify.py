import fal_client, json, sys, os, requests, concurrent.futures as cf
from PIL import Image
URLS=json.load(open('refs/fal-urls.json'))
CHAR="""Convert this into a HYPER-REALISTIC live-action photograph of the same character: a real human actor with a real photographed face, real skin pores, real eyelashes and real hair strands, in a real, physically built costume, shot on a cinema camera with an 85mm lens, shallow depth of field, cinematic dark-fantasy key light (warm fire from one side, cold teal-cyan rim from the other). Real skin with pores and micro-detail, real fabric weave, real worn leather, real metal with scratches and true specular, real hair strands, real wood and rope. Keep EXACTLY the same pose, framing, facing direction, silhouette, colours, outfit, weapon, headwear and every distinctive design element; keep the pure black background. No cartoon, no CGI, no 3D-render look, no smooth plastic skin, no anime. Photorealistic, film still, 8K detail."""
CREATURE="""Convert this into a HYPER-REALISTIC live-action film still of the same creature as a practical-effects movie monster photographed on set: real prosthetics, silicone skin with pores and veins, real bone, real corroded metal, real cloth, shot on a cinema camera with cinematic dark-fantasy lighting (warm fire from one side, cold teal-cyan rim from the other). Keep EXACTLY the same pose, framing, facing direction, silhouette, colours, weapon and every distinctive design element; keep the pure black background. No cartoon, no CGI look, no smooth plastic surfaces, no anime. Photorealistic, film still, 8K detail."""
SCENE="""Convert this into a HYPER-REALISTIC photograph of the same location, shot on a cinema camera as a dark-fantasy film set: real weathered stone, real wet wood grain, real rust, real moss, real fog and volumetric light, real fire and embers, true photographic exposure with deep crushed shadows. Keep EXACTLY the same composition, camera angle, layout, objects and colour palette. No painting look, no CGI look, no cartoon, no text or writing anywhere. Photorealistic, film still, 8K detail."""
KIND={'fal-01-character.jpg':CHAR,'fal-06-extra-2.jpg':CHAR,'fal-09-extra-5.jpg':CHAR,
      'fal-05-extra-1.jpg':CREATURE,'fal-07-extra-3.jpg':CREATURE,'fal-08-extra-4.jpg':CREATURE}
def prompt_for(f): return KIND.get(f, SCENE)
def run(model, f, outdir):
    p=prompt_for(f); url=URLS[f]
    if model.startswith('fal-ai/nano-banana'):
        args={"prompt":p,"image_urls":[url],"num_images":1,"output_format":"jpeg","aspect_ratio":"auto","resolution":"2K"} if 'pro' in model else {"prompt":p,"image_urls":[url],"num_images":1,"output_format":"jpeg"}
    elif 'seedream' in model:
        args={"prompt":p,"image_urls":[url],"num_images":1,"image_size":{"width":2048,"height":2048} if 'scene' not in f else {"width":2560,"height":1440},"enable_safety_checker":False}
    else:
        args={"prompt":p,"image_url":url,"output_format":"jpeg","safety_tolerance":"5"}
    r=fal_client.subscribe(model,arguments=args)
    imgs=r.get('images') or [r.get('image')]
    u=imgs[0]['url']; out=os.path.join(outdir,f)
    open(out,'wb').write(requests.get(u).content)
    json.dump({'model':model,'prompt':p,'result':r},open(out+'.json','w'),indent=1)
    print('OK',model,f,Image.open(out).size)
if __name__=='__main__':
    model=sys.argv[1]; outdir=sys.argv[2]; files=sys.argv[3:]
    os.makedirs(outdir,exist_ok=True)
    with cf.ThreadPoolExecutor(8) as ex:
        for f in files: ex.submit(run,model,f,outdir)

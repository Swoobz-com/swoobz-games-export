import fal_client, json, os
os.makedirs('output/skins-3d', exist_ok=True)
jobs = {}
for who, src in {'thief':'output/template-v7/sprites/hero_thief.png','warden':'output/template-v6/sprites/buster_warden.png','ghost':'output/template-v4/sprites/mon_cyan.png'}.items():
    url = fal_client.upload_file(src)
    h = fal_client.submit('fal-ai/trellis-2', arguments={'image_url': url, 'texture_size': 2048, 'decimation_target': 100000, 'remesh': True, 'resolution': 1024})
    jobs[who] = {'request_id': h.request_id, 'image_url': url}
    print(who, h.request_id)
json.dump(jobs, open('output/skins-3d/jobs.json','w'), indent=1)

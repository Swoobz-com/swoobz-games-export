import json, sys, os, requests, mimetypes
cfg = json.load(open('C:/Users/Erstr/.claude.json'))
KEY = cfg['mcpServers']['fal-ai']['headers']['Authorization'].split(' ',1)[1]
assert KEY, 'no FAL_KEY found'
H = {'Authorization': f'Key {KEY}'}
out = {}
for p in sys.argv[1:]:
    fn = os.path.basename(p)
    r = requests.post('https://rest.alpha.fal.ai/storage/upload/initiate',
                      headers={**H, 'Content-Type': 'application/json'},
                      json={'file_name': fn, 'content_type': 'image/png'})
    if r.status_code >= 400:
        print('INITIATE FAIL', r.status_code, r.text[:400]); sys.exit(2)
    j = r.json()
    with open(p, 'rb') as f:
        r2 = requests.put(j['upload_url'], data=f.read(), headers={'Content-Type': 'image/png'})
    if r2.status_code >= 400:
        print('PUT FAIL', r2.status_code, r2.text[:400]); sys.exit(3)
    out[fn] = j['file_url']
print(json.dumps(out, indent=1))

"""Copy verifier instruments into maker-owned r3/check; do not alter verifier originals.
Only renderer import, image folder, and expected maker-frame folder differ.
"""
from pathlib import Path
import json,hashlib
H=Path(__file__).resolve().parent;src=H/'verify/round2';dst=H/'r3/check';dst.mkdir(exist_ok=True)
changes=[]
for name in ['render.mjs','cyan_r2_measure.py']:
 s=(src/name).read_text(encoding='utf-8');orig=s
 if name=='render.mjs':
  s=s.replace("../../renderer-library.mjs","../../renderer-r3-library.mjs")
  s=s.replace("imagesDir:path.join(H,'images')","imagesDir:path.join(H,'images-matte-v2')")
 else:s=s.replace("H/'r2/full'","H/'r3/full'")
 (dst/name).write_text(s,encoding='utf-8',newline='\n');changes.append({'file':name,'source_md5':hashlib.md5((src/name).read_bytes()).hexdigest(),'changes':'renderer import + matte images directory' if name=='render.mjs' else 'maker comparison r2/full -> r3/full; no formula changes'})
(dst/'copy-provenance.json').write_text(json.dumps(changes,indent=2)+'\n',encoding='utf-8',newline='\n')
# The output-local stdio server exposes the same tool schema and the corrected body rasterizer.
s=(H/'renderer-r3-library.mjs').read_text(encoding='utf-8')
s=s.replace('export { loadSkeleton, pose, drawSkeleton, createCanvas, renderFrame };','var transport = new StdioServerTransport();\nawait server.connect(transport);\nconsole.error("[spine-mcp-r3 single-pass-body] ready");')
(H/'renderer-r3-server.mjs').write_text(s,encoding='utf-8',newline='\n')
recipe={'file':str(H/'cyan.json'),'verbose':True,'steps':[{'tool':'spine_load'},{'tool':'spine_summary'},{'tool':'spine_render_sequence','animation':'idle','skin':'side','fps':30,'width':600,'height':560,'scale':5,'fitSetupPose':True,'imagesDir':str(H/'images-matte-v2'),'outDir':str(H/'r3/mcp-proof'),'prefix':'f'}]}
(H/'recipe_cyan.json').write_text(json.dumps(recipe,indent=2)+'\n',encoding='utf-8',newline='\n')
print('Copied scorers; generated local same-schema MCP adapter and matte recipe.')

"""Generate R4 render/scoring drivers by explicit path-only changes in archived instruments."""
from pathlib import Path
import json,hashlib
H=Path(__file__).resolve().parent;V=H/'r4';C=V/'check';C.mkdir(exist_ok=True)
provenance=[]
for source,dest,replacements in [
 (H/'r3/archive/render_r3.mjs',H/'render_r4.mjs',[("./renderer-r3-library.mjs","./renderer-r4-library.mjs"),("'r3'","'r4'")]),
 (H/'r3/archive/measure_r3.py',H/'measure_reused_r4.py',[("V=H/'r3'","V=H/'r4'"),("r3 f{f:02d}","r4 f{f:02d}")]),
 (H/'verify/round3/render.mjs',C/'render.mjs',[("../../renderer-r3-library.mjs","../../renderer-r4-library.mjs")]),
 (H/'verify/round3/geometry.mjs',C/'geometry.mjs',[]),
 (H/'verify/round3/cyan_measure.py',C/'cyan_measure.py',[("H/'r3/full'","H/'r4/full'")]),
 (H/'verify/round3/fidelity_detail.py',C/'fidelity_detail.py',[])]:
 s=source.read_text(encoding='utf-8')
 for old,new in replacements:
  assert old in s,(source,old);s=s.replace(old,new)
 dest.write_text(s,encoding='utf-8',newline='\n');provenance.append({'source':str(source),'source_md5':hashlib.md5(source.read_bytes()).hexdigest(),'output':str(dest),'changes':replacements})
(V/'instrument-provenance.json').write_text(json.dumps(provenance,indent=2)+'\n',encoding='utf-8',newline='\n')
recipe={'file':str(H/'cyan.json'),'verbose':True,'steps':[{'tool':'spine_load'},{'tool':'spine_summary'},{'tool':'spine_render_sequence','animation':'idle','skin':'side','fps':30,'width':600,'height':560,'scale':5,'fitSetupPose':True,'imagesDir':str(H/'images-matte-v2'),'outDir':str(V/'mcp-proof'),'prefix':'f'}]}
(H/'recipe_cyan.json').write_text(json.dumps(recipe,indent=2)+'\n',encoding='utf-8',newline='\n')
print('Prepared R4 drivers; no source instrument or JSON deformation changed.')

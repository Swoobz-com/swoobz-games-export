"""Freeze inputs and expose the installed MCP renderer without starting a server.
All generated files stay beside this script. No engine or approved source writes.
"""
from pathlib import Path
import json, shutil, hashlib
HERE = Path(__file__).resolve().parent
PROJECT = HERE.parents[2]
OLD = PROJECT / 'output/spine-s41/cyan'
SERVER = Path('C:/Users/Erstr/projects/yokai-reels-spine/spine-mcp/spine-mcp.mjs')
def dump(name, data):
    (HERE/name).write_text(json.dumps(data, indent=2)+'\n', encoding='utf-8', newline='\n')
for directory in ['images', 'parts']:
    shutil.copytree(OLD/directory, HERE/directory, dirs_exist_ok=True)
(HERE/'source').mkdir(exist_ok=True)
for name in ['cyan.json', '_build.py', '_deliver.py', 'parts.json']:
    shutil.copy2(OLD/name, HERE/'source'/name)
shutil.copy2(OLD/'parts.json', HERE/'parts.json')
shutil.copy2(OLD.parent/'cast-config.json', HERE/'source/cast-config.json')
files = [OLD/'cyan.json', OLD/'_build.py', OLD/'parts.json', *sorted((OLD/'images').glob('*.png'))]
dump('source-hashes.json', {str(p): hashlib.md5(p.read_bytes()).hexdigest() for p in files})
s = SERVER.read_text(encoding='utf-8')
s = s.replace('from "@napi-rs/canvas"', 'from "file:///C:/Users/Erstr/projects/yokai-reels-spine/spine-mcp/node_modules/@napi-rs/canvas/index.js"')
end = 'var transport = new StdioServerTransport();\nawait server.connect(transport);\nconsole.error("[spine-mcp] ready");'
assert end in s
s = s.replace(end, 'export { loadSkeleton, pose, drawSkeleton, createCanvas, renderFrame };')
(HERE/'renderer-library.mjs').write_text(s, encoding='utf-8', newline='\n')
steps = [
 {'tool':'spine_new','spineVersion':'4.2.43'},
 {'tool':'spine_add_bone','name':'test','parent':'root'},
 {'tool':'spine_add_slot','name':'body','bone':'test'},
 {'tool':'spine_add_region','slot':'body','name':'body','path':'body','width':40,'height':32,'setAsDefault':True},
 {'tool':'spine_save'},
 {'tool':'spine_render_sequence','outDir':str(HERE/'smoke/frames'),'prefix':'f','duration':2/30,'fps':30,'width':150,'height':140,'scale':2.5,'fitSetupPose':True,'imagesDir':str(HERE/'images')}
]
dump('recipe-smoke.json', {'file':str(HERE/'smoke.json'),'verbose':True,'steps':steps})
print('Frozen source inputs; renderer adapter extracted; smoke recipe ready.')

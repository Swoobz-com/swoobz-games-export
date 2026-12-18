# vlight.py <root> <xlplay_override>  light mutant root: js copied (+override), junctions into v6/base for the rest (never deletes)
import os, sys, shutil, subprocess
SCR = r"C:\Users\Erstr\AppData\Local\Temp\claude\a69e7365727ef6d6\a8f85009-c991-4438-8edf-0965e0db17a2\scratchpad\v6"
BASE = os.path.join(SCR, "base")
root, override = sys.argv[1], sys.argv[2]
if os.path.exists(root) and os.listdir(root): sys.exit("root exists: " + root)
os.makedirs(os.path.join(root, "output", "hit-visible"), exist_ok=True)
shutil.copytree(os.path.join(BASE, "js"), os.path.join(root, "js"))
for f in ("boardxl.html", "serve.mjs"): shutil.copy2(os.path.join(BASE, f), os.path.join(root, f))
def J(link, tgt):
    r = subprocess.run(["cmd", "/c", "mklink", "/J", os.path.normpath(link), os.path.normpath(tgt)], capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr)
J(os.path.join(root, "assets"), os.path.join(BASE, "assets"))
J(os.path.join(root, "characterpacman"), os.path.join(BASE, "characterpacman"))
J(os.path.join(root, "output", "font"), os.path.join(BASE, "output", "font"))
J(os.path.join(root, "output", "rope-preview"), os.path.join(BASE, "output", "rope-preview"))
shutil.copy2(override, os.path.join(root, "js", "xlplay.js"))
print("light root ready", root)

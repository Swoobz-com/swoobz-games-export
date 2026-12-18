# mklight.py <root> <xlplay_override>   light mutant root: js copied (+override), junctions to root-base for the rest
import os, sys, shutil, subprocess
SCR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(SCR, "root-base")
root, override = sys.argv[1], sys.argv[2]
if os.path.exists(root) and os.listdir(root): sys.exit("root exists: " + root)
os.makedirs(os.path.join(root, "output", "hit-visible"), exist_ok=True)
shutil.copytree(os.path.join(BASE, "js"), os.path.join(root, "js"))
for f in ("boardxl.html", "serve.mjs"): shutil.copy2(os.path.join(BASE, f), os.path.join(root, f))
def J(link, tgt):
    r = subprocess.run(["cmd", "/c", "mklink", "/J", link, tgt], capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr)
J(os.path.join(root, "assets"), os.path.join(BASE, "assets"))   # chain: junction to a junction target is fine
J(os.path.join(root, "characterpacman"), os.path.join(BASE, "characterpacman"))
J(os.path.join(root, "output", "font"), os.path.join(BASE, "output", "font"))
J(os.path.join(root, "output", "rope-preview"), os.path.join(BASE, "output", "rope-preview"))
shutil.copy2(override, os.path.join(root, "js", "xlplay.js"))
print("light root ready", root)

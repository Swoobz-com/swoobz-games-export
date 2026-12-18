# mkroot.py <root> [xlplay_override]
# Builds a scratch game root: real copies of js/, boardxl.html, serve.mjs, output/font, output/rope-preview,
# characterpacman/ (+ route JSON from git HEAD), a junction to the worktree's assets/. Never deletes anything.
import os, sys, shutil, subprocess
WT = r"C:\Users\Erstr\swoobz-work\swoobah-env-world\swoobah-man"
GITTOP = r"C:\Users\Erstr\swoobz-work\swoobah-env-world"
root = sys.argv[1]
override = sys.argv[2] if len(sys.argv) > 2 else None
if os.path.exists(root) and os.listdir(root):
    sys.exit("root exists and is not empty: " + root)
os.makedirs(root, exist_ok=True)
shutil.copytree(os.path.join(WT, "js"), os.path.join(root, "js"))
for f in ("boardxl.html", "serve.mjs"):
    shutil.copy2(os.path.join(WT, f), os.path.join(root, f))
os.makedirs(os.path.join(root, "output"), exist_ok=True)
for d in ("font", "rope-preview"):
    shutil.copytree(os.path.join(WT, "output", d), os.path.join(root, "output", d))
os.makedirs(os.path.join(root, "output", "hit-visible"), exist_ok=True)
shutil.copytree(os.path.join(WT, "characterpacman"), os.path.join(root, "characterpacman"))
route = subprocess.run(["git", "-C", GITTOP, "show", "HEAD:swoobah-man/characterpacman/route-xl-tim-57x29.json"], capture_output=True, check=True).stdout
open(os.path.join(root, "characterpacman", "route-xl-tim-57x29.json"), "wb").write(route)
r = subprocess.run(["cmd", "/c", "mklink", "/J", os.path.join(root, "assets"), os.path.join(WT, "assets")], capture_output=True, text=True)
print(r.stdout.strip(), r.stderr.strip())
if override:
    shutil.copy2(override, os.path.join(root, "js", "xlplay.js"))
print("root ready", root)

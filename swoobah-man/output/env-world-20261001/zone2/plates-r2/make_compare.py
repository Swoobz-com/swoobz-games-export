"""Side-by-side pose sheets: round 1 (verifier's A3 sheet, copied from verify-verotty, read-only) above round 2 (vrun/ = verifier's v_s01.py run on the new files)."""
import numpy as np, os
from PIL import Image, ImageDraw
H = os.path.dirname(os.path.abspath(__file__)); V = os.path.normpath(f'{H}/../verify-verotty')
for nm in ('A3_ghost_poses_3x', 'A3_ghost_poses_1x_nn3', 'A3_phone042_poses_view3x'):
    a = Image.open(f'{V}/{nm}.png').convert('RGB'); b = Image.open(f'{H}/vrun/{nm}.png').convert('RGB')
    w = max(a.width, b.width); out = Image.new('RGB', (w, a.height + b.height + 40), (20, 20, 20)); d = ImageDraw.Draw(out)
    d.text((4, 3), 'ROUND 1 (S01.r1 + S01-under.r1) - verifier sheet', fill=(255, 255, 0)); out.paste(a, (0, 20))
    d.text((4, a.height + 23), 'ROUND 2 (new S01 + S01-under) - same script, same poses', fill=(0, 255, 0)); out.paste(b, (0, a.height + 40))
    out.save(f'{H}/CMP_{nm}.png')

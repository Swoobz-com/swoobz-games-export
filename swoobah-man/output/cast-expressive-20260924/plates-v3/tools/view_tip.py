import numpy as np, json
from PIL import Image
from p3lib import *
from thief_lib import transform
d = os.path.join(TMP, 'tip'); st = json.load(open(os.path.join(d, 'tip.json')))
tip = load(os.path.join(d, 'tip_canvas.png')); notip = load(os.path.join(d, 'notip_canvas.png'))
def over(top, bot):
    a = top[..., 3:] / 255; b = bot[..., 3:] / 255; ao = a + b * (1 - a)
    rgb = np.where(ao > 1e-6, (top[..., :3] * a + bot[..., :3] * b * (1 - a)) / np.maximum(ao, 1e-6), 0)
    return np.concatenate([rgb, ao * 255], -1)
tiles = []
for ang in (0, -14, -24, 10, 24):
    t = transform(tip, st['pivot_plate_px'], rot_deg=ang)   # thief_lib +deg = CCW as seen = Spine +deg (y up)
    c = over(t, notip); g = on_grey(c, 60)
    tiles.append(Image.fromarray(g[0:120, 190:330].astype(np.uint8)).resize((560, 480), Image.LANCZOS))
tiles.append(Image.fromarray(on_grey(notip, 60)[0:120, 190:330].astype(np.uint8)).resize((560, 480), Image.LANCZOS))
o = Image.new('RGB', (560 * len(tiles), 480)); [o.paste(t, (i * 560, 0)) for i, t in enumerate(tiles)]; o.save(os.path.join(TMP, 'v_tiprot.png'))

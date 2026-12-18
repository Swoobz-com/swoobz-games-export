"""SWOOB KENO r3 rigs: `cannon_<corner>` (x6) + `impact`, built through spine-mcp (Spine 4.3 JSON).

Beat sheet: docs/HIT-RULES-D14.md section 2.1 (cannon + impact), 2.2 (turbo). 30 fps, times in seconds.

Stages (run in this order, each is idempotent):
    python build_rig.py plates    -> images/  (copies of art/r3/gun + art/r3/fx plates, procedural FX)
    python build_rig.py recipes   -> recipes/recipe_<skeleton>.json   (structure + animation, one process each)
    node tools/drive_spine.mjs recipes/recipe_cannon_tl.json   (x6 corners) + recipes/recipe_impact.json
    python build_rig.py atlas     -> swoob_rig.atlas + swoob_rig.png  (web-runtime atlas, straight alpha)
    python build_rig.py preview   -> render/_json/*.json + recipes/recipe_render_*.json (render-only copies)
    node tools/drive_spine.mjs recipes/recipe_render_<...>.json
    python measure_rig.py         (downsample, composite in situ, sheets, gifs, pixel gates)
    node measure_rig.mjs          (spine-core 4.3.13 trace instrument: V30 / V31 / V32)

GEOMETRY (the one table that decides the axis)
  Every cannon is rigged in its OWN BARREL FRAME: local +X = breech -> muzzle, 100 units = barrel length L
  (cascabel knob to muzzle mouth, measured on the plate). The root bone carries the per-corner rotation
  theta (barrel direction, Spine y-up degrees), the scale L/100 (plate px per unit) and a mirror m (+1/-1)
  that makes the barrel kick read "up / outward" on screen for every corner. Because of that, the
  animation blocks of all six files are byte-identical, and "-18 % of barrel length along the axis" is
  literally translate x = -18 for every corner.

  The recoil axis is the MEASURED barrel axis (muzzle and knob picked on 4x grid renders, +-2 px), NOT
  measure.json's `recoil_axis`: on these plates measure.json's bl/br vectors point TOWARD the muzzle
  (recoil along them drives the gun forward) and its tl/tr vectors are ~105 deg off the barrel. See
  WIRING.md "Axis" for the numbers.

WEIGHTS: none (no meshes, no deform). Every moving part is a whole region on a bone.
"""
import json
import math
import os
import shutil
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.abspath(__file__)).replace("\\", "/")
R3 = os.path.dirname(ROOT)
IMAGES = ROOT + "/images"
RECIPES = ROOT + "/recipes"
RENDER = ROOT + "/render"
FPS = 30.0

# --------------------------------------------------------------------------------------------- #
# per-corner geometry (plate px of art/r3/gun/gun_<c>.png, image y-down)
# --------------------------------------------------------------------------------------------- #
# M = muzzle-mouth centre, K = cascabel knob centre. Picked on grid renders at 4x (desktop) / 2x (phone).
# tr is the least certain: its barrel is painted as a thin rod with a hook at the tip (+-4 px).
POINTS = {
    "tl": ((24, 6), (126, 108)),
    "tr": ((172, 28), (78, 118)),
    "bl": ((3, 103), (157, 11)),
    "br": ((213, 126), (43, 47)),
    "left": ((72, 10), (132, 331)),
    "right": ((102, 11), (42, 329)),
}
# kick mirror: +1 = positive barrel rotation is CCW on screen. Chosen so the +4 deg kick lifts the
# muzzle toward screen-up (desktop) / outward (phone) on every corner.
MIRROR = {"tl": -1, "tr": 1, "bl": -1, "br": 1, "left": 1, "right": -1}
BASE = {"tl": "desktop", "tr": "desktop", "bl": "desktop", "br": "desktop", "left": "phone", "right": "phone"}
PLATE_SCALE = {"desktop": 2304 / 1440, "phone": 1.0}   # plate px per measure.json view px
PIVOT_FRAC = 0.35       # trunnion: 35 % of the barrel from the knob. Root bone = this point.
CORNERS = list(POINTS)


def corner_geom(c):
    meas = {d["corner"]: d for d in json.load(open(R3 + "/gun/measure.json"))}[c]
    sc = PLATE_SCALE[BASE[c]]
    rx0, ry0 = [int(round(v * sc)) for v in meas["roi"][:2]]
    ox, oy = rx0 + meas["cut_bbox_in_roi"][0], ry0 + meas["cut_bbox_in_roi"][1]
    w, h = Image.open(R3 + f"/gun/gun_{c}.png").size
    (mx, my), (kx, ky) = POINTS[c]
    L = math.hypot(mx - kx, my - ky)
    ux, uy = (mx - kx) / L, (my - ky) / L                     # image y-down, breech -> muzzle
    theta = math.degrees(math.atan2(-uy, ux))                 # Spine y-up
    # integer pivot so the in-situ composite and the attachment math share a pixel grid
    px_local = round(kx + PIVOT_FRAC * (mx - kx))
    py_local = round(ky + PIVOT_FRAC * (my - ky))
    P = (ox + px_local, oy + py_local)                        # base-plate px
    muz_units = ((mx - px_local) * ux + (my - py_local) * uy) / L * 100.0
    return dict(corner=c, base=BASE[c], plate_origin=(ox, oy), plate_size=(w, h), L=round(L, 3),
                axis_img=(round(ux, 4), round(uy, 4)), recoil_img=(round(-ux, 4), round(-uy, 4)),
                theta=round(theta, 4), s=round(L / 100.0, 6), m=MIRROR[c], pivot_plate=P,
                pivot_local=(px_local, py_local), muzzle_units=round(muz_units, 3),
                measure_json_axis=meas["recoil_axis"])


def gun_attachment(g):
    """Region transform (in the barrel bone frame) that puts the plate back EXACTLY where it was cut:
    root (R(theta) diag(s, m s)) x attachment (R(-m theta) diag(1/s, m/s)) = identity."""
    ox, oy = g["plate_origin"]
    w, h = g["plate_size"]
    cx, cy = ox + w / 2.0, oy + h / 2.0
    dx, dy = cx - g["pivot_plate"][0], -(cy - g["pivot_plate"][1])     # y-up
    t = math.radians(-g["theta"])
    lx = (math.cos(t) * dx - math.sin(t) * dy) / g["s"]
    ly = (math.sin(t) * dx + math.cos(t) * dy) * g["m"] / g["s"]
    return dict(x=round(lx, 4), y=round(ly, 4), rotation=round(-g["m"] * g["theta"], 4),
                scaleX=round(1.0 / g["s"], 6), scaleY=round(g["m"] / g["s"], 6), width=w, height=h)


# --------------------------------------------------------------------------------------------- #
# key tables (seconds). tau = clip time; the FIRE frame t0 is at tau = ANT.
# --------------------------------------------------------------------------------------------- #
# carriage translate x in % of barrel length (+ = toward the muzzle), barrel kick in degrees.
FIRE = dict(
    ANT=0.060,
    carriage=[(0.000, 0.0, "easeIn"), (0.060, 2.0, "easeOut"), (0.140, -18.0, "easeInOut"),
              (0.260, 4.0, "easeInOut"), (0.320, 0.0, None)],
    barrel=[(0.000, 0.0, "easeIn"), (0.060, 1.5, "easeOut"), (0.140, 4.0, "easeInOut"),
            (0.260, 0.0, "linear"), (0.320, 0.0, None)],
    # muzzle_0 at t0, _1 at +33.3, _2 at +66.7, off at +100 (spec rows 0 -> 100)
    muzzle=[(0.000, None), (0.060, "muzzle_0"), (0.060 + 1 / 30, "muzzle_1"),
            (0.060 + 2 / 30, "muzzle_2"), (0.160, None), (0.320, None)],
    END=0.320,
)
# TURBO: shot step 150 ms, first-shot delay 40 ms -> anticipation 40, the whole clip ends at 145 ms
# (5 ms under the spacing). The muzzle flipbook (0/33/67/100 after t0), the recoil PEAK (-18 %), the
# kick (+4 deg) and the overshoot (+4 %) are identical to `fire`; only the return is compressed.
FIRE_TURBO = dict(
    ANT=0.040,
    carriage=[(0.000, 0.0, "easeIn"), (0.040, 2.0, "easeOut"), (0.080, -18.0, "easeInOut"),
              (0.115, 4.0, "easeInOut"), (0.145, 0.0, None)],
    barrel=[(0.000, 0.0, "easeIn"), (0.040, 1.5, "easeOut"), (0.080, 4.0, "easeInOut"),
            (0.115, 0.0, "linear"), (0.145, 0.0, None)],
    muzzle=[(0.000, None), (0.040, "muzzle_0"), (0.040 + 1 / 30, "muzzle_1"),
            (0.040 + 2 / 30, "muzzle_2"), (0.140, None), (0.145, None)],
    END=0.145,
)
# prefers-reduced-motion: muzzle on/off stepped, no recoil translation (spec 2.1 rig contract)
FIRE_REDUCED = dict(ANT=0.060, carriage=[(0.0, 0.0, "linear"), (0.320, 0.0, None)],
                    barrel=[(0.0, 0.0, "linear"), (0.320, 0.0, None)],
                    muzzle=[(0.000, None), (0.060, "muzzle_0"), (0.160, None), (0.320, None)],
                    END=0.320)
# directional puff, started at the FIRE frame t0 on its own track; spawns +16 ms, dissipates 420 ms.
PUFF = dict(appear=0.016, end=0.436,
            alpha=[(0.0, 0.0, "stepped"), (0.016, 0.85, "linear"), (0.120, 0.70, "easeIn"),
                   (0.436, 0.0, None)],
            drift=[(0.0, 0.0, "stepped"), (0.016, 0.0, "easeOut"), (0.436, 45.0, None)],
            scale=[(0.0, 0.45, "stepped"), (0.016, 0.45, "easeOut"), (0.436, 1.0, None)])
PUFF_SLOTS = ["puff_a", "puff_b", "puff_c"]      # round-robin per gun: 436 ms life / 150 ms turbo step = 3

MUZ_FWD = 2.0                  # the muzzle is 2 % forward at t0 (anticipation dip) - flash anchors there
FLASH_LEN_UNITS = 75.0         # muzzle_1's flame (163 px) = 75 % of the barrel (55 read as a spark on the sheet)
FLASH_K = FLASH_LEN_UNITS / 163.0
PUFF_K = 64.0 / 128.0          # puff plate 128 px long -> 64 % of the barrel at full size (40 read as a dash)

# impact: 100 units = one cell width, origin = contact point (cell centre)
HIT = dict(END=0.240)
SPLASH = dict(END=0.300)
BURST_K = 62.0 / 163.0         # long flames reach 62 % of a cell width (45 read as a white spark)
BURST_LONG = [90.0, 210.0, 330.0]
BURST_SHORT = [30.0, 150.0, 270.0]
SHARDS = [  # (end angle deg, end radius units, spin deg, plate)
    (20.0, 62.0, 210.0, 0), (95.0, 70.0, -180.0, 1), (165.0, 60.0, 240.0, 2),
    (235.0, 68.0, -220.0, 3), (310.0, 64.0, 190.0, 4)]
RING_K = 100.0 / 256.0
SPLASH_K = 100.0 / 155.0       # splash_3's ring (~155 px across) = one cell width
SPRAY_K = 80.0 / 160.0


def r6(x):
    return round(x, 6)


# --------------------------------------------------------------------------------------------- #
# stage: plates
# --------------------------------------------------------------------------------------------- #
def _save_rgba(arr_rgb, alpha, path):
    a = np.clip(alpha, 0, 1)
    rgb = np.clip(arr_rgb, 0, 255).astype(np.uint8)
    Image.fromarray(np.dstack([rgb, (a * 255 + 0.5).astype(np.uint8)]), "RGBA").save(path)


def plates():
    os.makedirs(IMAGES, exist_ok=True)
    for c in CORNERS:
        shutil.copy2(R3 + f"/gun/gun_{c}.png", IMAGES + f"/gun_{c}.png")
    for n in ["muzzle_0", "muzzle_1", "muzzle_2", "splash_0", "splash_1", "splash_2", "splash_3"]:
        shutil.copy2(R3 + f"/fx/{n}.png", IMAGES + f"/{n}.png")
    rng = np.random.default_rng(1409)

    # shock ring: gaussian annulus, warm white, continuous falloff (gotcha 23)
    n = 256
    yy, xx = np.mgrid[0:n, 0:n] + 0.5
    r = np.hypot(xx - n / 2, yy - n / 2)
    a = 0.95 * np.exp(-((r - 112.0) / 7.5) ** 2) + 0.18 * np.exp(-((r - 100.0) / 18.0) ** 2)
    a[r > 127] = 0
    _save_rgba(np.dstack([np.full((n, n), 255.0), np.full((n, n), 238.0), np.full((n, n), 205.0)]), a,
               IMAGES + "/ring.png")

    # puff: elongated soft cloud along +x, three lobes, light warm grey
    w, h = 128, 64
    yy, xx = np.mgrid[0:h, 0:w] + 0.5
    a = np.zeros((h, w))
    for cx, cy, sx, sy, amp in ((44, 32, 26, 16, 0.85), (64, 31, 28, 18, 0.8), (86, 33, 24, 15, 0.6)):   # overlapping: 3 separated lobes read as a dotted line
        a = np.maximum(a, amp * np.exp(-(((xx - cx) / sx) ** 2 + ((yy - cy) / sy) ** 2)))
    a[a < 0.02] = 0
    shade = 205 + 30 * np.exp(-(((yy - 24) / 16) ** 2))
    _save_rgba(np.dstack([shade, shade, shade - 8]), a, IMAGES + "/puff.png")

    # spray (miss water column seen from above): white-cyan core + droplet crown
    n = 160
    yy, xx = np.mgrid[0:n, 0:n] + 0.5
    r = np.hypot(xx - 80, yy - 80)
    a = 0.85 * np.exp(-(r / 17.0) ** 2)
    for i in range(28):
        ang = 2 * math.pi * i / 28 + rng.uniform(-0.1, 0.1)
        rad = rng.uniform(26, 62)
        dx, dy = 80 + rad * math.cos(ang), 80 + rad * math.sin(ang)
        size = rng.uniform(1.8, 3.4)
        a = np.maximum(a, 0.9 * np.exp(-(((xx - dx) ** 2 + (yy - dy) ** 2) / size ** 2)))
    _save_rgba(np.dstack([np.full((n, n), 232.0), np.full((n, n), 248.0), np.full((n, n), 250.0)]), a,
               IMAGES + "/spray.png")

    # wood shards: five fixed splinter polygons, drawn at 4x and box-downsampled
    for i in range(5):
        W4, H4 = 44 * 4, 18 * 4
        im = Image.new("RGBA", (W4, H4), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        k = rng.uniform(0.8, 1.2)
        pts = [(4, H4 * 0.55), (W4 * 0.25, H4 * rng.uniform(0.15, 0.3)), (W4 * 0.62, H4 * 0.12),
               (W4 - 4, H4 * rng.uniform(0.35, 0.5)), (W4 * 0.7, H4 * 0.85), (W4 * 0.3, H4 * 0.9 * k)]
        d.polygon(pts, fill=(128, 78, 40, 255))
        d.line(pts[:4], fill=(226, 174, 112, 255), width=7)
        im = im.resize((44, 18), Image.BOX)
        im.save(IMAGES + f"/shard_{i}.png")
    Image.new("RGBA", (4, 4), (0, 0, 0, 0)).save(IMAGES + "/anchor.png")
    print("plates ->", IMAGES, sorted(os.listdir(IMAGES)))


# --------------------------------------------------------------------------------------------- #
# stage: recipes
# --------------------------------------------------------------------------------------------- #
def keyset(anim, target, kind, timeline, keys):
    return {"tool": "spine_set_keys", "animation": anim, "target": target, "targetKind": kind,
            "timeline": timeline, "keys": keys}


def vk(t, ease=None, **vals):
    d = {"time": r6(t)}
    d.update(vals)
    if ease:
        d["ease"] = ease
    return d


def att_keys(rows):
    return [vk(t, "stepped", name=n) for t, n in rows]


def fire_steps(anim, tab):
    s = [{"tool": "spine_create_animation", "name": anim, "overwrite": True}]
    s.append(keyset(anim, "carriage", "bone", "translate",
                    [vk(t, e, x=v, y=0.0) for t, v, e in tab["carriage"]]))
    s.append(keyset(anim, "barrel", "bone", "rotate", [vk(t, e, value=v) for t, v, e in tab["barrel"]]))
    s.append(keyset(anim, "muzzle", "slot", "attachment", att_keys(tab["muzzle"])))
    s.append({"tool": "spine_add_event_keys", "animation": anim,
              "events": [{"time": r6(tab["ANT"]), "name": "shot"}]})
    return s


def cannon_recipe(c):
    g = corner_geom(c)
    ga = gun_attachment(g)
    f = ROOT + f"/cannon_{c}.json"
    muz_x = r6(g["muzzle_units"] + MUZ_FWD)
    s = [{"tool": "spine_new", "fps": 30, "imagesPath": "./images", "spineVersion": "4.3.0"},
         {"tool": "spine_update_bone", "name": "root", "rotation": g["theta"],
          "scaleX": g["s"], "scaleY": r6(g["s"] * g["m"])},
         {"tool": "spine_add_bone", "name": "carriage", "parent": "root", "x": 0, "y": 0},
         {"tool": "spine_add_bone", "name": "barrel", "parent": "carriage", "x": 0, "y": 0},
         {"tool": "spine_add_bone", "name": "muzzle", "parent": "root", "x": muz_x, "y": 0}]
    for p in PUFF_SLOTS:
        s.append({"tool": "spine_add_bone", "name": p, "parent": "root", "x": muz_x, "y": 0})
    # slots back -> front
    s.append({"tool": "spine_add_slot", "name": "bounds_anchor", "bone": "root", "blend": "normal",
              "color": "ffffff00"})
    s.append({"tool": "spine_add_slot", "name": "gun", "bone": "barrel", "blend": "normal"})
    for p in PUFF_SLOTS:
        s.append({"tool": "spine_add_slot", "name": p, "bone": p, "blend": "normal"})
    s.append({"tool": "spine_add_slot", "name": "muzzle", "bone": "muzzle", "blend": "additive"})
    # attachments
    s.append({"tool": "spine_add_region", "slot": "bounds_anchor", "name": "anchor", "width": 4,
              "height": 4, "x": 0, "y": 0, "scaleX": 100, "scaleY": 100})
    s.append({"tool": "spine_add_region", "slot": "gun", "name": "gun", "path": f"gun_{c}", **ga})
    for i in range(3):
        s.append({"tool": "spine_add_region", "slot": "muzzle", "name": f"muzzle_{i}", "width": 192,
                  "height": 192, "x": r6(88 * FLASH_K - 6.0), "y": 0, "rotation": -90,
                  "scaleX": r6(FLASH_K), "scaleY": r6(FLASH_K), "setAsDefault": False})
    for p in PUFF_SLOTS:
        s.append({"tool": "spine_add_region", "slot": p, "name": "puff", "width": 128, "height": 64,
                  "x": 12, "y": 0, "scaleX": r6(PUFF_K), "scaleY": r6(PUFF_K), "setAsDefault": False})
    s.append({"tool": "spine_set_event", "name": "shot"})
    # animations
    s.append({"tool": "spine_create_animation", "name": "idle", "overwrite": True})
    s.append(keyset("idle", "carriage", "bone", "translate", [vk(0, x=0.0, y=0.0), vk(1.0, x=0.0, y=0.0)]))
    s.append(keyset("idle", "barrel", "bone", "rotate", [vk(0, value=0.0), vk(1.0, value=0.0)]))
    s.append(keyset("idle", "muzzle", "slot", "attachment", [vk(0, "stepped", name=None),
                                                              vk(1.0, "stepped", name=None)]))
    s += fire_steps("fire", FIRE)
    s += fire_steps("fire_turbo", FIRE_TURBO)
    s += fire_steps("fire_reduced", FIRE_REDUCED)
    for p in PUFF_SLOTS:
        s.append({"tool": "spine_create_animation", "name": p, "overwrite": True})
        s.append(keyset(p, p, "slot", "attachment", [vk(0, "stepped", name=None),
                                                     vk(PUFF["appear"], "stepped", name="puff"),
                                                     vk(PUFF["end"], "stepped", name=None)]))
        s.append(keyset(p, p, "slot", "alpha", [vk(t, e, value=v) for t, v, e in PUFF["alpha"]]))
        s.append(keyset(p, p, "bone", "translate", [vk(t, e, x=v, y=0.0) for t, v, e in PUFF["drift"]]))
        s.append(keyset(p, p, "bone", "scale", [vk(t, e, x=v, y=v) for t, v, e in PUFF["scale"]]))
    s.append({"tool": "spine_save", "pretty": True})
    s.append({"tool": "spine_validate"})
    return {"file": f, "verbose": False, "steps": s}, g


IMPACT_HIT_SLOTS = ([f"burst_L{i}" for i in range(3)] + [f"burst_S{i}" for i in range(3)] + ["ring"]
                    + [f"shard_{i}" for i in range(5)])
IMPACT_SPLASH_SLOTS = ["splash", "spray"]


def impact_recipe():
    f = ROOT + "/impact.json"
    s = [{"tool": "spine_new", "fps": 30, "imagesPath": "./images", "spineVersion": "4.3.0"}]
    for b in ("splash", "spray", "burst", "ring"):
        s.append({"tool": "spine_add_bone", "name": b, "parent": "root", "x": 0, "y": 0})
    for i in range(5):
        s.append({"tool": "spine_add_bone", "name": f"shard_{i}", "parent": "root", "x": 0, "y": 0})
    s.append({"tool": "spine_add_slot", "name": "bounds_anchor", "bone": "root", "blend": "normal",
              "color": "ffffff00"})
    s.append({"tool": "spine_add_slot", "name": "splash", "bone": "splash", "blend": "normal"})
    s.append({"tool": "spine_add_slot", "name": "spray", "bone": "spray", "blend": "normal"})
    for i in range(3):
        s.append({"tool": "spine_add_slot", "name": f"burst_L{i}", "bone": "burst", "blend": "additive"})
    for i in range(3):
        s.append({"tool": "spine_add_slot", "name": f"burst_S{i}", "bone": "burst", "blend": "additive"})
    s.append({"tool": "spine_add_slot", "name": "ring", "bone": "ring", "blend": "additive"})
    for i in range(5):
        s.append({"tool": "spine_add_slot", "name": f"shard_{i}", "bone": f"shard_{i}", "blend": "normal"})
    s.append({"tool": "spine_add_region", "slot": "bounds_anchor", "name": "anchor", "width": 4,
              "height": 4, "x": 0, "y": 0, "scaleX": 75, "scaleY": 75})
    for i in range(4):
        s.append({"tool": "spine_add_region", "slot": "splash", "name": f"splash_{i}", "width": 160,
                  "height": 160, "scaleX": r6(SPLASH_K), "scaleY": r6(SPLASH_K), "setAsDefault": False})
    s.append({"tool": "spine_add_region", "slot": "spray", "name": "spray", "width": 160, "height": 160,
              "scaleX": SPRAY_K, "scaleY": SPRAY_K, "setAsDefault": False})
    for group, angles, plate, base_len in (("L", BURST_LONG, "muzzle_1", 88), ("S", BURST_SHORT, "muzzle_0", 88)):
        for i, ang in enumerate(angles):
            off = base_len * BURST_K - 2.0
            s.append({"tool": "spine_add_region", "slot": f"burst_{group}{i}", "name": "flame",
                      "path": plate, "width": 192, "height": 192,
                      "x": r6(off * math.cos(math.radians(ang))), "y": r6(off * math.sin(math.radians(ang))),
                      "rotation": r6(ang - 90.0), "scaleX": r6(BURST_K), "scaleY": r6(BURST_K),
                      "setAsDefault": False})
    s.append({"tool": "spine_add_region", "slot": "ring", "name": "ring", "width": 256, "height": 256,
              "scaleX": r6(RING_K), "scaleY": r6(RING_K), "setAsDefault": False})
    for i, (ang, _rad, _spin, plate) in enumerate(SHARDS):
        s.append({"tool": "spine_add_region", "slot": f"shard_{i}", "name": "shard", "path": f"shard_{plate}",
                  "width": 44, "height": 18, "rotation": ang, "scaleX": 0.34, "scaleY": 0.34,
                  "setAsDefault": False})

    # ---- hit ---- (t0 = landing frame; hit-stop 0..60 is IN the clip: nothing moves before 60 ms)
    A = "hit"
    E = HIT["END"]
    s.append({"tool": "spine_create_animation", "name": A, "overwrite": True})
    for sl in IMPACT_SPLASH_SLOTS:          # reuse safety: the other variant's slots are forced hidden
        s.append(keyset(A, sl, "slot", "attachment", [vk(0, "stepped", name=None), vk(E, "stepped", name=None)]))
    for sl in [f"burst_L{i}" for i in range(3)] + [f"burst_S{i}" for i in range(3)]:
        s.append(keyset(A, sl, "slot", "attachment", [vk(0, "stepped", name="flame"),
                                                       vk(0.160, "stepped", name=None),
                                                       vk(E, "stepped", name=None)]))
        s.append(keyset(A, sl, "slot", "alpha", [vk(0, "linear", value=1.0), vk(0.060, "easeIn", value=1.0),
                                                  vk(0.150, "linear", value=0.0), vk(E, value=0.0)]))
    s.append(keyset(A, "burst", "bone", "scale", [vk(0, "linear", x=0.75, y=0.75),
                                                  vk(0.060, "easeOut", x=0.75, y=0.75),
                                                  vk(0.140, "linear", x=1.15, y=1.15),
                                                  vk(E, x=1.15, y=1.15)]))
    s.append(keyset(A, "ring", "slot", "attachment", [vk(0, "stepped", name=None), vk(0.060, "stepped", name="ring"),
                                                      vk(0.180, "stepped", name=None), vk(E, "stepped", name=None)]))
    s.append(keyset(A, "ring", "slot", "alpha", [vk(0, "stepped", value=0.0), vk(0.060, "linear", value=0.90),
                                                 vk(0.120, "linear", value=0.50), vk(0.180, "linear", value=0.0),
                                                 vk(E, value=0.0)]))
    s.append(keyset(A, "ring", "bone", "scale", [vk(0, "stepped", x=0.06, y=0.06),
                                                 vk(0.060, "easeOut", x=0.06, y=0.06),
                                                 vk(0.120, "linear", x=0.90, y=0.90),
                                                 vk(0.180, "linear", x=1.00, y=1.00), vk(E, x=1.0, y=1.0)]))
    for i, (ang, rad, spin, _p) in enumerate(SHARDS):
        sl = f"shard_{i}"
        ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
        # arc: at mid-flight the shard is 70 % out and 9 units to the side of the straight line
        mx, my = 0.70 * rad * ca - 9 * sa, 0.70 * rad * sa + 9 * ca
        s.append(keyset(A, sl, "slot", "attachment", [vk(0, "stepped", name=None), vk(0.060, "stepped", name="shard"),
                                                      vk(0.235, "stepped", name=None), vk(E, "stepped", name=None)]))
        s.append(keyset(A, sl, "slot", "alpha", [vk(0, "stepped", value=0.0), vk(0.060, "linear", value=1.0),
                                                 vk(0.160, "linear", value=1.0), vk(0.230, "linear", value=0.0),
                                                 vk(E, value=0.0)]))
        s.append(keyset(A, sl, "bone", "translate", [vk(0, "stepped", x=0.0, y=0.0),
                                                     vk(0.060, "easeOut", x=r6(6 * ca), y=r6(6 * sa)),
                                                     vk(0.150, "easeOut", x=r6(mx), y=r6(my)),
                                                     vk(0.240, x=r6(rad * ca), y=r6(rad * sa))]))
        s.append(keyset(A, sl, "bone", "rotate", [vk(0, "stepped", value=0.0), vk(0.060, "easeOut", value=0.0),
                                                  vk(0.240, value=spin)]))

    # ---- splash ----
    A = "splash"
    E = SPLASH["END"]
    s.append({"tool": "spine_create_animation", "name": A, "overwrite": True})
    for sl in IMPACT_HIT_SLOTS:
        s.append(keyset(A, sl, "slot", "attachment", [vk(0, "stepped", name=None), vk(E, "stepped", name=None)]))
    s.append(keyset(A, "splash", "slot", "attachment",
                    [vk(0, "stepped", name="splash_0"), vk(0.060, "stepped", name="splash_1"),
                     vk(0.120, "stepped", name="splash_2"), vk(0.180, "stepped", name="splash_3"),
                     vk(E, "stepped", name=None)]))
    # 0.210 not 0.200: a key exactly on a 30 fps sample time is avoided (gotcha 3/16)
    s.append(keyset(A, "splash", "slot", "alpha", [vk(0, "linear", value=1.0), vk(0.210, "linear", value=1.0),
                                                   vk(0.290, "linear", value=0.0), vk(E, value=0.0)]))
    s.append(keyset(A, "splash", "bone", "scale", [vk(0, "easeOut", x=0.85, y=0.85), vk(0.210, "linear", x=1.10, y=1.10),
                                                   vk(E, x=1.10, y=1.10)]))
    s.append(keyset(A, "spray", "slot", "attachment", [vk(0, "stepped", name="spray"), vk(0.250, "stepped", name=None),
                                                       vk(E, "stepped", name=None)]))
    s.append(keyset(A, "spray", "slot", "alpha", [vk(0, "linear", value=0.95), vk(0.120, "linear", value=0.95),
                                                  vk(0.240, "linear", value=0.0), vk(E, value=0.0)]))
    s.append(keyset(A, "spray", "bone", "scale", [vk(0, "easeOut", x=0.40, y=0.40), vk(0.120, "linear", x=1.0, y=1.0),
                                                  vk(0.240, "linear", x=1.12, y=1.12), vk(E, x=1.12, y=1.12)]))
    s.append({"tool": "spine_save", "pretty": True})
    s.append({"tool": "spine_validate"})
    return {"file": f, "verbose": False, "steps": s}


def recipes():
    os.makedirs(RECIPES, exist_ok=True)
    geo = {}
    for c in CORNERS:
        r, g = cannon_recipe(c)
        g["gun_attachment"] = gun_attachment(g)
        geo[c] = g
        json.dump(r, open(RECIPES + f"/recipe_cannon_{c}.json", "w"), indent=1)
    json.dump(impact_recipe(), open(RECIPES + "/recipe_impact.json", "w"), indent=1)
    json.dump(geo, open(ROOT + "/geometry.json", "w"), indent=1)
    for c, g in geo.items():
        print(c, "L", g["L"], "theta", g["theta"], "m", g["m"], "pivot", g["pivot_plate"],
              "axis(img)", g["axis_img"], "measure.json", g["measure_json_axis"])


# --------------------------------------------------------------------------------------------- #
# stage: atlas (libgdx/Spine 4.x text format, straight alpha, bleed-filled RGB under alpha 0)
# --------------------------------------------------------------------------------------------- #
def bleed(im):
    a = np.asarray(im).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3]
    known = al > 0
    out = rgb.copy()
    k = known.copy()
    for _ in range(6):
        if k.all():
            break
        acc = np.zeros_like(out)
        cnt = np.zeros(k.shape, np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                sh = np.roll(np.roll(out * k[..., None], dy, 0), dx, 1)
                shk = np.roll(np.roll(k, dy, 0), dx, 1)
                acc += sh
                cnt += shk
        new = (~k) & (cnt > 0)
        out[new] = acc[new] / cnt[new][:, None]
        k = k | new
    return Image.fromarray(np.dstack([out, al]).astype(np.uint8), "RGBA")


def atlas():
    names = sorted(os.path.splitext(n)[0] for n in os.listdir(IMAGES) if n.endswith(".png"))
    ims = {n: Image.open(f"{IMAGES}/{n}.png").convert("RGBA") for n in names}
    order = sorted(names, key=lambda n: (-ims[n].height, n))
    PAD, W = 2, 1024
    x = y = rowh = 0
    pos = {}
    for n in order:
        w, h = ims[n].size
        if x + w + PAD > W:
            x, y, rowh = 0, y + rowh + PAD, 0
        pos[n] = (x + PAD, y + PAD)
        x += w + PAD
        rowh = max(rowh, h + PAD)
    H = 1 << int(math.ceil(math.log2(y + rowh + PAD)))
    page = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    lines = ["swoob_rig.png", f"size: {W}, {H}", "filter: Linear, Linear", "pma: false"]
    for n in names:
        px, py = pos[n]
        page.paste(bleed(ims[n]), (px, py))
        w, h = ims[n].size
        lines += [n, f"bounds: {px}, {py}, {w}, {h}"]
    page.save(ROOT + "/swoob_rig.png")
    open(ROOT + "/swoob_rig.atlas", "w", newline="\n").write("\n".join(lines) + "\n")
    print("atlas", W, H, len(names), "regions")


# --------------------------------------------------------------------------------------------- #
# stage: preview (render-only copies; the shipped files are never modified here)
# --------------------------------------------------------------------------------------------- #
def shift_keys(keys, dt):
    out = []
    for k in keys:
        k = json.loads(json.dumps(k))
        k["time"] = r6(k.get("time", 0.0) + dt)
        if isinstance(k.get("curve"), list):
            k["curve"] = [r6(v + dt) if i % 2 == 0 else v for i, v in enumerate(k["curve"])]
        out.append(k)
    return out


def compose(doc, parts, pad_to=2.0):
    """parts = [(anim_name, start_time)] -> one animation, keys time-shifted and concatenated."""
    res = {}
    for name, t0 in parts:
        a = doc["animations"][name]
        for kind in ("bones", "slots"):
            for tgt, tls in a.get(kind, {}).items():
                for tl, keys in tls.items():
                    lst = res.setdefault(kind, {}).setdefault(tgt, {}).setdefault(tl, [])
                    lst.extend(shift_keys(keys, t0))
        if "events" in a:
            res.setdefault("events", []).extend(shift_keys(a["events"], t0))
    for kind in ("bones", "slots"):
        for tgt, tls in res.get(kind, {}).items():
            for tl in tls:
                tls[tl].sort(key=lambda k: k["time"])
    if "events" in res:
        res["events"].sort(key=lambda k: k["time"])
    # terminal pad key on the anchor so the render-only animation is exactly pad_to seconds long
    res.setdefault("slots", {}).setdefault("bounds_anchor", {})["alpha"] = [
        {"time": 0, "value": 0}, {"time": pad_to, "value": 0}]
    return res


PREVIEW_CANNON = {
    "fire_pad": [("fire", 0.0)],
    "fire_turbo_pad": [("fire_turbo", 0.0)],
    "fire_reduced_pad": [("fire_reduced", 0.0)],
    "idle_pad": [("idle", 0.0)],
    "puff_pad": [("puff_a", 0.0)],
    # same gun twice back to back (the worst case of a normal round), puff at each FIRE frame
    "round_normal": [("fire", 0.0), ("puff_a", 0.060), ("fire", 0.340), ("puff_b", 0.400)],
    # turbo: same gun on four consecutive 150 ms shots, puffs round-robin a/b/c/a
    "round_turbo": [("fire_turbo", 0.0), ("puff_a", 0.040), ("fire_turbo", 0.150), ("puff_b", 0.190),
                    ("fire_turbo", 0.300), ("puff_c", 0.340), ("fire_turbo", 0.450), ("puff_a", 0.490)],
}
FULL_SET = ["fire_pad", "round_normal", "round_turbo"]
LEFT_EXTRA = ["fire_turbo_pad", "fire_reduced_pad", "idle_pad", "puff_pad"]


def window_half(g):
    """half-size of the in-situ render window, plate px, around the pivot"""
    ox, oy = g["plate_origin"]
    w, h = g["plate_size"]
    P = g["pivot_plate"]
    far = max(math.hypot(x - P[0], y - P[1]) for x in (ox, ox + w) for y in (oy, oy + h))
    return int(math.ceil(max(far + 0.2 * g["L"], 1.40 * g["L"]) / 2.0) * 2 + 8)


def preview():
    os.makedirs(RENDER + "/_json", exist_ok=True)
    geo = json.load(open(ROOT + "/geometry.json"))
    for c in CORNERS:
        doc = json.load(open(ROOT + f"/cannon_{c}.json"))
        want = FULL_SET + (LEFT_EXTRA if c == "left" else [])
        doc["animations"] = {k: compose(doc, PREVIEW_CANNON[k]) for k in want}
        pj = RENDER + f"/_json/cannon_{c}_preview.json"
        json.dump(doc, open(pj, "w"), indent=1)
        half = window_half(geo[c])
        steps = [{"tool": "spine_load"}]
        for a in want:
            steps.append({"tool": "spine_render_sequence", "animation": a, "outDir": f"{RENDER}/_2x/{a}_{c}",
                          "prefix": "f", "fps": 30, "width": 4 * half, "height": 4 * half, "scale": 2.0,
                          "fitSetupPose": True, "background": "transparent", "imagesDir": IMAGES})
        json.dump({"file": pj, "verbose": False, "steps": steps},
                  open(RECIPES + f"/recipe_render_cannon_{c}.json", "w"), indent=1)
    doc = json.load(open(ROOT + "/impact.json"))
    doc["animations"] = {"hit_pad": compose(doc, [("hit", 0.0)]), "splash_pad": compose(doc, [("splash", 0.0)])}
    pj = RENDER + "/_json/impact_preview.json"
    json.dump(doc, open(pj, "w"), indent=1)
    steps = [{"tool": "spine_load"}]
    for a in ("hit_pad", "splash_pad"):
        steps.append({"tool": "spine_render_sequence", "animation": a, "outDir": f"{RENDER}/_2x/{a}",
                      "prefix": "f", "fps": 30, "width": 960, "height": 960, "scale": 3.2,
                      "fitSetupPose": True, "background": "transparent", "imagesDir": IMAGES})
    json.dump({"file": pj, "verbose": False, "steps": steps},
              open(RECIPES + "/recipe_render_impact.json", "w"), indent=1)

    # the shipped clips rendered WITHOUT a duration arg: the frame count proves each clip's own length
    steps = [{"tool": "spine_load"}]
    for a in ("fire", "fire_turbo", "fire_reduced", "idle", "puff_a"):
        steps.append({"tool": "spine_render_sequence", "animation": a, "outDir": f"{RENDER}/_raw/{a}_left",
                      "prefix": "f", "fps": 30, "width": 256, "height": 256, "scale": 0.25,
                      "fitSetupPose": True, "imagesDir": IMAGES})
    json.dump({"file": ROOT + "/cannon_left.json", "verbose": False, "steps": steps},
              open(RECIPES + "/recipe_raw_cannon.json", "w"), indent=1)
    steps = [{"tool": "spine_load"}]
    for a in ("hit", "splash"):
        steps.append({"tool": "spine_render_sequence", "animation": a, "outDir": f"{RENDER}/_raw/{a}",
                      "prefix": "f", "fps": 30, "width": 256, "height": 256, "scale": 1.0,
                      "fitSetupPose": True, "imagesDir": IMAGES})
    # one frame through the PACKED ATLAS (not loose images) proves the atlas is readable by the runtime
    steps.append({"tool": "spine_render_frame", "animation": "hit", "time": 0.07, "atlas": ROOT + "/swoob_rig.atlas",
                  "width": 480, "height": 480, "scale": 1.6, "fitSetupPose": True,
                  "outFile": RENDER + "/_raw/atlas_probe_hit.png"})
    json.dump({"file": ROOT + "/impact.json", "verbose": False, "steps": steps},
              open(RECIPES + "/recipe_raw_impact.json", "w"), indent=1)
    print("preview jsons + render recipes written")


if __name__ == "__main__":
    stage = sys.argv[1] if len(sys.argv) > 1 else "recipes"
    {"plates": plates, "recipes": recipes, "atlas": atlas, "preview": preview}[stage]()

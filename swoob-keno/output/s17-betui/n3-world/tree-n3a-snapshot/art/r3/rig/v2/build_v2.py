"""SWOOB KENO cannon + impact rigs, VERSION 2 (rigotty, 2026-09-23), built through spine-mcp (Spine 4.3 JSON).

Why v2: gateotty FAILED round 1 (art/r3/rig/VERIFY-gateotty.md, P0-SOURCE): the guns were cut from a backdrop the game
no longer ships. v2 binds the plates cut from the SHIPPED art/r3/backdrop/desktop-d14.png (art/r3/gun-d14/ + r2/).
Round-1 files in art/r3/rig/ are untouched.

Specs of record:
  docs/HIT-RULES-D14.md 2.1 (beat sheet) + 2.2 (turbo)
  output/artotty-s7/RULING-GUNS.md incl. "R2 residuals" (barrel = barrel_<g>_alt_d14exact, hit fire 1.4 cells,
      F0 0.8 then 1.0, muzzle F0 at native scale ~157 px, moving shadow layer accepted, 24 fps FX timing)
  art/r3/gun-d14/r2/handoff_rigotty.json (offsets, pivots, draw order, phone layout)

Stages (each idempotent, run in this order):
  python build_v2.py plates     -> images/ (copies of the delivered plates; muzzle_flash_0 re-cut at native scale, see
                                   recut_muzzle(); $0, plateotty's own keyer imported, positive control = F1/F2 byte-identical)
  python build_v2.py recipes    -> recipes/recipe_<skel>.json   then   node tools/drive_spine.mjs recipes/recipe_<skel>.json
  python build_v2.py atlas      -> swoob_rig_v2.atlas + .png (straight alpha, bleed-filled)
  python build_v2.py preview    -> render/_json/*.json + recipes/recipe_render_*.json (render-only copies; shipped json untouched)
  node tools/drive_spine.mjs recipes/recipe_render_<...>.json
  python measure_v2.py          (1x/2x frames, in-situ composites, sheets, gifs, pixel gates)
  node measure_v2.mjs           (spine-core 4.3.13 runtime traces: V30/V31/V32 + the WIRING scheduler with must-fail controls)

COORDINATES
  Desktop skeletons (cannon_bl, cannon_br): skeleton units = BACKDROP PX of desktop-d14.png (2752x1536), y-up, the root
  bone sits at the backdrop's top-left corner (0,0). So skeleton world (x, y) = (backdrop_x, -backdrop_y). Wiring puts
  the skeleton at the .ground element's top-left with scale = the cover scale (0.59635 at 1440x900).
  Phone skeleton (cannon_phone): units = px of r2/phone/bastion_bl_r2.png (540x506), root at the bastion's top-left.
  Impact skeleton: origin = cell centre, 100 units = one cell width.

BONES (cannons)
  root -> frame (at the trunnion; rotation = CARRIAGE axis, scale L/100 with mirror m) -> carriage (recoil translate x
  in % of L) -> barrel (rotation = barrel axis relative to the carriage; kick keys in degrees, + = muzzle up for both
  guns because of the mirror) -> mouth / muzzle_a / muzzle_b (at the barrel mouth). Phone adds a `group` bone (the
  -15 deg image rotation about the gun-group pivot) between root and frame.
  Because rotation/scale/mirror live on setup bones, the animation blocks of the three cannon files are byte-identical.
WEIGHTS: none (no meshes, no deform keys). Every moving part is a whole region on a bone.
"""
import hashlib
import json
import math
import os
import shutil
import sys

import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.abspath(__file__)).replace("\\", "/")
KENO = os.path.abspath(ROOT + "/../../../..").replace("\\", "/")
R3 = KENO + "/art/r3"
GD = R3 + "/gun-d14"
R2 = GD + "/r2"
IMAGES = ROOT + "/images"
RECIPES = ROOT + "/recipes"
RENDER = ROOT + "/render"
HANDOFF = json.load(open(R2 + "/handoff_rigotty.json"))
PHONE = json.load(open(R2 + "/phone/phone_layout_r2.json"))
FPS = 30.0
F24 = 1.0 / 24.0

# --------------------------------------------------------------------------------------------- #
# plates (source -> atlas name). Barrel = the ALT d14-exact bronze (RULING-GUNS R2 residual 2).
# --------------------------------------------------------------------------------------------- #
PLATES = {}
for g in ("bl", "br"):
    PLATES[f"basepatch_{g}"] = R2 + f"/patch/basepatch_r2_{g}.png"     # plateotty may re-grade in place (same name)
    PLATES[f"shadow_{g}"] = R2 + f"/patch/shadow_{g}.png"
    PLATES[f"carriage_{g}"] = GD + f"/carriage_{g}.png"
    PLATES[f"barrel_{g}"] = R2 + f"/barrel/barrel_{g}_alt_d14exact.png"
    PLATES[f"occluder_{g}"] = GD + f"/occluder_{g}.png"
PLATES["bastion_bl"] = R2 + "/phone/bastion_bl_r2.png"
# v2fix pack (2026-09-23): phone-only front-parapet occluder re-cut for the -15 deg gun group (RULING-GUNS "Floor gate
# v2" (2), plateotty v2fix2). Static, not rotated, bastion-local offset from phone_layout_r2.json. Desktop keeps occluder_bl.
PLATES["occluder_phone"] = R2 + "/phone/occluder_phone.png"
PHONE_OCCLUDER_KEY = "occluder_phone (static, not rotated; REPLACES occluder_bl on phone)"
for i in (1, 2):
    PLATES[f"muzzle_flash_{i}"] = R2 + f"/fx/muzzle_flash_{i}.png"
for i in range(3):
    PLATES[f"fire_hit_{i}"] = R2 + f"/fx/fire_hit_{i}_256.png"
PLATES["fire_core_add"] = R2 + "/fx/fire_core_add_256.png"
for i in range(4):
    PLATES[f"splash_{i}"] = R3 + f"/fx/splash_{i}.png"
PLATES["spray"] = R3 + "/rig/images/spray.png"         # round-1 procedural water sparkle (kept; no column plate exists)
PLATES["anchor"] = R3 + "/rig/images/anchor.png"       # 4x4 transparent

# --------------------------------------------------------------------------------------------- #
# geometry from the handoff (backdrop px, image y-down)
# --------------------------------------------------------------------------------------------- #
MODE_A = {"bl": ((172.4, 32.4), (4.8, 123.0)), "br": ((56.8, 33.1), (225.4, 123.6))}   # MANIFEST 4.1, carriage plate px
MODE_B = {"bl": ((205.4, 20.8), (3.9, 156.1)), "br": ((12.8, 22.1), (216.4, 147.5))}   # MANIFEST 4.1, barrel plate px
MIRROR = {"bl": 1, "br": -1}                                                            # MANIFEST 4.2


def layer(g, slot):
    for d in HANDOFF["desktop_guns"][g]["draw_order_bottom_to_top"]:
        if d["slot"] == slot:
            return d
    raise KeyError(slot)


def ang_img_to_spine(ux, uy):
    return math.degrees(math.atan2(-uy, ux))


def gun_geom(g):
    h = HANDOFF["desktop_guns"][g]
    co = layer(g, "carriage")["offset"]
    bo = layer(g, "barrel")["offset"]
    (mx, my), (kx, ky) = MODE_A[g]
    MA, KA = (co[0] + mx, co[1] + my), (co[0] + kx, co[1] + ky)
    L = math.hypot(MA[0] - KA[0], MA[1] - KA[1])
    (bmx, bmy), (bkx, bky) = MODE_B[g]
    MB, KB = (bo[0] + bmx, bo[1] + bmy), (bo[0] + bkx, bo[1] + bky)
    Lb = math.hypot(MB[0] - KB[0], MB[1] - KB[1])
    th_c = ang_img_to_spine(MA[0] - KA[0], MA[1] - KA[1])
    th_b = ang_img_to_spine(MB[0] - KB[0], MB[1] - KB[1])
    m = MIRROR[g]
    return dict(gun=g, T=tuple(h["pivots"]["trunnion_mid"]), carriage_M=MA, carriage_K=KA, L=L, s=L / 100.0,
                theta_c=th_c, mouth=MB, cascabel=KB, L_barrel=Lb, theta_b=th_b, m=m,
                phi=m * (th_b - th_c), handoff_barrel_axis_deg_image=h["muzzle_region"]["barrel_axis_deg_image"],
                handoff_recoil_amp_px=h["recoil"]["amplitude_px"])


# ---- 2-D affine helpers (Spine y-up world) ----
def R(deg):
    t = math.radians(deg)
    return np.array([[math.cos(t), -math.sin(t)], [math.sin(t), math.cos(t)]])


def S(sx, sy):
    return np.diag([sx, sy])


def yup(p):
    return np.array([p[0], -p[1]], float)


class Bone:
    def __init__(self, name, parent=None, x=0.0, y=0.0, rotation=0.0, scaleX=1.0, scaleY=1.0):
        self.name, self.parent = name, parent
        self.x, self.y, self.rotation, self.scaleX, self.scaleY = x, y, rotation, scaleX, scaleY
        loc = R(rotation) @ S(scaleX, scaleY)
        if parent is None:
            self.W, self.O = loc, np.array([x, y], float)
        else:
            self.W = parent.W @ loc
            self.O = parent.O + parent.W @ np.array([x, y], float)

    def local_of(self, world_pt):
        return np.linalg.solve(self.W, np.asarray(world_pt, float) - self.O)

    def step(self):
        d = {"tool": "spine_add_bone", "name": self.name, "parent": self.parent.name if self.parent else "root",
             "x": r6(self.x), "y": r6(self.y)}
        if abs(self.rotation) > 1e-9:
            d["rotation"] = r6(self.rotation)
        if abs(self.scaleX - 1) > 1e-12 or abs(self.scaleY - 1) > 1e-12:
            d["scaleX"], d["scaleY"] = r6(self.scaleX), r6(self.scaleY)
        return d


def region_on(bone, name, path, size, centre_world, want=np.eye(2), slot=None, default=True):
    """Region whose WORLD placement is `want` (2x2, y-up) about `centre_world`. Solves the attachment transform in the
    bone's setup frame: local linear = W^-1 want = R(r) diag(sx, sy) (asserted shear-free)."""
    A = np.linalg.solve(bone.W, want)
    sx = math.hypot(A[0, 0], A[1, 0])
    r = math.degrees(math.atan2(A[1, 0], A[0, 0]))
    sy = np.linalg.det(A) / sx
    B = R(r) @ S(sx, sy)
    assert np.abs(B - A).max() < 1e-9, ("shear in region transform", name, A)
    lx, ly = bone.local_of(centre_world)
    d = {"tool": "spine_add_region", "slot": slot or name, "name": name, "path": path, "width": size[0],
         "height": size[1], "x": r6(lx), "y": r6(ly), "rotation": r6(r), "scaleX": r6(sx), "scaleY": r6(sy)}
    if not default:
        d["setAsDefault"] = False
    return d


def r6(x):
    return round(float(x), 6)


def plate_centre(offset, size):
    return (offset[0] + size[0] / 2.0, offset[1] + size[1] / 2.0)


def psize(name):
    return Image.open(IMAGES + f"/{name}.png").size


# --------------------------------------------------------------------------------------------- #
# key tables (seconds). tau = clip time. Keys are Python data, never hand-typed JSON.
# --------------------------------------------------------------------------------------------- #
KICK = 3.0          # RULING-GUNS 1: +3 deg muzzle-up about the trunnion (the 2.1 table's +4 is superseded)
FIRE = dict(       # 2.1: anticipation -60, FIRE 0, peak +80 (-18 %L), overshoot +200 (+4 %L), rest +260
    ANT=0.060,
    carriage=[(0.000, 0.0, "easeIn"), (0.060, 2.0, "easeOut"), (0.140, -18.0, "easeInOut"),
              (0.260, 4.0, "easeInOut"), (0.320, 0.0, None)],
    barrel=[(0.000, 0.0, "easeIn"), (0.060, 1.5, "easeOut"), (0.140, KICK, "easeInOut"),
            (0.260, 0.0, "linear"), (0.320, 0.0, None)],
    END=0.320)
# TURBO (2.2): first-shot delay 40 -> anticipation 40, spacing 150 -> the clip must end <= 150 ms after its start.
# HONEST timing: kick-out AND return are compressed. Peak FIRE+40 (normal +80), overshoot +75 (normal +200),
# rest +105 (normal +260). Amplitudes identical (+2 %L, -18 %L, +4 %L, +1.5 / +3 deg).
FIRE_TURBO = dict(
    ANT=0.040,
    carriage=[(0.000, 0.0, "easeIn"), (0.040, 2.0, "easeOut"), (0.080, -18.0, "easeInOut"),
              (0.115, 4.0, "easeInOut"), (0.145, 0.0, None)],
    barrel=[(0.000, 0.0, "easeIn"), (0.040, 1.5, "easeOut"), (0.080, KICK, "easeInOut"),
            (0.115, 0.0, "linear"), (0.145, 0.0, None)],
    END=0.145)
# prefers-reduced-motion (2.1 rig contract): muzzle on / off stepped, no recoil. Starts AT the fire frame (ANT 0) and
# lasts 100 ms so ONE clip fits both the 340 and the 150 ms spacing.
FIRE_REDUCED = dict(ANT=0.0, END=0.100)
# muzzle blast on its own track, t = 0 at the FIRE frame. 24 fps painted flipbook (RULING-GUNS 2): F0 1 frame,
# F1 2 frames, F2 4 frames = 292 ms incl. smoke. F2 (the smoke) fades out over its 4 frames and grows 1.00 -> 1.15
# about the mouth so it dissipates instead of popping off; nothing drifts away from the mouth (gap <= 2 px).
MUZZLE = dict(
    att=[(0.0, "muzzle_flash_0"), (1 * F24, "muzzle_flash_1"), (3 * F24, "muzzle_flash_2"), (7 * F24, None)],
    alpha=[(0.0, 1.0, "stepped"), (3 * F24, 1.0, "linear"), (7 * F24, 0.0, None)],
    scale=[(0.0, 1.0, "stepped"), (3 * F24, 1.0, "easeOut"), (7 * F24, 1.15, None)],
    END=7 * F24)
# F2 (smoke ring) is painted hollow on the axis: on the axis rows its first solid (alpha>0.5) px is ~19.5 plate px ahead
# of the pivot. v2 seated it 5 px back, which left gateotty's 10-15 px axial hollow (VERIFY-gateotty-v2 R3 / backlog 5).
# v2fix: 19 px back (14 further). Plate-domain predictor tools/f2_seat_sim.py reproduces 11.75-14.5 px at 5 but reads
# the smoke ~1.5-2 px further back than the render does (mouth point vs the barrel's AA tip). The render at 17 still read
# 2.6 px on br's axis band (measure_v2.py muzzle_axial_gap), so 19 buys the <= 2 px gate with ~1 px margin.
F2_BACK_PX = 19.0
# f0-seat (RULING-GUNS "Gate wording v3" item 4, VERIFY-gateotty-v2-delta F0/F1): F0's painted ball is narrower than the
# 46 px mouth, so its solid px (alpha > .5) sat 4.0-4.4 px ahead of the front face. Seat F0 3 plate px back along the
# barrel axis (same mechanism as F2_BACK_PX). Only the muzzle_flash_0 attachment x changes; keys/regions untouched.
F0_BACK_PX = 3.0
MUZZLE_SLOTS = ["muzzle_a", "muzzle_b"]    # round-robin: 292 ms life vs 150 ms turbo spacing -> 2 overlap at most
# impact HIT (R2 residual 1 + 24 fps hit sheet): F0 1 frame at scale 0.8 (+ additive core), F1 2 frames, F2 3 frames at
# 1.0; attachment = 1.4 cells at scale 1.0; F2 (smoke ring + embers) fades over its last 75 ms, gone at 250 ms.
HIT_CELLS = 1.4
HIT = dict(
    att=[(0.0, "fire_hit_0"), (1 * F24, "fire_hit_1"), (3 * F24, "fire_hit_2"), (6 * F24, None)],
    core=[(0.0, "fire_core_add"), (1 * F24, None)],
    scale=[(0.0, 0.8, "stepped"), (1 * F24, 1.0, "stepped"), (6 * F24, 1.0, None)],
    alpha=[(0.0, 1.0, "stepped"), (0.175, 1.0, "linear"), (6 * F24, 0.0, None)],   # 0.175: off the 30 fps grid
    END=6 * F24)
SPLASH = dict(END=0.300)   # unchanged from round 1 (plates kept)
SPLASH_K = 100.0 / 155.0
SPRAY_K = 80.0 / 160.0


# --------------------------------------------------------------------------------------------- #
# stage: plates
# --------------------------------------------------------------------------------------------- #
def md5f(p):
    return hashlib.md5(open(p, "rb").read()).hexdigest()


def recut_muzzle(out_dir):
    """plateotty's r2/fx_r2.muzzle() with ONE change: F0 is warped at the common scale s (native) instead of
    s * extra0 (0.58). Everything else (keyer, axis, mouth, fade behind the pivot) is the imported code path.
    Returns numbers + the positive control (F1/F2 re-derived here must be byte-identical to the shipped files)."""
    sys.path.insert(0, R2)
    import fx_r2 as fx   # noqa: E402
    F, a, K = fx.key_sheet(fx.SHEET_M)
    Hh, W = a.shape
    frames = []
    for i, (x0, x1) in enumerate(fx.cells(3, W)):
        rgb = F[:, x0:x1].copy()
        al = fx.clean_components(a[:, x0:x1].copy())
        al[:, :6] = 0
        al[:, -6:] = 0
        if i == 0:
            rgb = rgb[:, ::-1].copy()
            al = al[:, ::-1].copy()
        frames.append((rgb, al))
    info = []
    for i, (rgb, al) in enumerate(frames[:2]):
        fm = fx.fire_mask(rgb, al)
        H, S_, V = fx.hsv(rgb)
        ys, xs = np.nonzero(fm)
        L = rgb[..., 0] * .2126 + rgb[..., 1] * .7152 + rgb[..., 2] * .0722
        core = fm & (L > np.percentile(L[fm], 85))
        tip = fm & (H < 28)
        c0 = np.array([np.nonzero(core)[1].mean(), np.nonzero(core)[0].mean()])
        c1 = np.array([np.nonzero(tip)[1].mean(), np.nonzero(tip)[0].mean()])
        P = np.stack([xs, ys], 1).astype(np.float64)
        mu = P.mean(0)
        w_, v_ = np.linalg.eigh(np.cov((P - mu).T))
        ax = v_[:, np.argmax(w_)]
        if ax @ (c1 - c0) < 0:
            ax = -ax
        proj = (P - c0) @ ax
        info.append(dict(core=c0, ax=ax, ang=float(np.degrees(np.arctan2(ax[1], ax[0]))), rear=float(proj.min()),
                         front=float(proj.max())))
    rgb2, al2 = frames[2]
    ys, xs = np.nonzero(al2 > 0.5)
    P = np.stack([xs, ys], 1).astype(np.float64)
    ax = info[1]["ax"]
    mu = P.mean(0)
    info.append(dict(core=mu, ax=ax, ang=info[1]["ang"], rear=float(((P - mu) @ ax).min()),
                     front=float(((P - mu) @ ax).max())))
    rgb1, al1 = frames[1]
    ys, xs = np.nonzero(al1 > 0.5)
    P1 = np.stack([xs, ys], 1).astype(np.float64)
    info[1]["fire_rear"] = info[1]["rear"]
    info[1]["rear"] = min(info[1]["rear"], float(np.percentile((P1 - info[1]["core"]) @ info[1]["ax"], 2)))
    for d in info:
        d["mouth"] = d["core"] + d["ax"] * d["rear"]
    flame_len = [info[0]["front"] - info[0]["rear"], info[1]["front"] - info[1]["fire_rear"]]
    extra0 = (flame_len[1] / 2.0) / flame_len[0]
    need = []
    for i, ((rgb, al), d) in enumerate(zip(frames, info)):
        ys, xs = np.nonzero(al > 0.05)
        P = np.stack([xs, ys], 1) - d["mouth"]
        ax = d["ax"]
        pp = np.array([-ax[1], ax[0]])
        fwd = (P @ ax).max()
        perp = np.abs(P @ pp).max()
        f = extra0 if i == 0 else 1.0
        need.append(min((fx.MUZZLE_SIZE[0] - fx.MUZZLE_PIVOT[0] - 4) / (fwd * f), (fx.MUZZLE_SIZE[1] / 2 - 4) / (perp * f)))
    s = min(need)                      # the shipped common scale (solved with F0's 0.58 factor, as shipped)
    nums = {"common_scale_s": round(float(s), 5), "shipped_F0_extra": round(float(extra0), 4)}
    for i, ((rgb, al), d) in enumerate(zip(frames, info)):
        f = 1.0                        # <- the only change: native scale for F0 (F1/F2 were already 1.0)
        M = fx.rot_scale(d["ang"], s * f, d["mouth"], fx.MUZZLE_PIVOT)
        o_rgb, o_a = fx.warp_premul(fx.soft_cap(rgb), al, M, fx.MUZZLE_SIZE)
        xx = np.arange(fx.MUZZLE_SIZE[0])[None, :]
        o_a = o_a * np.clip((xx - 2) / (fx.MUZZLE_PIVOT[0] + 6 - 2), 0, 1)
        path = out_dir + f"/_recut_muzzle_flash_{i}.png"
        o = fx.to_png(path, o_rgb, o_a)
        fm = fx.fire_mask(o[..., :3].astype(np.float32), o[..., 3] / 255.0)
        ys, xs = np.nonzero(fm)
        al8 = o[..., 3]
        ya, xa = np.nonzero(al8 > 8)
        nums[f"F{i}"] = dict(fire_len_px=int(xs.max() - fx.MUZZLE_PIVOT[0]) if len(xs) else 0,
                             alpha_extent_px=[int(xa.min()), int(ya.min()), int(xa.max()), int(ya.max())],
                             touches_canvas_edge=bool(al8[:, -2:].max() > 8 or al8[:2].max() > 8 or al8[-2:].max() > 8))
    for i in (1, 2):
        nums[f"control_F{i}_byte_identical_to_shipped"] = (
            np.array_equal(np.asarray(Image.open(out_dir + f"/_recut_muzzle_flash_{i}.png")),
                           np.asarray(Image.open(R2 + f"/fx/muzzle_flash_{i}.png"))))
    shipped0 = np.asarray(Image.open(R2 + "/fx/muzzle_flash_0.png"))
    fm0 = fx.fire_mask(shipped0[..., :3].astype(np.float32), shipped0[..., 3] / 255.0)
    nums["shipped_F0_fire_len_px"] = int(np.nonzero(fm0)[1].max() - fx.MUZZLE_PIVOT[0])
    nums["F0_over_F1_fire_len"] = round(nums["F0"]["fire_len_px"] / max(1, nums["F1"]["fire_len_px"]), 3)
    return nums


def plates():
    os.makedirs(IMAGES, exist_ok=True)
    rec = {}
    for name, src in PLATES.items():
        shutil.copy2(src, IMAGES + f"/{name}.png")
        rec[name] = {"source": os.path.relpath(src, KENO).replace("\\", "/"), "md5": md5f(src)}
    nums = recut_muzzle(IMAGES)
    shutil.copy2(IMAGES + "/_recut_muzzle_flash_0.png", IMAGES + "/muzzle_flash_0.png")
    for i in range(3):
        os.remove(IMAGES + f"/_recut_muzzle_flash_{i}.png")
    rec["muzzle_flash_0"] = {"source": "re-cut: r2/fx_r2.py muzzle() with F0 at native scale (build_v2.recut_muzzle)",
                             "md5": md5f(IMAGES + "/muzzle_flash_0.png"), "recut": nums}
    json.dump(rec, open(ROOT + "/plate_sources.json", "w"), indent=1)
    print(json.dumps(nums, indent=1))
    print("plates ->", len(rec), "files; basepatch md5",
          {g: rec[f"basepatch_{g}"]["md5"] for g in ("bl", "br")})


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


def cannon_anim_steps(muzzle_bone_for):
    """Animation blocks: identical for every cannon skeleton (desktop bl, br, phone)."""
    s = []
    s.append({"tool": "spine_create_animation", "name": "idle", "overwrite": True})
    s.append(keyset("idle", "carriage", "bone", "translate", [vk(0, x=0.0, y=0.0), vk(1.0, x=0.0, y=0.0)]))
    s.append(keyset("idle", "barrel", "bone", "rotate", [vk(0, value=0.0), vk(1.0, value=0.0)]))
    for tab, anim in ((FIRE, "fire"), (FIRE_TURBO, "fire_turbo")):
        s.append({"tool": "spine_create_animation", "name": anim, "overwrite": True})
        s.append(keyset(anim, "carriage", "bone", "translate", [vk(t, e, x=v, y=0.0) for t, v, e in tab["carriage"]]))
        s.append(keyset(anim, "barrel", "bone", "rotate", [vk(t, e, value=v) for t, v, e in tab["barrel"]]))
        s.append({"tool": "spine_add_event_keys", "animation": anim, "events": [{"time": r6(tab["ANT"]), "name": "shot"}]})
    a = "fire_reduced"
    s.append({"tool": "spine_create_animation", "name": a, "overwrite": True})
    s.append(keyset(a, "carriage", "bone", "translate", [vk(0, "linear", x=0.0, y=0.0), vk(FIRE_REDUCED["END"], x=0.0, y=0.0)]))
    s.append(keyset(a, "barrel", "bone", "rotate", [vk(0, "linear", value=0.0), vk(FIRE_REDUCED["END"], value=0.0)]))
    s.append(keyset(a, "muzzle_a", "slot", "attachment", [vk(0, "stepped", name="muzzle_flash_0"),
                                                          vk(FIRE_REDUCED["END"], "stepped", name=None)]))
    s.append(keyset(a, "muzzle_a", "slot", "alpha", [vk(0, "stepped", value=1.0), vk(FIRE_REDUCED["END"], value=1.0)]))
    s.append(keyset(a, "muzzle_a", "bone", "scale", [vk(0, "stepped", x=1.0, y=1.0), vk(FIRE_REDUCED["END"], x=1.0, y=1.0)]))
    s.append({"tool": "spine_add_event_keys", "animation": a, "events": [{"time": 0.0, "name": "shot"}]})
    for sl in MUZZLE_SLOTS:
        s.append({"tool": "spine_create_animation", "name": sl, "overwrite": True})
        s.append(keyset(sl, sl, "slot", "attachment", [vk(t, "stepped", name=n) for t, n in MUZZLE["att"]]))
        s.append(keyset(sl, sl, "slot", "alpha", [vk(t, e, value=v) for t, v, e in MUZZLE["alpha"]]))
        s.append(keyset(sl, sl, "bone", "scale", [vk(t, e, x=v, y=v) for t, v, e in MUZZLE["scale"]]))
    return s


def cannon_recipe(kind):
    """kind: 'bl' | 'br' (desktop, backdrop px) | 'phone' (bastion_bl px, gun group rotated)."""
    g = "bl" if kind == "phone" else kind
    G = gun_geom(g)
    f = ROOT + f"/cannon_{kind}.json"
    if kind == "phone":
        rect = PHONE["backdrop_rect"]
        org = (rect[0], rect[1])                 # backdrop px of the bastion plate's top-left
        grot = -PHONE["gun_group"]["rotation_deg"]   # image -15 deg (screen CCW) = Spine +15
        Pv = PHONE["gun_group"]["pivot_bastion_local"]
    else:
        org = (0.0, 0.0)
        grot, Pv = 0.0, None

    def W(p):      # backdrop px (y-down) -> skeleton world (y-up, relative to this skeleton's origin)
        return yup((p[0] - org[0], p[1] - org[1]))

    root = Bone("root")
    T = W(G["T"])
    if kind == "phone":
        P = yup(Pv)
        group = Bone("group", root, P[0], P[1], rotation=grot)
        frame = Bone("frame", group, *(T - P), rotation=G["theta_c"], scaleX=G["s"], scaleY=G["m"] * G["s"])
        rotm = R(grot)
    else:
        group = None
        frame = Bone("frame", root, T[0], T[1], rotation=G["theta_c"], scaleX=G["s"], scaleY=G["m"] * G["s"])
        rotm = np.eye(2)
    carriage = Bone("carriage", frame)
    barrel = Bone("barrel", carriage, rotation=G["phi"])
    mouth_local = barrel.local_of(rot_about(W(G["mouth"]), P if kind == "phone" else None, grot))
    mouth = Bone("mouth", barrel, *mouth_local)
    muz = [Bone(sl, barrel, *mouth_local) for sl in MUZZLE_SLOTS]
    bones = [b for b in (group, frame, carriage, barrel, mouth, *muz) if b is not None]

    s = [{"tool": "spine_new", "fps": 30, "imagesPath": "./images", "spineVersion": "4.3.0"}]
    s += [b.step() for b in bones]

    def moving(p):  # world centre of a group-rotated layer
        return rot_about(W(p), P if kind == "phone" else None, grot)

    # slots, back -> front
    slots = [("bounds_anchor", "root", "normal", "ffffff00")]
    slots += [("bastion", "root", "normal", None)] if kind == "phone" else [("basepatch", "root", "normal", None)]
    slots += [("shadow", "carriage", "normal", None), ("carriage", "carriage", "normal", None),
              ("barrel", "barrel", "normal", None), ("occluder", "root", "normal", None)]
    slots += [(sl, sl, "normal", None) for sl in MUZZLE_SLOTS]
    for name, bone, blend, color in slots:
        d = {"tool": "spine_add_slot", "name": name, "bone": bone, "blend": blend}
        if color:
            d["color"] = color
        s.append(d)
    # anchor: transparent, larger than the biggest FX extent, centred on the gun (camera-only, gotcha 1/42)
    if kind == "phone":
        ac, half = W((org[0] + 270.0, org[1] + 253.0)), 450.0
    else:   # integer centre: the render camera centres on it, so 1x render px == backdrop px (br's trunnion y is .5)
        ac, half = np.round(T), 400.0
    s.append({"tool": "spine_add_region", "slot": "bounds_anchor", "name": "anchor", "path": "anchor", "width": 4,
              "height": 4, "x": r6(ac[0]), "y": r6(ac[1]), "scaleX": r6(half / 2), "scaleY": r6(half / 2)})
    if kind == "phone":
        sz = psize("bastion_bl")
        s.append(region_on(root, "bastion", "bastion_bl", sz, W(plate_centre(org, sz))))
    else:
        o = layer(g, "basepatch")["offset"]
        sz = psize(f"basepatch_{g}")
        s.append(region_on(root, "basepatch", f"basepatch_{g}", sz, W(plate_centre(o, sz))))
    for slot, bone in (("shadow", carriage), ("carriage", carriage), ("barrel", barrel)):
        o = layer(g, slot)["offset"]
        sz = psize(f"{slot}_{g}")
        s.append(region_on(bone, slot, f"{slot}_{g}", sz, moving(plate_centre(o, sz)), want=rotm))
    if kind == "phone":   # v2fix: phone-only occluder re-cut for the rotated gun group; attachment name unchanged
        lo = PHONE["gun_group"]["layers_bastion_local"][PHONE_OCCLUDER_KEY]
        o = (org[0] + lo[0], org[1] + lo[1])
        sz = psize("occluder_phone")
        s.append(region_on(root, "occluder", "occluder_phone", sz, W(plate_centre(o, sz))))
    else:
        o = layer(g, "occluder")["offset"]
        sz = psize(f"occluder_{g}")
        s.append(region_on(root, "occluder", f"occluder_{g}", sz, W(plate_centre(o, sz))))
    # muzzle flipbook: pivot (20,96) of the 288x192 plate on the mouth, plate +x along the barrel axis, 1 plate px =
    # 1 backdrop px (native). Mirror inherited from `frame` keeps the lit side screen-up on both guns.
    for sl, bone in zip(MUZZLE_SLOTS, muz):
        for i in range(3):
            pw, ph = psize(f"muzzle_flash_{i}")
            piv = HANDOFF["muzzle_timeline_24fps"]["pivot"]
            cx, cy = pw / 2.0 - piv[0] - {0: F0_BACK_PX, 2: F2_BACK_PX}.get(i, 0.0), -(ph / 2.0 - piv[1])
            k = 1.0 / G["s"]
            s.append({"tool": "spine_add_region", "slot": sl, "name": f"muzzle_flash_{i}", "path": f"muzzle_flash_{i}",
                      "width": pw, "height": ph, "x": r6(cx * k), "y": r6(cy * k), "scaleX": r6(k), "scaleY": r6(k),
                      "setAsDefault": False})
    s.append({"tool": "spine_set_event", "name": "shot"})
    s += cannon_anim_steps(None)
    s.append({"tool": "spine_save", "pretty": True})
    s.append({"tool": "spine_validate"})
    geo = dict(G, kind=kind, origin_backdrop_px=org, group_rotation_spine_deg=grot,
               group_pivot_local=Pv, mouth_world=[r6(v) for v in mouth.O], trunnion_world=[r6(v) for v in frame.O],
               mouth_local_in_barrel=[r6(v) for v in mouth_local], anchor_centre=[r6(v) for v in ac], anchor_half=half)
    return {"file": f, "verbose": False, "steps": s}, geo


def rot_about(p, pivot, deg):
    if pivot is None or abs(deg) < 1e-12:
        return np.asarray(p, float)
    return pivot + R(deg) @ (np.asarray(p, float) - pivot)


IMPACT_HIT_SLOTS = ["fire", "core"]
IMPACT_SPLASH_SLOTS = ["splash", "spray"]


def impact_recipe():
    f = ROOT + "/impact.json"
    s = [{"tool": "spine_new", "fps": 30, "imagesPath": "./images", "spineVersion": "4.3.0"}]
    for b in ("splash", "spray", "fire"):
        s.append({"tool": "spine_add_bone", "name": b, "parent": "root", "x": 0, "y": 0})
    s.append({"tool": "spine_add_slot", "name": "bounds_anchor", "bone": "root", "blend": "normal", "color": "ffffff00"})
    s.append({"tool": "spine_add_slot", "name": "splash", "bone": "splash", "blend": "normal"})
    s.append({"tool": "spine_add_slot", "name": "spray", "bone": "spray", "blend": "normal"})
    s.append({"tool": "spine_add_slot", "name": "fire", "bone": "fire", "blend": "normal"})
    s.append({"tool": "spine_add_slot", "name": "core", "bone": "fire", "blend": "additive"})
    s.append({"tool": "spine_add_region", "slot": "bounds_anchor", "name": "anchor", "path": "anchor", "width": 4,
              "height": 4, "x": 0, "y": 0, "scaleX": 50, "scaleY": 50})
    for i in range(4):
        s.append({"tool": "spine_add_region", "slot": "splash", "name": f"splash_{i}", "path": f"splash_{i}", "width": 160,
                  "height": 160, "scaleX": r6(SPLASH_K), "scaleY": r6(SPLASH_K), "setAsDefault": False})
    s.append({"tool": "spine_add_region", "slot": "spray", "name": "spray", "path": "spray", "width": 160, "height": 160,
              "scaleX": SPRAY_K, "scaleY": SPRAY_K, "setAsDefault": False})
    k = HIT_CELLS * 100.0 / 256.0            # 256 px master -> 140 units = 1.4 cells at bone scale 1.0
    for i in range(3):
        s.append({"tool": "spine_add_region", "slot": "fire", "name": f"fire_hit_{i}", "path": f"fire_hit_{i}",
                  "width": 256, "height": 256, "scaleX": r6(k), "scaleY": r6(k), "setAsDefault": False})
    s.append({"tool": "spine_add_region", "slot": "core", "name": "fire_core_add", "path": "fire_core_add", "width": 256,
              "height": 256, "scaleX": r6(k), "scaleY": r6(k), "setAsDefault": False})
    # ---- hit ----
    A, E = "hit", HIT["END"]
    s.append({"tool": "spine_create_animation", "name": A, "overwrite": True})
    for sl in IMPACT_SPLASH_SLOTS:           # pool reuse: the other variant's slots forced hidden
        s.append(keyset(A, sl, "slot", "attachment", [vk(0, "stepped", name=None), vk(E, "stepped", name=None)]))
    s.append(keyset(A, "fire", "slot", "attachment", [vk(t, "stepped", name=n) for t, n in HIT["att"]]))
    s.append(keyset(A, "fire", "slot", "alpha", [vk(t, e, value=v) for t, v, e in HIT["alpha"]]))
    s.append(keyset(A, "core", "slot", "attachment", [vk(t, "stepped", name=n) for t, n in HIT["core"]]
                    + [vk(E, "stepped", name=None)]))
    s.append(keyset(A, "fire", "bone", "scale", [vk(t, e, x=v, y=v) for t, v, e in HIT["scale"]]))
    # ---- splash (round-1 keys, plates kept) ----
    A, E = "splash", SPLASH["END"]
    s.append({"tool": "spine_create_animation", "name": A, "overwrite": True})
    for sl in IMPACT_HIT_SLOTS:
        s.append(keyset(A, sl, "slot", "attachment", [vk(0, "stepped", name=None), vk(E, "stepped", name=None)]))
    s.append(keyset(A, "splash", "slot", "attachment",
                    [vk(0, "stepped", name="splash_0"), vk(0.060, "stepped", name="splash_1"),
                     vk(0.120, "stepped", name="splash_2"), vk(0.180, "stepped", name="splash_3"),
                     vk(E, "stepped", name=None)]))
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
    for kind in ("bl", "br", "phone"):
        r, g = cannon_recipe(kind)
        geo[kind] = {k: (list(v) if isinstance(v, tuple) else v) for k, v in g.items()}
        json.dump(r, open(RECIPES + f"/recipe_cannon_{kind}.json", "w"), indent=1)
    json.dump(impact_recipe(), open(RECIPES + "/recipe_impact.json", "w"), indent=1)
    json.dump(geo, open(ROOT + "/geometry_v2.json", "w"), indent=1, default=float)
    for k, g in geo.items():
        print(k, "L %.2f theta_c %.3f theta_b %.3f phi %.3f m %d" % (g["L"], g["theta_c"], g["theta_b"], g["phi"], g["m"]),
              "trunnion", g["trunnion_world"], "mouth", g["mouth_world"])


# --------------------------------------------------------------------------------------------- #
# stage: atlas (libgdx text format, straight alpha, RGB bleed-filled under alpha 0)
# --------------------------------------------------------------------------------------------- #
def bleed(im):
    a = np.asarray(im).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3]
    out = rgb.copy()
    k = al > 0
    for _ in range(6):
        if k.all():
            break
        acc = np.zeros_like(out)
        cnt = np.zeros(k.shape, np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                acc += np.roll(np.roll(out * k[..., None], dy, 0), dx, 1)
                cnt += np.roll(np.roll(k, dy, 0), dx, 1)
        new = (~k) & (cnt > 0)
        out[new] = acc[new] / cnt[new][:, None]
        k = k | new
    return Image.fromarray(np.dstack([out, al]).astype(np.uint8), "RGBA")


def atlas():
    names = sorted(list(PLATES) + ["muzzle_flash_0"])   # F0 is the native re-cut, not a copy
    ims = {n: Image.open(f"{IMAGES}/{n}.png").convert("RGBA") for n in names}
    order = sorted(names, key=lambda n: (-ims[n].height, n))
    # first-fit decreasing-height shelves (v2fix: the next-fit shelf packer overflowed to a 2048x2048 page once
    # occluder_phone was added; first-fit keeps the page at 2048x1024)
    PAD, W = 2, 2048
    shelves = []            # [y, height incl. pad, x used]
    y = 0
    pos = {}
    for n in order:
        w, h = ims[n].size
        for sh in shelves:
            if sh[2] + w + PAD <= W and h + PAD <= sh[1]:
                pos[n] = (sh[2] + PAD, sh[0] + PAD)
                sh[2] += w + PAD
                break
        else:
            shelves.append([y, h + PAD, w + PAD])
            pos[n] = (PAD, y + PAD)
            y += h + PAD
    H = 1 << int(math.ceil(math.log2(y + PAD)))
    page = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    lines = ["swoob_rig_v2.png", f"size: {W}, {H}", "filter: Linear, Linear", "pma: false"]
    for n in names:
        px, py = pos[n]
        page.paste(bleed(ims[n]), (px, py))
        w, h = ims[n].size
        lines += [n, f"bounds: {px}, {py}, {w}, {h}"]
    page.save(ROOT + "/swoob_rig_v2.png")
    open(ROOT + "/swoob_rig_v2.atlas", "w", newline="\n").write("\n".join(lines) + "\n")
    print("atlas", W, H, len(names), "regions")


# --------------------------------------------------------------------------------------------- #
# stage: preview (render-only copies; the shipped jsons are never modified)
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
    res = {}
    for name, t0 in parts:
        a = doc["animations"][name]
        for kind in ("bones", "slots"):
            for tgt, tls in a.get(kind, {}).items():
                for tl, keys in tls.items():
                    res.setdefault(kind, {}).setdefault(tgt, {}).setdefault(tl, []).extend(shift_keys(keys, t0))
        if "events" in a:
            res.setdefault("events", []).extend(shift_keys(a["events"], t0))
    for kind in ("bones", "slots"):
        for tgt, tls in res.get(kind, {}).items():
            for tl in tls:
                tls[tl].sort(key=lambda k: k["time"])
    if "events" in res:
        res["events"].sort(key=lambda k: k["time"])
    res.setdefault("slots", {}).setdefault("bounds_anchor", {})["alpha"] = [{"time": 0, "value": 0}, {"time": pad_to, "value": 0}]
    return res


def normal_round(shots):     # same gun on consecutive 340 ms shots: fire at T, muzzle at T + ANT, round-robin
    p = []
    for n, k in enumerate(shots):
        p += [("fire", k * 0.340), (MUZZLE_SLOTS[n % 2], k * 0.340 + FIRE["ANT"])]
    return p


def turbo_round(n_shots):
    p = []
    for n in range(n_shots):
        p += [("fire_turbo", n * 0.150), (MUZZLE_SLOTS[n % 2], n * 0.150 + FIRE_TURBO["ANT"])]
    return p


PREVIEW_CANNON = {
    "round_normal": normal_round([0, 1, 2]),          # the worst case: the same gun three times back to back
    "round_turbo": turbo_round(8),                    # same gun, 8 shots at 150 ms
    "fire_single": normal_round([0]),                 # one shot + 1.68 s of terminal hold (V32 by eye)
    "fire_reduced_x2": [("fire_reduced", 0.060), ("fire_reduced", 0.400)],
    "idle": [("idle", 0.0)],
}
# isolations: (tag, visible slots). Camera fixed by the anchor, so every isolation registers with the composite.
ISO = {"barrel": ["barrel"], "muzzle": MUZZLE_SLOTS, "static": ["basepatch", "bastion", "occluder"],
       "nobarrel": ["basepatch", "bastion", "shadow", "carriage", "occluder"] + MUZZLE_SLOTS}
CANNON_SCALE = {"bl": 2.0, "br": 2.0, "phone": 2 * 0.30 * 2.6262}   # render px per unit (box-averaged /2 afterwards)
CANNON_HALF = {"bl": 320, "br": 320, "phone": 450}                   # window half-size in units around the anchor centre
IMPACT_RENDER = {"desk88": 4 * 0.88, "phone60": 4 * 0.60}             # render px per unit (= 4x CSS; /2 -> 2x CSS)
IMPACT_HALF = 170


def isolate(doc, keep):
    d = json.loads(json.dumps(doc))
    for sl in d["slots"]:
        if sl["name"] in ("bounds_anchor",) or sl["name"] in keep:
            continue
        sl["color"] = "ffffff00"
    for a in d["animations"].values():
        for tgt in list(a.get("slots", {})):
            if tgt not in keep and tgt != "bounds_anchor":
                a["slots"][tgt].pop("alpha", None)
                a["slots"][tgt].pop("rgba", None)
    return d


def preview():
    os.makedirs(RENDER + "/_json", exist_ok=True)
    geo = json.load(open(ROOT + "/geometry_v2.json"))
    for kind in ("bl", "br", "phone"):
        doc = json.load(open(ROOT + f"/cannon_{kind}.json"))
        want = ["round_normal", "round_turbo", "fire_single"] + (["fire_reduced_x2", "idle"] if kind == "bl" else [])
        comp = dict(doc)
        comp["animations"] = {k: compose(doc, PREVIEW_CANNON[k]) for k in want}
        steps_by_json = {}
        pj = RENDER + f"/_json/cannon_{kind}_preview.json"
        json.dump(comp, open(pj, "w"), indent=1)
        steps_by_json[pj] = [("", want)]
        for tag, keep in ISO.items():
            iso = isolate(comp, keep)
            iso["animations"] = {k: iso["animations"][k] for k in ("round_normal", "round_turbo")}
            pji = RENDER + f"/_json/cannon_{kind}_iso_{tag}.json"
            json.dump(iso, open(pji, "w"), indent=1)
            steps_by_json[pji] = [(f"iso_{tag}_", ["round_normal", "round_turbo"])]
        sc, half = CANNON_SCALE[kind], CANNON_HALF[kind]
        px = int(round(2 * half * sc / 2)) * 2
        for pjx, lst in steps_by_json.items():
            steps = [{"tool": "spine_load"}]
            for prefix, anims in lst:
                for a in anims:
                    steps.append({"tool": "spine_render_sequence", "animation": a,
                                  "outDir": f"{RENDER}/_2x/{prefix}{a}_{kind}", "prefix": "f", "fps": 30,
                                  "width": px, "height": px, "scale": sc, "fitSetupPose": True,
                                  "background": "transparent", "imagesDir": IMAGES})
            # rest-pose probe at 2 px per unit (box-averaged to 1 px per plate px) for the registration check
            if kind == "phone":
                tag = os.path.basename(pjx).replace(".json", "")
                os.makedirs(f"{RENDER}/_2x/rest", exist_ok=True)
                steps.append({"tool": "spine_render_frame", "animation": "round_normal", "time": 0.0,
                              "width": 4 * half, "height": 4 * half, "scale": 2.0, "fitSetupPose": True,
                              "background": "transparent", "imagesDir": IMAGES,
                              "outFile": f"{RENDER}/_2x/rest/{tag}.png"})
            tag = os.path.basename(pjx).replace(".json", "")
            json.dump({"file": pjx, "verbose": False, "steps": steps}, open(RECIPES + f"/recipe_render_{tag}.json", "w"), indent=1)
    doc = json.load(open(ROOT + "/impact.json"))
    comp = dict(doc)
    comp["animations"] = {"hit_pad": compose(doc, [("hit", 0.0)]), "splash_pad": compose(doc, [("splash", 0.0)])}
    pj = RENDER + "/_json/impact_preview.json"
    json.dump(comp, open(pj, "w"), indent=1)
    steps = [{"tool": "spine_load"}]
    for host, sc in IMPACT_RENDER.items():
        px = int(round(2 * IMPACT_HALF * sc / 2)) * 2
        for a in ("hit_pad", "splash_pad"):
            steps.append({"tool": "spine_render_sequence", "animation": a, "outDir": f"{RENDER}/_2x/{a}_{host}",
                          "prefix": "f", "fps": 30, "width": px, "height": px, "scale": sc, "fitSetupPose": True,
                          "background": "transparent", "imagesDir": IMAGES})
        # G-FIRE samples: the MIDPOINT of every 24 fps frame (keys sit on 24 fps boundaries) + one at +292.5 ms
        os.makedirs(f"{RENDER}/_2x/hit24_{host}", exist_ok=True)
        for k, t in enumerate([(j + 0.5) / 24.0 for j in range(7)] + [0.2925]):
            steps.append({"tool": "spine_render_frame", "animation": "hit_pad", "time": round(t, 6), "width": px,
                          "height": px, "scale": sc, "fitSetupPose": True, "background": "transparent",
                          "imagesDir": IMAGES, "outFile": f"{RENDER}/_2x/hit24_{host}/f_{k:04d}.png"})
    json.dump({"file": pj, "verbose": False, "steps": steps}, open(RECIPES + "/recipe_render_impact.json", "w"), indent=1)
    # the SHIPPED clips rendered with NO duration arg: frame count = the clip's own length (gotcha 6)
    steps = [{"tool": "spine_load"}]
    for a in ("idle", "fire", "fire_turbo", "fire_reduced", "muzzle_a", "muzzle_b"):
        steps.append({"tool": "spine_render_sequence", "animation": a, "outDir": f"{RENDER}/_raw/{a}_bl", "prefix": "f",
                      "fps": 30, "width": 200, "height": 200, "scale": 0.25, "fitSetupPose": True, "imagesDir": IMAGES})
    json.dump({"file": ROOT + "/cannon_bl.json", "verbose": False, "steps": steps}, open(RECIPES + "/recipe_raw_cannon.json", "w"), indent=1)
    steps = [{"tool": "spine_load"}]
    for a in ("hit", "splash"):
        steps.append({"tool": "spine_render_sequence", "animation": a, "outDir": f"{RENDER}/_raw/{a}", "prefix": "f",
                      "fps": 30, "width": 200, "height": 200, "scale": 1.0, "fitSetupPose": True, "imagesDir": IMAGES})
    steps.append({"tool": "spine_render_frame", "animation": "hit", "time": 0.07, "atlas": ROOT + "/swoob_rig_v2.atlas",
                  "width": 400, "height": 400, "scale": 1.6, "fitSetupPose": True, "outFile": RENDER + "/_raw/atlas_probe_hit.png"})
    json.dump({"file": ROOT + "/impact.json", "verbose": False, "steps": steps}, open(RECIPES + "/recipe_raw_impact.json", "w"), indent=1)
    print("preview jsons + render recipes written")


if __name__ == "__main__":
    stage = sys.argv[1] if len(sys.argv) > 1 else "recipes"
    {"plates": plates, "recipes": recipes, "atlas": atlas, "preview": preview}[stage]()

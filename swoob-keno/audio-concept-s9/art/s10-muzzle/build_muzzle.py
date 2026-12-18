"""INT-C3 softer normal muzzle flash - JSON-key route, no Spine Editor, atlas unchanged (rigotty, S10).

Reads the LIVE v2 exports (art/r3/rig/v2/cannon_{bl,br,phone}.json, read-only), replaces ONLY the two animations
`muzzle_a` / `muzzle_b` with key tables generated from the Python data below, and writes:
  new/            the shipping candidate (cannon_bl/br/phone.json + an unchanged impact.json copy)
  orig/           byte copies of the live files (made once by hand; the BEFORE)
  <v>_body/       MEASURE-ONLY: muzzle slots never visible (alpha 0) -> the recoil floor (body only)
  <v>_still/      MEASURE-ONLY: fire / fire_turbo bone keys flattened -> the muzzle layer without recoil
Everything outside animations.muzzle_a / muzzle_b is asserted identical to the live file (skeleton, bones, slots,
skins, events, fire, fire_turbo, fire_reduced, idle). The game renderer (js/cannon-rig.js drawSkeleton) uses slot ALPHA,
attachments and bone transforms only - RGB tints are ignored - so the design uses nothing else.
   python art/s10-muzzle/build_muzzle.py [name] [json overrides of D]   (run from swoob-keno/; default name = new)
"""
import json, copy, os, hashlib

ROOT = os.getcwd()
LIVE = f"{ROOT}/art/r3/rig/v2"
OUT = f"{ROOT}/art/s10-muzzle"
GUNS = ["cannon_bl", "cannon_br", "cannon_phone"]

# ---------------------------------------------------------------------------------------------------------------
# DESIGN (times in seconds from the shot's fireAt; the clip starts at fireAt, trackTime = now - S, so keys are NOT
# frame-aligned in play and KEY_EPS does not apply; every attachment swap is stepped on the preceding key).
#   0 .. SWAP      muzzle_flash_0 (the compact fireball): the ONE light peak, full alpha, a small scale settle.
#   SWAP .. END    muzzle_flash_2 (smoke only - the long jet plate muzzle_flash_1 is dropped): starts below the
#                  fireball's brightness, then ONE smooth monotone fade to 0, fixed in place (bones re-parented to `frame`).
#   No re-brightening key anywhere (a rise after a fall = a second flash at that pixel).
# ---------------------------------------------------------------------------------------------------------------
D = dict(
    SWAP=0.050,          # fireball held 50 ms (3 frames at 60 Hz)
    FB_SCALE0=1.0,       # fireball scale at t=0
    FB_SCALE1=1.0,       # fireball scale at SWAP
    SMOKE_A0=0.80,       # smoke alpha at the swap
    END=0.36,            # smoke gone (alpha 0, attachment null)
    SMOKE_EASE=(0.55, 0.0, 0.85, 0.6),   # alpha ease over SWAP..END as a CSS-like 0..1 bezier (x1,y1,x2,y2) of progress:
                                         # the smoke holds, then dissipates (candidate c5; c3 = (0.25,0,0.55,1), END 0.34)
    SMOKE_SCALE0=1.0,    # NO swell: a growing smoke plate sweeps its lobes and gaps across pixels = extra flashes
    SMOKE_SCALE1=1.0,    # (c1 swell 1.18: 13 transitions/window at the muzzle, c4 slow 0.88->1.0: still 13)
    SCALE_EASE=(0.2, 0.6, 0.4, 1.0),     # ease-out swell
    DRIFT=0.0,           # extra forward drift of the smoke along the barrel (barrel-local x units) over SWAP..END
    SMOKE_A1=0.0,        # smoke alpha reached at END (0 = a smooth fade all the way; > 0 = fade, then the null swap cuts it)
    CUT=False,           # CONTROL ONLY: smoke alpha held, then cut to 0 at END (a hard edge; proves what 2.3.2 at 340 ms costs)
    REPARENT=True,       # muzzle_a / muzzle_b bones: parent barrel -> frame, same rest world transform (see reparent())
)


def reparent(j):
    """Move the two MUZZLE bones (not `mouth`, which the shell launch reads) from `barrel` to `frame`, keeping their rest
    world transform: frame -> carriage (identity at rest) -> barrel (rotation r) -> muzzle (x, y). Under `frame` the
    flame and smoke no longer ride the recoil (carriage translate + barrel rotate in fire / fire_turbo stay untouched):
    what leaves the muzzle stays where it was fired, in normal AND turbo, and the barrel recoils out of it."""
    import math
    bones = {b["name"]: b for b in j["bones"]}
    car, bar = bones["carriage"], bones["barrel"]
    assert car.get("x", 0) == 0 and car.get("y", 0) == 0 and "rotation" not in car and "scaleX" not in car and "scaleY" not in car
    assert bar.get("x", 0) == 0 and bar.get("y", 0) == 0 and "scaleX" not in bar and "scaleY" not in bar
    r = bar.get("rotation", 0.0)
    c, s = math.cos(math.radians(r)), math.sin(math.radians(r))
    for m in ("muzzle_a", "muzzle_b"):
        b = bones[m]
        assert b["parent"] == "barrel" and "rotation" not in b and "scaleX" not in b
        x, y = b.get("x", 0.0), b.get("y", 0.0)
        b["parent"] = "frame"
        b["x"], b["y"] = round(c * x - s * y, 6), round(s * x + c * y, 6)
        b["rotation"] = round(r, 6)
    return j


def r5(v):
    return round(v, 5)


def bez(t0, v0, t1, v1, e):
    """Spine 4.x absolute bezier control points for one value from a 0..1 ease (x1,y1,x2,y2)."""
    x1, y1, x2, y2 = e
    return [r5(t0 + (t1 - t0) * x1), r5(v0 + (v1 - v0) * y1), r5(t0 + (t1 - t0) * x2), r5(v0 + (v1 - v0) * y2)]


def muzzle_clip(slot, d):
    S, E = d["SWAP"], d["END"]
    att = [
        {"time": 0, "name": "muzzle_flash_0", "curve": "stepped"},
        {"time": r5(S), "name": "muzzle_flash_2", "curve": "stepped"},
        {"time": r5(E), "name": None, "curve": "stepped"},
    ]
    alpha = [
        {"time": 0, "value": 1, "curve": "stepped"},
        {"time": r5(S), "value": d["SMOKE_A0"], "curve": "stepped" if d.get("CUT") else bez(S, d["SMOKE_A0"], E, d["SMOKE_A1"], d["SMOKE_EASE"])},
        {"time": r5(E), "value": d["SMOKE_A1"]},
    ]
    s0, s1 = d["SMOKE_SCALE0"], d["SMOKE_SCALE1"]
    sc = bez(S, s0, E, s1, d["SCALE_EASE"])
    scale = [
        {"time": 0, "x": d["FB_SCALE0"], "y": d["FB_SCALE0"],
         "curve": [0, d["FB_SCALE0"], r5(S), d["FB_SCALE1"], 0, d["FB_SCALE0"], r5(S), d["FB_SCALE1"]] if d["FB_SCALE0"] != d["FB_SCALE1"] else "stepped"},
        {"time": r5(S), "x": s0, "y": s0, "curve": sc + sc},
        {"time": r5(E), "x": s1, "y": s1},
    ]
    if scale[0]["curve"] != "stepped":   # linear settle for the fireball: a plain 2-point line
        scale[0]["curve"] = [r5(S / 3), r5(d["FB_SCALE0"] + (d["FB_SCALE1"] - d["FB_SCALE0"]) / 3), r5(2 * S / 3), r5(d["FB_SCALE0"] + 2 * (d["FB_SCALE1"] - d["FB_SCALE0"]) / 3)] * 2
    bones = {slot: {"scale": scale}}
    if d["DRIFT"]:
        dr = bez(S, 0, E, d["DRIFT"], d["SCALE_EASE"])
        bones[slot]["translate"] = [
            {"time": 0, "curve": "stepped"},
            {"time": r5(S), "curve": dr + [r5(S), 0, r5(E), 0]},
            {"time": r5(E), "x": d["DRIFT"]},
        ]
    return {"slots": {slot: {"attachment": att, "alpha": alpha}}, "bones": bones}


def dump(obj, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    txt = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(txt)
    return hashlib.md5(txt.encode()).hexdigest()


def body_only(j):
    j = copy.deepcopy(j)
    for m in ("muzzle_a", "muzzle_b"):
        j["animations"][m]["slots"][m]["alpha"] = [{"time": 0, "value": 0}]
    return j


def still(j):
    j = copy.deepcopy(j)
    for a in ("fire", "fire_turbo"):
        for b, tl in j["animations"][a]["bones"].items():
            for k in tl.values():
                for key in k:
                    for f in ("x", "y", "value"):
                        if f in key:
                            key[f] = 0
                    key.pop("curve", None)
    return j


def main():
    import sys
    name = sys.argv[1] if len(sys.argv) > 1 else "new"
    if len(sys.argv) > 2:
        D.update(json.loads(sys.argv[2]))
    report = {"name": name, "design": D, "files": {}}
    variants = {"orig": {}, name: {}}
    for g in GUNS:
        live = json.load(open(f"{LIVE}/{g}.json", encoding="utf-8"))
        new = copy.deepcopy(live)
        for m in ("muzzle_a", "muzzle_b"):
            new["animations"][m] = muzzle_clip(m, D)
        if D["REPARENT"]:
            reparent(new)
        # nothing else may change (bones only by reparent(), and only the two muzzle bones)
        for k in live:
            if k != "animations" and k != "bones":
                assert live[k] == new[k], (g, k)
        for a, b in zip(live["bones"], new["bones"]):
            assert a == b or (a["name"] in ("muzzle_a", "muzzle_b") and D["REPARENT"]), (g, a["name"])
        for a in live["animations"]:
            if a not in ("muzzle_a", "muzzle_b"):
                assert live["animations"][a] == new["animations"][a], (g, a)
        variants["orig"][g] = live
        variants[name][g] = new
        report["files"][f"{name}/{g}.json"] = dump(new, f"{OUT}/{name}/{g}.json")
    impact = open(f"{LIVE}/impact.json", "rb").read()
    for v, gs in variants.items():
        for suffix, fn in (("_body", body_only), ("_still", still)):
            for g, j in gs.items():
                dump(fn(j), f"{OUT}/{v}{suffix}/{g}.json")
            open(f"{OUT}/{v}{suffix}/impact.json", "wb").write(impact)
    open(f"{OUT}/{name}/impact.json", "wb").write(impact)
    json.dump(report, open(f"{OUT}/numbers/build_report_{name}.json", "w"), indent=1)
    print("built", report["files"])


if __name__ == "__main__":
    main()

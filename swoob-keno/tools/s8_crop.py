#!/usr/bin/env python3
"""S8 layer cropper (HIT-RULES-D14 § S8 rev 2, Q6: crop each layer to content, keep offsets).

Every S8 sprite is authored on a 432x488 canvas; the 352x320 tile frame sits at (40,168).
Strips are frames left->right, each frame 432 wide. This tool:
  1. crops every layer to its visible content (alpha > 0, pad 2 px, clamped to the canvas);
     a strip gets ONE box = union of the alpha bbox over all its frames, so frames stay aligned;
  2. writes art/s8/crop/<name>.png (strips stay strips) + art/s8/crop/manifest.json
     (box in canvas px, CSS % of the tile frame, anchors in canvas / crop-local px / crop-local %);
  3. verifies every frame by re-expanding the cropped file (read back from disk) onto a blank
     canvas and diffing it with the original, plus a few composited transitions;
  4. reports decoded bitmap memory (sum w*h*4 over frames) and PNG bytes, before vs after.

Re-runnable: sources are scanned in order v2 -> v3 -> v4; a later version replaces a same-named
layer (logged). Stale PNGs in art/s8/crop/ that are no longer produced are removed.
Presentation only: reads art/s8/v*/out, writes art/s8/crop/** and nothing else.

Usage:  python tools/s8_crop.py            (exit 1 if any lossless / cut check fails)
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
S8 = ROOT / "art" / "s8"
OUT = S8 / "crop"

CANVAS_W, CANVAS_H = 432, 488
TILE = (40, 168, 352, 320)  # x, y, w, h of the tile frame inside the canvas
PAD = 2
MIB = 1024 * 1024

# (source dir, filter). Later entries override earlier ones for the same file name.
# v2: only the approved boat layers + pick splash + raft shadow (v2 raft art is superseded by v3).
SOURCES = [
    ("v2/out", lambda n: n.startswith("boat_") or n in ("pick_splash_strip.png", "raft_shadow.png")),
    ("v3/out", lambda n: True),
    ("v4/out", lambda n: True),
]

# Layers that are authored but NOT loaded at runtime (excluded from the runtime memory tally).
NOT_RUNTIME = {"boat_idle"}  # hull+rig composite; reference for boat_wreck f0 (HIT-RULES S8 rev 2)

# Anchors in canvas px. Boat waterline is MEASURED at run time from boat_ripple (centre of its alpha
# bbox = the ripple ring around the hull at the water plane); the constant is the fallback.
RAFT_WATERLINE_Y = 476          # HANDOFF v3: raft bbox bottoms at 476 (bottom stays at z 0 -> same WL)
BOAT_WATERLINE_FALLBACK = (222.0, 364.0)
BOAT_RIG_PIVOT = (276.5, 260.8)  # HANDOFF v2: rig pivot "at mast base" = canvas (276.5, 260.8)


def is_raft(stem: str) -> bool:
    return stem.startswith("raft_") and stem != "raft_shadow"


def is_boat(stem: str) -> bool:
    return stem.startswith("boat_")


# ---------------------------------------------------------------- helpers
def load_rgba(p: Path) -> np.ndarray:
    im = Image.open(p)
    if im.mode != "RGBA":
        im = im.convert("RGBA")
    return np.array(im)


def frames_of(arr: np.ndarray, name: str) -> list[np.ndarray]:
    h, w = arr.shape[:2]
    if h != CANVAS_H or w % CANVAS_W:
        raise ValueError(f"{name}: {w}x{h} is not N x {CANVAS_W} by {CANVAS_H}")
    return [arr[:, i * CANVAS_W:(i + 1) * CANVAS_W] for i in range(w // CANVAS_W)]


def union_box(frames: list[np.ndarray]) -> tuple[int, int, int, int] | None:
    """Union alpha>0 bbox over frames, padded and clamped. Returns x, y, w, h or None if empty."""
    mask = np.zeros((CANVAS_H, CANVAS_W), bool)
    for f in frames:
        mask |= f[..., 3] > 0
    ys, xs = np.nonzero(mask)
    if not len(xs):
        return None
    x0 = max(0, int(xs.min()) - PAD)
    y0 = max(0, int(ys.min()) - PAD)
    x1 = min(CANVAS_W, int(xs.max()) + 1 + PAD)
    y1 = min(CANVAS_H, int(ys.max()) + 1 + PAD)
    return x0, y0, x1 - x0, y1 - y0


def expand(crop: np.ndarray, box) -> np.ndarray:
    x, y, w, h = box
    full = np.zeros((CANVAS_H, CANVAS_W, 4), np.uint8)
    full[y:y + h, x:x + w] = crop
    return full


def premul(a: np.ndarray) -> np.ndarray:
    """Premultiplied RGBA (what a browser holds after decode): alpha-0 pixels become 0,0,0,0."""
    a = a.astype(np.uint16)
    out = a.copy()
    out[..., :3] = (a[..., :3] * a[..., 3:4] + 127) // 255
    return out


def comp(layers: list[np.ndarray], bg=(24, 64, 72, 255)) -> np.ndarray:
    base = Image.new("RGBA", (CANVAS_W, CANVAS_H), bg)
    for L in layers:
        base.alpha_composite(Image.fromarray(L, "RGBA"))
    return np.array(base).astype(np.int16)


def pct(v: float, of: float) -> str:
    return f"{v / of * 100:.4f}%"


def anchor(canvas_xy, box):
    x, y, w, h = box
    lx, ly = canvas_xy[0] - x, canvas_xy[1] - y
    return {
        "canvas": [round(canvas_xy[0], 2), round(canvas_xy[1], 2)],
        "local": [round(lx, 2), round(ly, 2)],
        "localPct": [pct(lx, w), pct(ly, h)],          # e.g. transform-origin inside the cropped frame
        "tilePct": [pct(canvas_xy[0] - TILE[0], TILE[2]), pct(canvas_xy[1] - TILE[1], TILE[3])],
    }


# ---------------------------------------------------------------- main
def collect() -> tuple[dict[str, Path], list[str]]:
    chosen: dict[str, Path] = {}
    log = []
    for rel, keep in SOURCES:
        d = S8 / rel
        if not d.is_dir():
            log.append(f"source {rel}: absent (skipped)")
            continue
        for p in sorted(d.glob("*.png")):
            if not keep(p.name) or p.name.startswith("ambient_"):  # ambient strips are pre-cropped, off the tile canvas
                continue
            if p.name in chosen:
                log.append(f"{p.name}: {chosen[p.name].parent.parent.name} -> {rel.split('/')[0]} (override)")
            chosen[p.name] = p
    return chosen, log


def measure_boat_waterline(chosen: dict[str, Path]):
    p = chosen.get("boat_ripple.png")
    if p is None:
        return BOAT_WATERLINE_FALLBACK, "fallback constant (boat_ripple absent)"
    al = load_rgba(p)[..., 3]
    ys, xs = np.nonzero(al > 0)
    c = ((xs.min() + xs.max()) / 2.0, (ys.min() + ys.max()) / 2.0)
    return (float(c[0]), float(c[1])), "centre of boat_ripple alpha bbox (ripple ring at the water plane)"


def main() -> int:
    chosen, srclog = collect()
    OUT.mkdir(parents=True, exist_ok=True)
    boat_wl, boat_wl_how = measure_boat_waterline(chosen)

    manifest = {
        "canvas": [CANVAS_W, CANVAS_H],
        "tileFrame": list(TILE),
        "pad": PAD,
        "note": "box = [x,y,w,h] in canvas px; css = % of the tile frame (place the cropped image inside a "
                "tile-sized box exactly where the full canvas put it); strips: frames left->right, each frameW "
                "wide, background-size = frames*100% x 100%.",
        "boatWaterlineMeasured": {"canvas": [round(boat_wl[0], 2), round(boat_wl[1], 2)], "how": boat_wl_how},
        "files": {},
    }
    verify = {"files": {}, "transitions": {}, "sources": srclog}
    ok = True
    cropped_frames: dict[str, list[np.ndarray]] = {}
    orig_frames: dict[str, list[np.ndarray]] = {}
    mem = {"runtime": [0, 0, 0], "all": [0, 0, 0]}   # [frames, before bytes, after bytes]
    fbytes = {"runtime": [0, 0], "all": [0, 0]}
    produced = set()

    for name, src in sorted(chosen.items()):
        stem = name[:-4]
        arr = load_rgba(src)
        frames = frames_of(arr, name)
        box = union_box(frames)
        empty = box is None
        if empty:
            box = (0, 0, 1, 1)
        x, y, w, h = box
        crops = [f[y:y + h, x:x + w].copy() for f in frames]
        strip = np.concatenate(crops, axis=1) if len(crops) > 1 else crops[0]
        dst = OUT / name
        Image.fromarray(strip, "RGBA").save(dst, optimize=True)
        produced.add(name)

        # ---- verify from the file on disk
        back = load_rgba(dst)
        back_frames = [back[:, i * w:(i + 1) * w] for i in range(len(frames))]
        max_raw = max_pm = cut = stray = 0
        for fo, fc in zip(frames, back_frames):
            full = expand(fc, box)
            d = np.abs(full.astype(np.int16) - fo.astype(np.int16))
            max_raw = max(max_raw, int(d.max()))
            max_pm = max(max_pm, int(np.abs(premul(full).astype(np.int32) - premul(fo).astype(np.int32)).max()))
            outside = np.ones((CANVAS_H, CANVAS_W), bool)
            outside[y:y + h, x:x + w] = False
            cut += int(((fo[..., 3] > 0) & outside).sum())
            stray += int(((fo[..., 3] == 0) & outside & (fo[..., :3] != 0).any(-1)).sum())
            max_in_box = int(d[y:y + h, x:x + w].max())
            if max_in_box:
                ok = False
        if cut or max_pm:
            ok = False
        cropped_frames[stem] = [expand(fc, box) for fc in back_frames]
        orig_frames[stem] = frames
        verify["files"][name] = {
            "frames": len(frames), "box": list(box), "empty": empty,
            "maxDiffPremultipliedRGBA": max_pm,
            "maxDiffStraightRGBA": max_raw,
            "alphaPixelsCut": cut,
            "droppedInvisibleRGB_alpha0": stray,
        }

        # ---- anchors
        anchors = {}
        if is_raft(stem):
            anchors["waterline"] = anchor((CANVAS_W / 2.0, RAFT_WATERLINE_Y), box)
            anchors["waterline"]["kind"] = "raft waterline, canvas y 476 (x = canvas centre)"
        elif is_boat(stem):
            anchors["waterline"] = anchor(boat_wl, box)
            anchors["waterline"]["kind"] = "boat hull waterline centre (" + boat_wl_how + ")"
        if stem == "boat_rig":
            anchors["rigPivot"] = anchor(BOAT_RIG_PIVOT, box)
            anchors["rigPivot"]["kind"] = "rig rotation pivot (HANDOFF v2 value)"

        n = len(frames)
        manifest["files"][name] = {
            "src": src.relative_to(ROOT).as_posix(),
            "canvas": [CANVAS_W, CANVAS_H],
            "tileFrame": list(TILE),
            "box": list(box),
            "empty": empty,
            "runtime": stem not in NOT_RUNTIME,
            "frames": n,
            "frameW": w,
            "frameH": h,
            "css": {
                "left": pct(x - TILE[0], TILE[2]),
                "top": pct(y - TILE[1], TILE[3]),
                "width": pct(w, TILE[2]),
                "height": pct(h, TILE[3]),
                "backgroundSize": f"{n * 100}% 100%" if n > 1 else "100% 100%",
            },
            "anchors": anchors,
        }

        before = n * CANVAS_W * CANVAS_H * 4
        after = n * w * h * 4
        sb, sa = src.stat().st_size, dst.stat().st_size
        for k in (["all", "runtime"] if stem not in NOT_RUNTIME else ["all"]):
            mem[k][0] += n
            mem[k][1] += before
            mem[k][2] += after
            fbytes[k][0] += sb
            fbytes[k][1] += sa

    # stale files from earlier runs
    stale = [p.name for p in OUT.glob("*.png") if p.name not in produced]
    for s in stale:
        (OUT / s).unlink()

    # ---- transitions: composite cropped-vs-original
    def tr(label, layers_c, layers_o):
        d = int(np.abs(comp(layers_c) - comp(layers_o)).max())
        verify["transitions"][label] = {"maxDiffCroppedVsOriginal": d}
        return d

    for v in "abc":
        k = f"raft_{v}"
        if all(f"{k}_{s}" in orig_frames for s in ("idle", "break_strip", "return_strip")):
            C = lambda s, i=0: cropped_frames[f"{k}_{s}"][i]
            O = lambda s, i=0: orig_frames[f"{k}_{s}"][i]
            foam = f"{k}_foam" in orig_frames
            fc = [C("foam")] if foam else []
            fo = [O("foam")] if foam else []
            nb = len(orig_frames[f"{k}_break_strip"])
            nr = len(orig_frames[f"{k}_return_strip"])
            ok &= tr(f"{k}: idle(+foam)", [C("idle")] + fc, [O("idle")] + fo) == 0
            ok &= tr(f"{k}: break f0", [C("break_strip", 0)], [O("break_strip", 0)]) == 0
            ok &= tr(f"{k}: break f{nb - 1}", [C("break_strip", nb - 1)], [O("break_strip", nb - 1)]) == 0
            ok &= tr(f"{k}: return f{nr - 1}", [C("return_strip", nr - 1)], [O("return_strip", nr - 1)]) == 0
            # content properties (same on cropped and original): how big is each seam?
            verify["transitions"][f"{k}: seam idle->break f0 (cropped)"] = {
                "maxDiff": int(np.abs(comp([C("idle")]) - comp([C("break_strip", 0)])).max())}
            verify["transitions"][f"{k}: seam return last vs idle (cropped)"] = {
                "maxDiff": int(np.abs(comp([C("idle")]) - comp([C("return_strip", nr - 1)])).max()),
                "maxDiffOriginal": int(np.abs(comp([O("idle")]) - comp([O("return_strip", nr - 1)])).max())}
    boat = [s for s in ("boat_water_shadow", "boat_ripple", "boat_hull", "boat_rig", "boat_foam") if s in orig_frames]
    if boat:
        ok &= tr("boat: " + "+".join(boat), [cropped_frames[s][0] for s in boat], [orig_frames[s][0] for s in boat]) == 0
    if "boat_idle" in orig_frames and {"boat_hull", "boat_rig"} <= set(orig_frames):
        verify["transitions"]["boat: hull+rig (cropped) vs boat_idle (original)"] = {
            "maxDiff": int(np.abs(comp([cropped_frames["boat_hull"][0], cropped_frames["boat_rig"][0]])
                                  - comp([orig_frames["boat_idle"][0]])).max())}
    if "pick_splash_strip" in orig_frames:
        n = len(orig_frames["pick_splash_strip"])
        ok &= tr("pick_splash all frames", [cropped_frames["pick_splash_strip"][i] for i in range(n)],
                 [orig_frames["pick_splash_strip"][i] for i in range(n)]) == 0

    # ---- memory
    def memrow(k):
        f, b, a = mem[k]
        return {"frames": f, "decodedBeforeMiB": round(b / MIB, 3), "decodedAfterMiB": round(a / MIB, 3),
                "pngBytesBefore": fbytes[k][0], "pngBytesAfter": fbytes[k][1]}
    verify["memory"] = {"runtime": memrow("runtime"), "allIncludingReference": memrow("all")}
    verify["staleRemoved"] = stale
    verify["pass"] = bool(ok)
    manifest["memory"] = verify["memory"]

    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    (OUT / "verify.json").write_text(json.dumps(verify, indent=2) + "\n", encoding="utf-8")

    # ---- console report
    print(f"S8 crop: {len(chosen)} layers -> {OUT.relative_to(ROOT).as_posix()}")
    for line in srclog:
        print("  src:", line)
    print(f"  boat waterline measured {boat_wl} ({boat_wl_how})")
    print(f"  {'file':34s} fr  box(x,y,w,h)          pmDiff rawDiff cut dropInvisRGB")
    for name, r in verify["files"].items():
        print(f"  {name:34s} {r['frames']:2d}  {str(r['box']):22s} {r['maxDiffPremultipliedRGBA']:6d} "
              f"{r['maxDiffStraightRGBA']:7d} {r['alphaPixelsCut']:3d} {r['droppedInvisibleRGB_alpha0']:7d}"
              + ("  EMPTY" if r["empty"] else ""))
    for k, r in verify["transitions"].items():
        print(f"  transition {k}: {r}")
    for k, r in verify["memory"].items():
        print(f"  memory[{k}]: {r}")
    if stale:
        print("  stale removed:", stale)
    print("PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())

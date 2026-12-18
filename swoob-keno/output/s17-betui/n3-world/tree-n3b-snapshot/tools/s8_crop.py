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
  4. reports decoded bitmap memory (sum w*h*4 over frames) and PNG bytes (source vs after).
Steps 1 and 3 need a full 432x488 canvas. The PRECROPPED files (below) have none: for them the lossless / alpha-cut /
cropped-vs-original checks are marked NOT APPLICABLE in verify.json, and instead every pin (md5, PNG size = frames x
box, box / frames sanity) is checked BEFORE anything is built, plus the cropped-vs-cropped checks that need no
original (raft idle->break f0 and return-last vs idle seams, boat hull+rig vs boat_idle).

The installed S13 set (art/s8/crop/) is PRE-CROPPED: its files come from the S11/S13 pipeline
(preview-s11-harbour/_s11/post_s13_set.py + the R4 chest files), which writes files already cropped to the
manifest box; no full canvas of them exists. So 25 of the 26 files are PRECROPPED sources, copied byte for byte,
box / frame count / md5 pinned in the sidecar sources.json of their folder:
  art/s8/s13_raft_A/   the 12 raft files (variant A, Tim's S13 pick)
  art/s8/s13_set/      the 13 boat / chest / pick-splash files
(The pre-S13 rafts, the old v3 folder, are no longer a source; do not point SOURCES back at them.)
The one full-canvas source left is raft_shadow.png (SOURCES, v2/out), cropped here as before (1x1, empty).
Presentation only: reads art/s8/*, writes the output folder and nothing else.

ALL-OR-NOTHING (S14): 1) every pin is checked first; 2) the whole set is built in a temp folder; 3) only after every
check passed it is swapped into the output folder, and only then are stale PNGs (no longer produced) removed. Any
failure: exit 1, nothing written.
GUARD (S14): art/s8/crop/ is the installed set. A bare run refuses; so does --out pointing at it (realpath,
case-insensitive on Windows); overwriting it needs --install.
Chain: this tool -> node tools/s8_crop_manifest_js.mjs (preview-s8 + audio-concept-s9 crop-manifest.js)
       -> node tools/s10_art_modules.mjs (js/s8-art-data.js).

Usage:  python tools/s8_crop.py --out DIR   scratch run into DIR (exit 1 if any lossless / cut / md5 check fails)
        python tools/s8_crop.py --install   overwrite art/s8/crop/ (reproduces the installed files byte for byte)
"""
from __future__ import annotations

import hashlib
import io
import json
import os
import shutil
import sys
import tempfile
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
# Full-canvas sources: only the raft shadow is left (everything else is PRECROPPED, S14; the old v2 boat / pick
# splash, v3 raft and v4 chest layers are the pre-S13 versions and are no longer sources).
SOURCES = [
    ("v2/out", lambda n: n == "raft_shadow.png"),
]

# Installed S13 set: already-cropped files + box/frames/md5 in each folder's sources.json. Wins over SOURCES.
PRECROPPED_DIRS = ("s13_raft_A", "s13_set")
PRECROPPED: dict[str, dict] = {}
for _d in PRECROPPED_DIRS:
    for _n, _e in json.loads((S8 / _d / "sources.json").read_text(encoding="utf-8"))["files"].items():
        PRECROPPED[_n] = {**_e, "dir": _d}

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
    for name in sorted(PRECROPPED):
        p = S8 / PRECROPPED[name]["dir"] / name
        if name in chosen:
            log.append(f"{name}: {chosen[name].parent.parent.name} -> {PRECROPPED[name]['dir']} (override)")
        chosen[name] = p
    return chosen, log


def measure_boat_waterline(chosen: dict[str, Path], pinned: dict[str, bytes]):
    p = chosen.get("boat_ripple.png")
    if p is None:
        return BOAT_WATERLINE_FALLBACK, "fallback constant (boat_ripple absent)"
    im = Image.open(io.BytesIO(pinned["boat_ripple.png"])) if "boat_ripple.png" in pinned else Image.open(p)
    al = np.array(im.convert("RGBA"))[..., 3]
    ys, xs = np.nonzero(al > 0)
    ox, oy = (PRECROPPED["boat_ripple.png"]["box"][:2]) if "boat_ripple.png" in PRECROPPED else (0, 0)  # crop -> canvas px
    c = ((xs.min() + xs.max()) / 2.0 + ox, (ys.min() + ys.max()) / 2.0 + oy)
    return (float(c[0]), float(c[1])), "centre of boat_ripple alpha bbox (ripple ring at the water plane)"


def _same_path(a: Path, b: Path) -> bool:
    """True if a and b are the same folder (realpath, case-insensitive on Windows; samefile when both exist)."""
    try:
        if a.exists() and b.exists():
            return os.path.samefile(a, b)
    except OSError:
        pass
    return os.path.normcase(os.path.realpath(a)) == os.path.normcase(os.path.realpath(b))


def check_pins() -> tuple[dict[str, bytes], list[str]]:
    """Verify EVERY pin of EVERY precropped source (present, md5, box / frames sanity, PNG size = frames x box)
    before anything is built or written. Returns the bytes that passed (the same bytes are staged later)."""
    good: dict[str, bytes] = {}
    errs: list[str] = []
    for name in sorted(PRECROPPED):
        pc = PRECROPPED[name]
        p = S8 / pc["dir"] / name
        if not p.is_file():
            errs.append(f"{name}: source missing ({p.relative_to(ROOT).as_posix()})")
            continue
        data = p.read_bytes()
        md5 = hashlib.md5(data).hexdigest()
        box, n = pc.get("box"), pc.get("frames")
        bad = []
        if md5 != pc.get("md5"):
            bad.append(f"md5 {md5} != pinned {pc.get('md5')}")
        if not (isinstance(box, list) and len(box) == 4 and all(isinstance(v, int) for v in box)
                and box[0] >= 0 and box[1] >= 0 and box[2] > 0 and box[3] > 0
                and box[0] + box[2] <= CANVAS_W and box[1] + box[3] <= CANVAS_H
                and isinstance(n, int) and n >= 1):
            bad.append(f"box/frames not valid: box={box} frames={n}")
        else:
            try:
                im = Image.open(io.BytesIO(data))
                if im.size != (n * box[2], box[3]):
                    bad.append(f"PNG size {im.size} != frames x box {(n * box[2], box[3])}")
                if im.mode != "RGBA":
                    bad.append(f"PNG mode {im.mode} != RGBA")
            except Exception as e:  # noqa: BLE001 - any decode failure is a pin failure
                bad.append(f"PNG unreadable: {e}")
        if bad:
            errs.append(f"{name}: " + "; ".join(bad))
        else:
            good[name] = data
    return good, errs


def main() -> int:
    global OUT
    argv = sys.argv[1:]
    installed = S8 / "crop"
    if argv == ["--install"]:
        OUT = installed          # explicit: overwrite the installed art/s8/crop/ (reproduces it byte for byte)
    elif len(argv) == 2 and argv[0] == "--out":
        if _same_path(Path(argv[1]), installed):
            print("REFUSED: --out resolves to the installed art/s8/crop/; use --install to overwrite it on purpose.")
            return 2
        OUT = Path(argv[1]).resolve()
    else:
        print("REFUSED: art/s8/crop/ is the installed S13 set; a bare run does not overwrite it.")
        print("  scratch run: python tools/s8_crop.py --out DIR")
        print("  overwrite:   python tools/s8_crop.py --install")
        return 2
    chosen, srclog = collect()

    # ---- phase 1: every pin, before anything is built; any failure = nothing is written
    pinned, pin_errs = check_pins()
    if pin_errs:
        for e in pin_errs:
            print("PIN FAILED:", e)
        print(f"FAIL: {len(pin_errs)} pin(s) failed; nothing written ({OUT.as_posix()} untouched).")
        return 1

    # ---- phase 2: build the whole set in a temp folder (never in OUT)
    STAGE = Path(tempfile.mkdtemp(prefix="s8crop-stage-"))
    try:
        return build(chosen, srclog, pinned, STAGE)
    finally:
        shutil.rmtree(STAGE, ignore_errors=True)


def build(chosen: dict[str, Path], srclog: list[str], pinned: dict[str, bytes], STAGE: Path) -> int:
    boat_wl, boat_wl_how = measure_boat_waterline(chosen, pinned)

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
    na_files = []

    for name, src in sorted(chosen.items()):
        stem = name[:-4]
        dst = STAGE / name
        if name in PRECROPPED:
            # already cropped to the manifest box (S13 post pipeline): the pin-checked bytes are staged as they are
            pc = PRECROPPED[name]
            box, n, empty = tuple(pc["box"]), pc["frames"], False
            x, y, w, h = box
            data = pinned[name]
            dst.write_bytes(data)
            produced.add(name)
            md5_dst = hashlib.md5(dst.read_bytes()).hexdigest()
            good = md5_dst == pc["md5"]
            ok &= good
            back = load_rgba(dst)
            cropped_frames[stem] = [expand(back[:, i * w:(i + 1) * w], box) for i in range(n)]   # for the cropped-vs-cropped checks
            na_files.append(name)
            verify["files"][name] = {
                "frames": n, "box": list(box), "empty": empty, "precropped": pc["dir"],
                "md5": md5_dst, "md5Pinned": pc["md5"], "sizeIsFramesXBox": True, "pass": good,
                "maxDiffPremultipliedRGBA": "NOT APPLICABLE (no full canvas)",
                "maxDiffStraightRGBA": "NOT APPLICABLE (no full canvas)",
                "alphaPixelsCut": "NOT APPLICABLE (no full canvas)",
                "droppedInvisibleRGB_alpha0": "NOT APPLICABLE (no full canvas)",
            }
            sb = len(data)
        else:
            arr = load_rgba(src)
            frames = frames_of(arr, name)
            n = len(frames)
            box = union_box(frames)
            empty = box is None
            if empty:
                box = (0, 0, 1, 1)
            x, y, w, h = box
            crops = [f[y:y + h, x:x + w].copy() for f in frames]
            strip = np.concatenate(crops, axis=1) if len(crops) > 1 else crops[0]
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
            sb = src.stat().st_size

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
        sa = dst.stat().st_size
        for k in (["all", "runtime"] if stem not in NOT_RUNTIME else ["all"]):
            mem[k][0] += n
            mem[k][1] += before
            mem[k][2] += after
            fbytes[k][0] += sb
            fbytes[k][1] += sa

    # stale files from earlier runs: only REPORTED here, removed in the swap after the full pass
    stale = sorted(p.name for p in OUT.glob("*.png") if p.name not in produced) if OUT.is_dir() else []

    # ---- transitions
    def tr(label, layers_c, layers_o):
        d = int(np.abs(comp(layers_c) - comp(layers_o)).max())
        verify["transitions"][label] = {"maxDiffCroppedVsOriginal": d}
        return d

    for v in "abc":
        k = f"raft_{v}"
        if all(f"{k}_{s}" in cropped_frames for s in ("idle", "break_strip", "return_strip")):
            C = lambda s, i=0: cropped_frames[f"{k}_{s}"][i]
            nr = len(cropped_frames[f"{k}_return_strip"])
            if all(f"{k}_{s}" in orig_frames for s in ("idle", "break_strip", "return_strip")):
                O = lambda s, i=0: orig_frames[f"{k}_{s}"][i]
                foam = f"{k}_foam" in orig_frames
                fc = [C("foam")] if foam else []
                fo = [O("foam")] if foam else []
                nb = len(orig_frames[f"{k}_break_strip"])
                ok &= tr(f"{k}: idle(+foam)", [C("idle")] + fc, [O("idle")] + fo) == 0
                ok &= tr(f"{k}: break f0", [C("break_strip", 0)], [O("break_strip", 0)]) == 0
                ok &= tr(f"{k}: break f{nb - 1}", [C("break_strip", nb - 1)], [O("break_strip", nb - 1)]) == 0
                ok &= tr(f"{k}: return f{nr - 1}", [C("return_strip", nr - 1)], [O("return_strip", nr - 1)]) == 0
            # cropped-vs-cropped content checks (need no original): how big is each seam?
            verify["transitions"][f"{k}: seam idle->break f0 (cropped)"] = {
                "maxDiff": int(np.abs(comp([C("idle")]) - comp([C("break_strip", 0)])).max())}
            seam = {"maxDiff": int(np.abs(comp([C("idle")]) - comp([C("return_strip", nr - 1)])).max())}
            if all(f"{k}_{s}" in orig_frames for s in ("idle", "return_strip")):
                seam["maxDiffOriginal"] = int(np.abs(comp([orig_frames[f"{k}_idle"][0]])
                                                     - comp([orig_frames[f"{k}_return_strip"][nr - 1]])).max())
            verify["transitions"][f"{k}: seam return last vs idle (cropped)"] = seam
    boat = [s for s in ("boat_water_shadow", "boat_ripple", "boat_hull", "boat_rig", "boat_foam") if s in orig_frames]
    if boat:
        ok &= tr("boat: " + "+".join(boat), [cropped_frames[s][0] for s in boat], [orig_frames[s][0] for s in boat]) == 0
    if {"boat_hull", "boat_rig", "boat_idle"} <= set(cropped_frames):
        label = ("boat: hull+rig (cropped) vs boat_idle (original)" if "boat_idle" in orig_frames
                 else "boat: hull+rig (cropped) vs boat_idle (cropped file)")
        ref = orig_frames["boat_idle"][0] if "boat_idle" in orig_frames else cropped_frames["boat_idle"][0]
        verify["transitions"][label] = {
            "maxDiff": int(np.abs(comp([cropped_frames["boat_hull"][0], cropped_frames["boat_rig"][0]])
                                  - comp([ref])).max())}
    if "pick_splash_strip" in orig_frames:
        n = len(orig_frames["pick_splash_strip"])
        ok &= tr("pick_splash all frames", [cropped_frames["pick_splash_strip"][i] for i in range(n)],
                 [orig_frames["pick_splash_strip"][i] for i in range(n)]) == 0
    verify["notApplicable"] = {
        "files": na_files,
        "checks": "lossless re-expansion vs the original, alpha pixels cut, dropped invisible RGB and the "
                  "cropped-vs-original composites need a full 432x488 canvas; the pre-cropped files have none, so these "
                  "are NOT APPLICABLE for them (their integrity is the md5 / size / box pin, checked before the build)",
    }

    # ---- memory
    def memrow(k):
        f, b, a = mem[k]
        return {"frames": f, "decodedBeforeMiB": round(b / MIB, 3), "decodedAfterMiB": round(a / MIB, 3),
                "pngBytesSource": fbytes[k][0], "pngBytesAfter": fbytes[k][1]}
    note = ("decodedBeforeMiB = frames x 432 x 488 x 4 (the canvas the layer would cost uncropped, from the "
            "dimensions, not from a file). pngBytesSource = size of the PNG the tool READ: for the 25 PRECROPPED "
            "files that source is already the cropped file, so pngBytesSource is NOT a pre-crop size (it was named "
            "pngBytesBefore until S14; the pre-crop PNG size of those files is unknown, no canvas exists). It is the "
            "pre-crop size only for raft_shadow.")
    verify["memory"] = {"runtime": memrow("runtime"), "allIncludingReference": memrow("all")}
    verify["memoryNote"] = note
    verify["staleRemoved"] = stale
    verify["pass"] = bool(ok)
    manifest["memory"] = verify["memory"]
    manifest["memoryNote"] = note

    (STAGE / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    (STAGE / "verify.json").write_text(json.dumps(verify, indent=2) + "\n", encoding="utf-8")

    # ---- console report
    print(f"S8 crop: {len(chosen)} layers -> {OUT.as_posix()}")
    for line in srclog:
        print("  src:", line)
    print(f"  boat waterline measured {boat_wl} ({boat_wl_how})")
    print(f"  {'file':34s} fr  box(x,y,w,h)          pmDiff rawDiff cut dropInvisRGB")
    for name, r in verify["files"].items():
        if "precropped" in r:
            print(f"  {name:34s} {r['frames']:2d}  {str(r['box']):22s} precropped {r['precropped']} md5 "
                  f"{r['md5'][:8]} {'ok' if r['pass'] else 'MISMATCH'}  (lossless/cut: NOT APPLICABLE)")
            continue
        print(f"  {name:34s} {r['frames']:2d}  {str(r['box']):22s} {r['maxDiffPremultipliedRGBA']:6d} "
              f"{r['maxDiffStraightRGBA']:7d} {r['alphaPixelsCut']:3d} {r['droppedInvisibleRGB_alpha0']:7d}"
              + ("  EMPTY" if r["empty"] else ""))
    for k, r in verify["transitions"].items():
        print(f"  transition {k}: {r}")
    for k, r in verify["memory"].items():
        print(f"  memory[{k}]: {r}")
    if not ok:
        print("FAIL: a check failed; nothing written.")
        return 1

    # ---- phase 3: swap into OUT, only after the full pass (per file: copy to a temp name, then os.replace)
    OUT.mkdir(parents=True, exist_ok=True)
    for f in sorted(STAGE.iterdir()):
        tmp = OUT / (f.name + ".s8crop-tmp")
        shutil.copyfile(f, tmp)
        os.replace(tmp, OUT / f.name)
    for s in stale:
        (OUT / s).unlink()
    for f in sorted(STAGE.iterdir()):
        if hashlib.md5((OUT / f.name).read_bytes()).hexdigest() != hashlib.md5(f.read_bytes()).hexdigest():
            print(f"FAIL: {f.name} differs after the swap")
            return 1
    if stale:
        print("  stale removed:", stale)
    print("PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())

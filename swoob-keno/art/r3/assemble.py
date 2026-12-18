"""Assemble the full desktop and phone frames the way the engine will, and measure the composite.

Layer order (THEME-AND-GRAMMAR sec.7): backdrop base (cannons cut out and inpainted) -> cut gun
layers at their rest offsets -> raft deck -> DS chassis -> boats in cells -> fx.

Two things this file proves, not asserts:
  reassembly  base + the four cut guns at offset 0 must reproduce the original backdrop. The
              number is the share of the guns' own bbox where the composite differs from the
              original by more than 8 L.
  band        the band gate measured on the PLAYER-VISIBLE composite (chassis on top), split into
              the WATER term (sec.4's playfield-band row) and the DECK term (sec.4's own raft-deck
              row, 60-90 mean / 130 max). Measuring both against the water row is what made the
              first pass read FAIL: the deck has its own row in the ladder.
"""
import sys, os, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
import geom as G
import measure_backdrop as MB
import chassis
import compose

BOATS_DESKTOP = [(5, "t1_dinghy", "idle"), (9, "t2_sloop", "lit"), (18, "t3_galleon", "idle"),
                 (22, "t1_dinghy", "lit"), (30, "t2_sloop", "idle"), (36, "t3_galleon", "lit")]
BOATS_PHONE = [(6, "t1_dinghy", "idle"), (11, "t2_sloop", "lit"), (17, "t3_galleon", "idle"),
               (23, "t1_dinghy", "lit"), (28, "t2_sloop", "idle"), (34, "t3_galleon", "lit")]
GUN_REST = {}   # every cut sits back exactly where it came from; offsets are the ROI origins


def guns_back(base_path, corners, scale, view):
    im = Image.open(base_path).convert("RGBA")
    rows = json.load(open("gun/measure.json"))
    by = {r["corner"]: r for r in rows}
    for name in corners:
        r = by[name]
        g = Image.open(f"gun/gun_{name}.png").convert("RGBA")
        x0 = int(round(r["cut_bbox_in_view"][0] * scale))
        y0 = int(round(r["cut_bbox_in_view"][1] * scale))
        im.alpha_composite(g, (x0, y0))
    return im


def reassembly_error(orig_path, rebuilt, corners, scale):
    """Measured ON THE GUN'S OWN MASK, not on its bbox.

    The first version used the bbox and read 29.4 %. That number was not about registration at
    all: the inpaint dilates the hole by 12 px so the recoil has somewhere to land, so every
    non-gun pixel of the bbox within 12 px of the barrel is legitimately a repaired smear that the
    piece does not cover. The question "does the cut land back where it came from" is only
    answerable where the piece HAS pixels.
    """
    a = np.asarray(Image.open(orig_path).convert("RGB")).astype(np.float32)
    b = np.asarray(rebuilt.convert("RGB")).astype(np.float32)
    La, Lb = MB.luma(a), MB.luma(b)
    rows = {r["corner"]: r for r in json.load(open("gun/measure.json"))}
    tot, bad = 0, 0
    for n in corners:
        x0, y0, x1, y1 = [int(round(v * scale)) for v in rows[n]["cut_bbox_in_view"]]
        g = np.asarray(Image.open(f"gun/gun_{n}.png").convert("RGBA"))[..., 3] > 200
        h, w = g.shape
        d = np.abs(La[y0:y0 + h, x0:x0 + w] - Lb[y0:y0 + h, x0:x0 + w])
        tot += int(g.sum())
        bad += int(((d > 8) & g).sum())
    return round(100.0 * bad / max(1, tot), 3), tot


def build(key):
    view = G.DESKTOP_VIEW if key == "desktop" else G.PHONE_VIEW
    scale = (2304 / 1440) if key == "desktop" else 1.0
    corners = ["tl", "tr", "bl", "br"] if key == "desktop" else ["left", "right"]
    orig = f"backdrop/{key}.png"
    rebuilt = guns_back(f"gun/base_{key}.png", corners, scale, view)
    err, n = reassembly_error(orig, rebuilt, corners, scale)
    rebuilt.convert("RGB").save(f"_qa/rebuilt_{key}.png")

    deck = f"deck/raft_deck.png" if key == "desktop" else "deck/raft_deck_phone.png"
    boats = BOATS_DESKTOP if key == "desktop" else BOATS_PHONE
    blist = [(i, f"boats/{t}_{s}.png", 0.80) for i, t, s in boats]
    fxlist = [("fx/muzzle_1.png", *( (120, 690, 0.55) if key == "desktop" else (300, 1980, 0.9) ))]
    # The deck goes ABOVE the chassis in this mock, not below it. In the shipped screenshot the
    # board panel is opaque at L 20-27, so a deck drawn under the grid is invisible: the mock
    # would show a layer the player cannot see. Drawing the punched deck over the chassis is what
    # the DS looks like AFTER the sec.5 change (board panel transparent, cell faces still opaque),
    # and the cell holes in the deck let the real DS cells through unchanged.
    im = compose.with_chassis(key, f"_qa/rebuilt_{key}.png", None, blist, fxlist,
                              deck_over=deck)
    im.convert("RGB").save(f"_qa/full_{key}.png")

    # band on the PLAYER-VISIBLE composite, split water vs deck
    vis = np.asarray(im.convert("RGB")).astype(np.float32)
    L = MB.luma(vis)
    d = np.asarray(Image.open(deck).convert("RGBA"))[..., 3] > 127
    ch = (np.asarray(chassis.overlay(compose.SHOT[key]))[..., 3] > 200) & ~d
    band = G.DESKTOP_BAND if key == "desktop" else G.PHONE_BAND
    x0, y0, x1, y1 = band
    inb = np.zeros(L.shape, bool)
    inb[y0:y1, x0:x1] = True
    water = inb & ~d & ~ch
    deckvis = inb & d & ~ch
    rep = dict(key=key, reassembly_error_pct=err, reassembly_window_px=n,
               band_water_px=int(water.sum()),
               band_water_mean_L=round(float(L[water].mean()), 1),
               band_water_max_L=round(float(L[water].max()), 1),
               band_water_std_L=round(float(L[water].std()), 1),
               band_water_PASS=bool(L[water].mean() <= 58 and L[water].max() <= 120
                                    and L[water].std() <= 22),
               band_deck_px=int(deckvis.sum()),
               band_deck_mean_L=round(float(L[deckvis].mean()), 1) if deckvis.any() else None,
               band_deck_max_L=round(float(L[deckvis].max()), 1) if deckvis.any() else None,
               band_deck_PASS=bool(deckvis.any() and 60 <= L[deckvis].mean() <= 90
                                   and L[deckvis].max() <= 130),
               art_visible_share_of_screen=round(float((~ch).mean()), 4))
    return rep


if __name__ == "__main__":
    reps = [build("desktop"), build("phone")]
    print(json.dumps(reps, indent=1))
    json.dump(reps, open("_qa/assemble.json", "w"), indent=1)

# cohesion-qc.py — before state (SESSION 38 audit)

## Rope rows — BLIND, plate-colour-cut

`tools/cohesion-qc.py` lines 432-434:

    # the rope and its plaque have no character sheet in this shape; they keep the colour cut,
    # which their masks show is clean (they are the only steel / gold on a basalt plate).
    COLOUR_SUBJECTS = [('rope-dead', 'rope-dead-2x', [365, 195]), ('rope-live', 'rope-live-2x', [365, 195])]

`run_subject()` (line ~437-459) routes anything with `sheets=None` through `silhouette()`
(line 156, the PLATE_DE Lab point-cloud cut), not `fit_silhouette()` (the alpha-template
route already used for every other cast member). `silhouette()`'s doc string (line 155-157)
says the mask is "off-plate colour, in the component holding the subject position" — i.e. it
still assumes the rope reads as a colour the basalt/lava plate cloud does not contain. The
comment above is now WRONG: since S37 the rope was rebuilt as a warm ember copy that is
"already 84% of the way to the ember" (line 1139-1141, `ROPE_LAVA_BOUNCE_MUL` note) and its
dead-state ink sits inside the same Lab family as the lava plate, so the colour cut has
nothing off-plate to separate on, or grabs a stray high-dE freckle instead of the rope body.
That is the reported symptom: `seedHit:false` and 20x13 / 29x5-px slivers instead of a rope
silhouette — `silhouette()`'s fallback path (line 167-175, "seed landed on a hole: take the
biggest blob near it") is exactly what fires when the seed pixel is not off-plate at all, and
it then grabs whatever nearby off-plate freckle is nearest, which is not the rope.

The rope is also concurrently being REBUILT by another agent as a hanging ARC (was a coil),
so a fix that depends on the OLD shape or the OLD colour is dead on arrival for the next
capture. The mask must be defined by the sprite's own alpha (what `fit_silhouette` already
does for the thief/warden/ghosts, lines 189-262) so it survives the shape change for free.

## §1c cast rows — ~0 by construction, `report_bounce()` (lines 554-603)

`bounce_law()` (lines 554-571):

    def bounce_law(rgb, domain=None, near=5, far=14):
        ...
        lv = lava_mask(rgb)
        ...
        d = ndimage.distance_transform_edt(~lv)
        dom = domain if domain is not None else (~lv & (d > 0))
        n, f = dom & (d > 0) & (d <= near), dom & (d >= far)
        if n.sum() < 30 or f.sum() < 30:
            return None

For the PLATE rows `domain` is the whole crop (hundreds of px on both sides of `near`/`far`
radii, so the split is real). For the CAST rows (`report_bounce`, line 585-597) `domain` is
the sprite's OWN mask (60-1200 px, `near=8, far=16`) — a single character is typically only
a few px across, so its entire silhouette usually falls on ONE side of an 8-16px radial
threshold from the lava edge: either all of it reads `near` (d<=8) or all of it reads `far`
(d>=16), leaving the *other* bin under the `n.sum()<30`/`f.sum()<30` floor. `bounce_law()`
then returns `None` and the row is silently dropped from `ca` (line 596-597: `if r: ca.append(r)`
— no `else` branch, no "no local lava" print). Rows that DO return a value are the few whose
silhouette happens to straddle the 8px/16px radial band by chance, which is not "near half
vs far half of the body" — it is "whichever few dozen px are the right radial distance",
diluted further by "the cast's dL is inflated by alpha-edge pixels compositing over the lava
behind them" (line 601-602, the file's own caveat). The result is a table that reads near-zero
or sparse not because the bounce isn't there, but because the radial near/far test has no
purchase on an object the size of a sprite — it is measuring the wrong thing, at the wrong
scale, and hiding its own dropouts.

## The fix (this session)

1. Rope: alpha-template fit reusing `fit_silhouette()` against `assets/rope/hang.png` /
   `drop.png` (dead) and `assets/rope/hang-live.png` / `drop-live.png` (live), `box=256,
   cols=6` per `assets/rope/manifest.json`, instead of the Lab colour cut. Prints mask
   pixel count + bbox so a sliver is visible at a glance, plus `--control` (an 8px search-
   window shift) that must read a materially worse fit than the real one.
2. §1c: replaced the radial near/far split with a NEAR-half vs FAR-half split of each
   sprite's own mask, the half boundary chosen per-subject from the direction to the
   nearest local lava pixel in the SAME crop (dominant axis, mirroring the engine's own
   `drawLavaBounce` convention at js/xlplay.js:2882-2899 — "collapsed to the dominant axis
   so the bands are plain rectangles"). Sign convention published in the code header:
   **warm = positive** (near-lava half's a*/b* minus far-lava half's a*/b*; a positive
   value means the lava-facing half is warmer, matching `LAVA_BOUNCE_RGB`/`ROPE_LAVA_BOUNCE_MUL`
   direction). `--control` swaps to the PERPENDICULAR axis, which should read a materially
   weaker (closer to zero) delta if the real axis is load-bearing.

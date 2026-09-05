import subprocess
b = open('HANDOFF.md', 'rb').read().decode('utf-8')
head = subprocess.run(['git', 'log', '--oneline', '-1'], capture_output=True, text=True).stdout.strip().split()[0]
block = f"""# 🟦 SESSION 32 CLOSE (2026-09-05, 21:30) — THE WHOLE CAST IS IN THE GAME, ALIVE. Read this first; it is the zero-context brief.

*Written by the orchestrator (Fable 5.1) at the close of a 14-hour session. HEAD = `{head}`. Tim writes Dutch and
English — reply in whichever he used. Check `git status` first, always: an agent that dies mid-round leaves edits behind.*

## 0 · What Tim asked, in order, and what happened (all shipped, all gated)
1. **"Can Blender MCP rig this?"** → yes: `tools/blender-mcp.py` talks to the Blender-MCP addon socket (127.0.0.1:9876) in
   Tim's OPEN Blender 5.2; builds appear live in his viewport; long renders go headless from `output/blender/cast.blend`.
2. **"Make it yourself, exactly like the skins, compare bodies first."** → the approved sprites went through fal trellis-2
   (`output/skins-3d/*.glb`), silhouettes overlaid the skins; `tools/blender-glb-cast.py` cut the plinth, made them matte,
   located the visors through the texture UVs and rebuilt them as emissive geometry. The GHOST came back caved at the
   front (Tim's `bluemonsterwrong.png`) → rebuilt procedurally (`build_ghost` in `tools/blender-cast.py`), skin-tuned.
3. **Skins folder** `assets/skins/` + `README-SKINS.md` (canon front, fal turnaround views, material cards, the three
   delivery formats if a skin does not fit).
4. **Everything wired**: thief (`assets/player`), warden (`assets/hunter`, `drawHunter` on the Buster's OWN clock `h.t`),
   the rope as drop-once + hang-loop sheets (`assets/rope`; rope PHYSICS: falls straight, crumples into a RING coil while the
   shaft walks outward), pellets as sprites (`assets/pellets`), four ghosts (`assets/ghost-*`, `assets/ghosts-small` 128-box
   for the engine) as LANE WALKERS (Pac-Man style, deterministic hash-picked turns, no collision, no money).
5. **Scale**: three notches from Tim's 0.91 → player drawn at 1.25 cells, warden 1.38 (manifests carry `art_radius_cells`).
   NB the player box constant is `PLAYER_ART_RADIUS_CELLS 1.64` because walk + clips share one bbox (0.76 fill) — the
   VISIBLE size is still 1.25 (`assets/player-clips/SHARED-BBOX.json`).
6. **Walking during a Buster** (Tim: "fix dat ik gewoon kan lopen"): the walker moves, the ROUND holds (no eat, no grab), the
   lunge aims at the player's current square. Reverses the S28 feel on his explicit ask; money model untouched.
7. **The tik = the monsters** (S26 §5b, which I had missed at first): a tik makes the ghost nearest by LANE distance sprint
   along the lanes at 4x player speed, strike on contact (squash + ring + the thief's `hit` clip), then walk on.
8. **Mario Party aliveness** (`docs/ALIVENESS-MARIO-PARTY.md`, eight measured principles): engine E1–E6 (start squash,
   stop overshoot, lean, breath, hit recoil, four-phase ghost breath, LAVA BREATH one warm light, SPOTLIGHT ring under the
   player) and rig R1 `idle_break` + R2 `hit` clips (`tools/blender-clips.py`, `assets/player-clips/`).
9. **fps**: measured 14.6 ms avg headed with p95 29 ms (the pellets+lights layer = 10 ms); caches got it to 6.5 ms but the
   play gate went red with them twice → REVERTED, parked at `output/_boardxl-perf-caches.js` (§4l).

## 1 · Run-book (in this order)
```
cd swoobz-games-export/swoobz-games-export/swoobah-man
git status                                  # clean? (money files js/xlround.js, js/xlmath.js must be untouched)
netstat -ano | findstr :5188                # the preview server; if absent: node serve.mjs 5188   (one server per game)
node _qa-player-art.mjs                     # camera gate, 13/13, ~2 min  (2b allows the BREATH; walk cycle must not run)
node _qa-xl-play.mjs                        # play gate, 68/68, 9-11 min ALONE - never alongside another Chrome/gate
node _preview-tik.mjs / _preview-idle.mjs / _preview-alive.mjs   # real-render pictures of the chase / idle break / aliveness
```
Blender: `python tools/blender-mcp.py info` proves the socket (Tim's Blender must be open with the addon);
`python tools/blender-mcp.py run tools/<script>.py` builds live; render headless with
`blender -b output/blender/cast.blend --python tools/blender-cast.py -- render <root> D,U,L 30`
(roots: thiefglb, wardenglb, ghost_cyan/violet/pink/white, thief; props via blender-props.py, clips via blender-clips.py).
Post: `tools/blender-post.py <who> D,U,L --lift .. --gamma .. --bloom ..` then `tools/build-sheets.py --out assets/<x> --L .. --U .. --D .. --every 1 --frames 30 [--bbox]`.
Rope/pellets: `tools/build-props.py` (it SYNCS the rope anchor constants into xlplay.js — never hand-copy them).

## 2 · Gate numbers at close (`output/player-art/_playgate-revert.txt`, `_camgate.txt`)
play **68/68 · 611 s** (15/15 controls RED where aimed) · camera **13/13** · 1a thief 3.0:1 · 1b rope 5.4:1 · 1c warden 3.2:1
· 7a dead→live 103 apart · 13k 64/64 byte-identical. Two known flakes, neither money: a dark 100 %-covered dead-rope sample
(instrumented: the gate logs the scene + crops `output/xlplay/rope-dead-sample*.png`; never reproduced standalone) and 3b
counting 15 vanished dots for 14 eaten (one dot under a sprite edge, GPU AA). Read the scene log first if either returns.

## 3 · Learnings (banked globally in ~/.claude/memory unless noted)
- `blender-mcp-socket-from-claude-code` · `image-to-3d-from-approved-sprite` · `manifest-derived-constants-must-be-synced-by-the-build`
  · `python-text-write-crlf-breaks-anchors` · `mario-party-aliveness-principles`.
- Compare BODIES (w/h, widest row) before modelling; overlay the gate's sample rings on the tile before tuning art.
- Image-to-3D loses small emissive details and adds a plinth; a near-symmetric character can come back caved — measure
  radius-by-angle before placing anything on it.
- The sprites read at ~35° camera elevation, not the plate's 60°.
- Bloom + lift bleach cyan at 20 px: saturated emissive at LOW strength.
- Anything on the hunter must be a function of `h.t`, never `play.clockMs` (13k).
- A gate's "parked = identical frames" assertion encodes the static behaviour you are removing; pin the walk cycle, allow the breath.
- Never run two gates/Chromes at once on this machine; OneDrive syncing `output/` slows everything.
- Big keyframes or nothing: a 22° hood turn and a 0.22 hop read as nothing at 40 px; 48° and 0.55 read.
- Ghosts over lanes hide dots the gate counts as ink → `__ghostsVisible(false)` in the gate's `fresh()`; wait for
  `__artReady().all` before sampling (16 extra sheets in the load queue made the first sample hit a placeholder).

## 4 · Next (ordered)
1. **Tim's verdicts**: the chase tempo (28 cells/s), the idle-break cadence (2.6 s first, 4.8 s after), the size (1.25/1.38),
   the lilac dead rope under 0.40 moonlight, the pale warden under 0.55.
2. **Rig R3–R5** (`docs/ALIVENESS-MARIO-PARTY.md` §2): `celebrate` at cashout (needs a cashout hook in drawPlayer: play once from
   the settle event), ghost turn-lean with eyes leading 2 frames (key on the ghost roots, a 6-frame blend), warden loom
   (visor emissive driven by distance to the player in the engine; a forward tilt in the sheet).
3. **The fps bisect**: take `output/_boardxl-perf-caches.js`, apply ONE cache at a time (pellet sprite / light sprite / shadow
   sprite), run the play gate ALONE after each; `output/_fps2.mjs` shows the win, the gate shows the break.
4. **The rope is small** (Tim): only the plate can fix it — appendix squares one square further from the lane (S28 0.778 law).
5. Open since S31: server-seed hash chain (Finding 2), 11e pre-existing red in `_qa-rgc5.mjs`, the mobile UI (`mobile-portrait-ui`).

"""
marker = "# 📘 2026-09-05 — BLENDER 3D BRIEF written"
assert b.count(marker) == 1
b = b.replace(marker, block + marker, 1)
old_pre = "For the next Fable 5.1 session. **Read 🟥 SESSION 31 CLOSE first"
assert b.count(old_pre) == 1
b = b.replace(old_pre, "For the next Fable 5.1 session. **Read 🟦 SESSION 32 CLOSE first (the zero-context brief: the whole cast is in the game and alive; run-book, gates, learnings, next), then 🟩 SESSION 32 §4a–§4l for the per-step record; then 🟥 SESSION 31 CLOSE", 1)
open('HANDOFF.md', 'wb').write(b.encode('utf-8'))
print('close block in, HEAD', head)

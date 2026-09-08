# output/cast-s38 — the S38 cast pass (2026-09-08)

**What shipped:** the WHITE ghost's albedo, `#c4a14a/#4d5f96/#ffb44e` -> **`#a68c28/#6076ae/#ffb44e`**
(`S37_GHOST['white']` in `tools/blender-cast.py`), plus its 20 re-cut sheets
(`assets/ghost-white`, `assets/ghost-clips/white/*`, `assets/ghosts-small/white_*`). Nothing else in
the cast moved; no file under `js/` was touched.

| file | what it is |
|---|---|
| `PROBES.md` | the 19-probe matrix and the proof of which doors are closed — read this first |
| `measure.py` | the acceptance instrument: drawn-sprite dE00 / hierarchy / sclera, white from a probe tag or from the shipped sheets |
| `probe.sh` | one probe: `bash output/cast-s38/probe.sh <tag> "<mid>/<dark>/<hem>"` |
| `render-white.sh` | the 504-frame white re-render (walk + 4 clips x 4 facings) |
| `anchor-white.py` | closes the white one-shot tails; S37's ghost-tail ceiling is 1/255 too tight for the new albedo (ONE fringe pixel — the evidence is in the file's docstring and it prints the count every run) |
| `finish-white.sh` | post -> unions -> anchor -> sheets -> small, in the order the numbers depend on each other |
| `whitecheck.py` | the two pass-specific acceptance checks: the family bbox, and walk f0's alpha vs the sheet that shipped before |
| `warden-picture.py` / `warden-obsidian-vs-bronze.png` | Tim's decision picture for HANDOFF S37 CLOSE section 4.1 (nothing shipped changed) |
| `before/` | the S37 white walk + small sheets, kept as the control `whitecheck.py` measures against |
| `measure-AFTER.txt`, `artqc-AFTER-s38.txt`, `unions.txt` | the after numbers |

**Rebuild:** `bash output/cast-s38/render-white.sh && bash output/cast-s38/finish-white.sh`

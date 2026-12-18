# DEFAULT-URL PROOF — `boardxl.html` with no params is unchanged

Model claude-sonnet-5-5, 2026-10-02. Worktree `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man` (branch env-world-20261001, nothing committed).

## 1. The claim and the verdict

With no `?env=new` the page executes the same single `B.draw` call and loads the same resources. Desktop pinned-clock canvas hash BEFORE my edits == AFTER:

| | before (untouched copy, boardxl.html md5 664c71f7) | after (v4: boardxl.html md5 d561bc29 + js/envworld.js 9309b9df present on disk, not loaded; v3 0a79e94a measured the same hash) |
|---|---|---|
| desktop 1600x900 canvas 1568x746, PNG sha256 | `79d894102ebdcd5baa8c3198858ad59b0c7e41d3bc7088d06b8547d3d24c9ac7` | `79d894102ebdcd5baa8c3198858ad59b0c7e41d3bc7088d06b8547d3d24c9ac7` |
| desktop raw RGBA FNV-1a | 768761312 | 768761312 |
| repeatable (two fresh page loads, same run) | yes (run1 == run2) | yes |
| network requests in the load (incl. data: URLs by hash) | 305 | 305, identical sorted list (`resources equal: True`) |
| any request for `js/envworld.js` or `assets/env-world/*` | none | none |

**IDENTICAL.** Evidence files: `hash-before-desktop.json`, `hash-after-desktop.json` (recorded 2026-10-01 21:18Z before the first edit, and re-run 2026-10-02 03:43Z on the v4 files: same sha256, same 305 resources, repeatable). verotty (round 1) reproduced it independently, including a second baseline it built itself by serving git HEAD's `boardxl.html` through request interception: the same `79d89410...`.

## 2. Method (tools/hashproof.cjs)

Headless Chrome 1600x900 dpr1; `NODE_PATH=<repo>/node_modules node tools/hashproof.cjs --label before|after`. Load `boardxl.html` (no query), wait `BOARD_XL_READY`,
`pelletsReady()`, `__artReady().all`, `__warmReady().ghosts > 0`, settle the layout (fonts, one resize), then `__setManual(true)`, `__ghostsVisible(false)`,
`pinDrift(1234)`, `__pinClock(7000)`, wait for the one still paint, hash `canvas.toDataURL()` (PNG bytes) and an FNV-1a over `getImageData`. Two fresh pages per label.

Two harness facts I had to find, both independent of my edit (they showed up on the UNTOUCHED copy first):
1. the ambient ghosts in the ghost house run idle clips from a non-pinned random pick, so two loads differ in four sprites unless the ambient layer is hidden (`__ghostsVisible(false)`, the play gate's own seam);
2. reading the canvas back repeatedly makes Chrome switch it to CPU raster, so a hash taken after earlier `getImageData` reads can differ by rounding: the checks use `toDataURL` for that reason.

## 3. The protected files and what changed

| file | md5 | status |
|---|---|---|
| js/xlplay.js | 546b89d6c02bd12c95f62058bf3257a5 | untouched (== S45 build) |
| js/boardxl.js | a22e946b82a50fdab16510217fd0b4f9 | untouched |
| js/boardxl-map.js | b1d51d8b7d3be695056cda058806c7c5 | untouched |
| boardxl.html | 664c71f7... -> d561bc294479eb68cc714790db2190c7 (v3 0a79e94a) | +60 lines, 0 deleted (`source-snapshot/boardxl.html.patch`); v4 changes one condition: `E.update(dt)` runs when `E && E.ready()` instead of `envNew`, and `E` is null on the default URL |
| js/envworld.js | new, md5 9309b9df... (v3 cd7d62d2) | injected only under `?env=new` |

The boardxl.html patch is additions only. What runs on the default URL: `ENV_ON = /[?&]env=new(?![A-Za-z0-9_])/.test(location.search)` (false), `var E = null, envNew = false`; in `paint()` one extra
`if (envNew) { paintEnv(); return; }` that is false; in `tick()` one `if (envNew && ...)` that is false; in `live()` one `if (envNew && ...)` that is false; four inert window functions
(`__envPin/__envSet/__envReady/__envMode`); the script injection block is inside `if (ENV_ON)`. Nothing else: no new `<script>` tag, no new image, no extra `drawImage`, no new rAF.
(Why injected and not tagged: js/xlplay.js:1808 records that a static extra script once moved 694 rope-coil pixels.)

## 4. What this does NOT prove (stated, not hidden)

- **The OLD draw path inside an `?env=new` page is not pixel-identical to the default URL** (verotty round 1: `__envSet('old')` gives a different hash, 793,574 px differ, max 29 levels, an edge pattern over the whole plate, even when 'old' is chosen before the env ever paints;
  blocking `js/envworld.js` gives `79d89410...` again). So merely LOADING the module (its decodes, canvases and bitmaps) shifts the plate's resampling. This is the rasterisation shift js/xlplay.js:1808 and boardxl.js:359-377 warn about, and it is exactly why the module is injected only under `?env=new`.
  Consequence: the E-key old/new comparison is a visual A/B, not a byte comparison, and the default-URL guarantee rests on the module never being loaded there (proved above), not on the old path being re-creatable inside the env page.

- **Phone (390x844 dpr3) pixel hash is NOT reproducible even on the untouched copy**: two loads of the unmodified page differ in the whole canvas because the portrait follow-cam zoom differs by about 0.005 % between
  loads (4.1549 vs 4.1552, measured with `--cam`), a phone-layout race that exists without my edit. So no phone hash claim. What I can say for the phone: the request list is identical (369 == 369)
  and the code that paints is the same code (the patch above).
- The hash covers the pinned still. The play gate (`_qa-xl-play.mjs`, 13k byte compare) was NOT run: it needs the S45 tree's modified gate files and its own ports, and the brief did not ask for it.
- Hash with the ambient ghosts hidden. With them visible the same page is not repeatable even before my edit (finding 1 above).

## 5. Reproduce

```
cd <worktree> && node serve.mjs 5450
NODE_PATH=<repo>/node_modules node engine/tools/hashproof.cjs --label after      # compare pngSha256 with hash-before-desktop.json
```


## 5. Version 4 re-proof (fix round, 2026-10-02)

Desktop hash re-run on the final tree (`hash-after-desktop.json`, `tools/hashproof.cjs --label after`): PNG sha256 `79d89410...c9ac7` == before, raw FNV-1a 768761312, repeatable, 305 resources identical to the before list. Gameplay: `tools/playtrace.cjs` (verotty's deterministic trace, seeded RNG, fixed dt, real key events) on the final tree: env off == env on == off again over 1,500 steps, 0 differing steps, 46 cells visited, hunter seen, 35 dots eaten in each run, 0 errors (`gameplay-trace.json`). `CHECKS.json` `defaultUrl`: no env globals, E key inert. The phone hash is still not provable (layout race, also on the untouched page).

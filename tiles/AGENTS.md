# AGENTS.md — lobby tiles (tools/lobby-tiles)

How the casino-lobby cover tiles for the Swoobz Originals are made, where the
shipped ones came from, and how to make or change one. Read this before you
touch a tile or regenerate one.

## What ships where

| File | Used by |
|---|---|
| `app/platform/public/originals/<dir>/tile.webp` | The lobby card, quick-play card, featured panel and LCP cover (`components/casino/original-card-art.ts`). 1280x720 WebP q80, **no title**, at most 200 KB (`original-card-art.test.ts` enforces this). |
| `tools/lobby-tiles/final/<id>-no-name.webp` / `-with-name.webp` | Review copies of the selected tile, 1280x720, with and without the game title. The titled version is for marketing or other surfaces; the app does not load it. |

The app tile has no title on purpose. The card prints the game name as HTML
text over the art, and its near-square `object-cover` crop (about 760x720 from
the centre) cuts or duplicates a baked-in title. That is recorded in
`app/platform/public/originals/PROVENANCE.md`.

Current selection (`selection.json`, owner-picked 2026-10-12):

| Game id | Source run | App tile |
|---|---|---|
| bonanza | `platform/bonanza` | `originals/bonanza/tile.webp` |
| pulse-crash | `platform/pulse-crash` | `originals/pulse/tile.webp` |
| vault | `picks/vault-c2r` | `originals/vault/tile.webp` |
| strikeline | `concepts/strikeline-c2` | `originals/strikeline/tile.webp` |
| assay (ABYSS LINE) | `picks/assay-c1r` | `originals/assay/tile.webp` |
| standoff | `picks/standoff-c2r` | none yet (not a platform game) |
| automat | `concepts/automat-c2` | none yet (not a platform game) |

## The pipeline

1. **A config** (`prompts-*.json`) holds the shared format, style block,
   negative block and title-edit template, plus one entry per tile: `slug`,
   `name` (the title text), `prompt`, optional `refs` (images the scene is
   edited from), `title_style`, optional `title_refs` (a logo to copy in the
   title step), and optional overrides `seed`, `title_seed`, `title_placement`.
   It also sets `out_dir` and `manifest`.
2. **`generate-tiles.mjs`** (Node 18+, no dependencies) runs two fal.ai calls
   per tile:
   - The scene without a title. If the entry has no `refs`, it uses
     `fal-ai/nano-banana-pro` (text-to-image). With `refs`, it uses
     `fal-ai/nano-banana-pro/edit`, and the refs are sent as data URIs.
   - The SAME image, edited by `fal-ai/nano-banana-pro/edit` to add the title.
     Running the title as an edit keeps both versions on the same scene.

   It writes `<out_dir>/<slug>/<slug>-no-name.png` and `-with-name.png`
   (2752x1536, 16:9), plus a manifest entry with the model, prompt, seed,
   refs, fal request id and source URL. It skips tiles that already exist
   (`--force` regenerates them). Retries are 3 per call, and concurrency is 3
   by default.
3. **`export-final.py`** (Python 3 + Pillow) reads `selection.json`, writes
   `final/` and the app tiles. If a tile is over 200 KB it lowers the WebP
   quality step by step until it fits.

```bash
# FAL_KEY in the environment, or in tools/lobby-tiles/.env (gitignored). Never commit it.
node tools/lobby-tiles/generate-tiles.mjs --config prompts-platform.json --only vault --dry-run
node tools/lobby-tiles/generate-tiles.mjs --config prompts-platform.json --only vault
python tools/lobby-tiles/export-final.py --src tools/lobby-tiles
```

Cost: about $0.15 per image at 1K/2K, so $0.30 per tile (scene plus title).
Failed attempts can also be billed.

### The three configs

| Config | What it is | Built by |
|---|---|---|
| `prompts-platform.json` | First set in Tim's direction: the 5 platform Originals, plus Standoff, Automat and take-B variants (`variant_of`). | hand-written |
| `prompts-concepts.json` | Three alternative concepts per game (`<game>-c1..c3`). | `make-concepts-config.py` (reuses the platform style, title template and refs) |
| `prompts-picks.json` | Revisions of the concepts the owner picked (`<slug>r`, `revision_of`), driven by feedback. | `make-picks-config.py` |

Edit the `make-*.py` script, not the JSON it writes. Then run the script, then
the generator.

### References (`_refs/`)

- `tim/` — crops of Tim's reference tile sheet (`refreftiles.jpg`). These set
  the art direction: density, gloss, and a big centred hero.
- `platform/` — the game's own art from this repo (the bonanza koi, background
  and logo, the vault safe and backdrop, the Pulse owl chairman). These keep
  the characters on-model.
- `legacy/` — the earlier square Standoff and Automat tiles, used to keep the
  fighters and the machine on-model.
- `picks-base/` — the concept images that the revisions were edited from.

## Making a tile: the rules that cost us retries

- **Look at every output, both versions, at full size AND in the ~760x720
  centre crop.** The script reports success when fal returns an image, but it
  does not check the title text, the hands, or the composition.
- **A ref with big lettering leaks into the scene.** This happened with Tim's
  gold "VAULT", even when the prompt said to ignore lettering. Leave such a ref
  out of the scene step, describe the composition in words, and pass it only as
  a `title_refs` logo-style ref with "take only the logo style".
- **A whole-scene ref as `title_refs` can replace the scene.** The edit then
  returns that ref's composition. Use title refs only for a logo or a style.
- **Title failures are tied to the seed.** If you get HTTP 422 three times, or
  an image without the title, set `title_seed` (77 fixed every case so far).
  For a scene that copied text, set `seed`.
- **Title edits can invent things:** an extra person, or googly eyes on an
  object. The template forbids new people and objects. Add "do not add faces or
  eyes" when there is a product object.
- **Edit to fix one flaw, generate from scratch to change a concept.** "Make
  the lid the same size as the hole" works as an edit. "Turn pouches into
  booster packs" did not: the edit kept the pouches.
- **Wide cross-sections come back as triptychs.** Ask for "ONE single
  continuous wide image, not a triptych, no panels".
- **"AI-sloppy" feedback** means smeared detail, vague crowds, melted
  architecture and gritty pseudo-realism. Ask for "clean polished stylised 3D
  slot key art", name each character, and ban "random extra figures".
- **A soft gold foil pouch reads as a condom.** Say "trading-card booster pack:
  portrait, about 1.8:1, crimped seal strips".
- **Never run two generator processes on the same manifest.** The last write
  wins.

## Changing the tile of a game

1. Add or edit the entry in the right config (via its `make-*.py` if it has
   one). Do a `--dry-run`, then generate.
2. Review both versions full size and in the centre crop.
3. Point `selection.json` at the new `source`, then run `export-final.py`.
4. Run `original-card-art.test.ts` (the WebP magic bytes and the 200 KB limit).
5. Add a row to the 2026-10-12 table in
   `app/platform/public/originals/PROVENANCE.md`, or start a new dated section.
6. A new game also needs an id in `TILE_BY_ID` (`original-card-art.ts`) and a
   test case.

## Not committed

- The 2K PNG masters (`platform/`, `concepts/`, `picks/`). They are large, and
  the repo's rule is that raw masters stay out (see PROVENANCE.md).
- `.env` with FAL_KEY.

The manifests keep the fal source URL of every master, so a master can be
downloaded again as long as fal keeps serving it. The masters are also kept in
the export folder they were made in.

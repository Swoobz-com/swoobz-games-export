# Exports the selected tiles (selection.json) from the generated 2K PNG masters:
#   final/<id>-no-name.webp, final/<id>-with-name.webp   1280x720, q86 (review copies, both versions)
#   app/platform/public/originals/<public_dir>/tile.webp 1280x720, q80, NO name (the lobby card prints the title itself)
#
#   python tools/lobby-tiles/export-final.py [--src <folder with platform/ concepts/ picks/>] [--repo <repo root>]
#
# The PNG masters are not committed (see .gitignore); --src points at wherever the generator wrote them.
import argparse
import json
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
MAX_TILE_BYTES = 200 * 1024  # enforced by components/casino/original-card-art.test.ts

ap = argparse.ArgumentParser()
ap.add_argument('--src', default=str(HERE))
ap.add_argument('--repo', default=str(HERE.parent.parent))
args = ap.parse_args()
src, repo = Path(args.src), Path(args.repo)
(HERE / 'final').mkdir(exist_ok=True)

for g in json.loads((HERE / 'selection.json').read_text(encoding='utf8'))['games']:
    slug = Path(g['source']).name
    for variant in ('no-name', 'with-name'):
        master = Image.open(src / g['source'] / f'{slug}-{variant}.png').convert('RGB').resize((1280, 720), Image.LANCZOS)
        master.save(HERE / 'final' / f"{g['id']}-{variant}.webp", quality=86, method=6)
        if variant == 'no-name' and g['public_dir']:
            out = repo / 'app/platform/public/originals' / g['public_dir'] / 'tile.webp'
            out.parent.mkdir(parents=True, exist_ok=True)
            for q in (80, 76, 72, 68):  # step quality down only if the 200 KB budget needs it
                master.save(out, quality=q, method=6)
                if out.stat().st_size <= MAX_TILE_BYTES:
                    break
            print(f"{g['id']:12} -> {out.relative_to(repo)}  q{q}  {out.stat().st_size:,} B")
print('final/ written for', len(json.loads((HERE / 'selection.json').read_text(encoding='utf8'))['games']), 'games')

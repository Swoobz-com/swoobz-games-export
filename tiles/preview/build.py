# Builds tiles/preview/index.html from the prompt configs + manifests.
#   python tiles/preview/build.py
# Platform set (16:9, Tim's direction) first, then the other games (1:1).
# Also writes 1280x720 webp drop-ins next to each platform tile (the GameCard cover size).
import json
from pathlib import Path
from PIL import Image

TILES = Path(__file__).resolve().parent.parent
PREVIEW = TILES / 'preview'
IMG = PREVIEW / 'img'
IMG.mkdir(exist_ok=True)

# Old 1:1 tiles that the platform set replaces (wrong game versions) stay on disk but leave the preview.
REPLACED = {'abyss-line', 'pulse', 'rug-or-riches', 'swoobz-bonanza', 'standoff', 'automat'}

SETS = [
    ('platform', 'prompts-platform.json', 1280),
    ('concepts', 'prompts-concepts.json', 1280),
    ('picks', 'prompts-picks.json', 1280),
    ('other', 'prompts.json', 1024),
]


def load(name):
    return json.loads((TILES / name).read_text(encoding='utf8'))


games = []
for set_id, cfg_name, width in SETS:
    cfg = load(cfg_name)
    manifest = load(cfg.get('manifest', 'manifest.json'))['tiles']
    out_dir = TILES / cfg.get('out_dir', '.')
    order = {g['slug']: i for i, g in enumerate(cfg['games'])}
    # a take B (variant_of) sits right after its take A
    for g in sorted(cfg['games'], key=lambda g: (order.get(g.get('variant_of'), order[g['slug']]), 'variant_of' in g)):
        slug = g['slug']
        if set_id == 'other' and slug in REPLACED:
            continue
        m = manifest.get(slug)
        src = {v: out_dir / slug / f'{slug}-{v}.png' for v in ('with-name', 'no-name')}
        if not m or m.get('status') != 'ok' or not all(p.exists() for p in src.values()):
            continue
        key = f'{set_id}-{slug}'
        for v, p in src.items():
            im = Image.open(p).convert('RGB')
            im.resize((width, round(width * im.height / im.width)), Image.LANCZOS).save(IMG / f'{key}-{v}.webp', quality=86)
            if set_id != 'other':
                im.resize((1280, 720), Image.LANCZOS).save(p.with_name(f'{slug}-{v}-1280x720.webp'), quality=90)
        games.append({
            'key': key, 'set': set_id, 'slug': slug, 'name': g['name'] + (f" · {g['concept']}" if g.get('concept') else ' · take B' if g.get('variant_of') else ''), 'folder': g['folder'],
            'theme': g['theme'], 'elements': g['key_elements'], 'prompt': g['prompt'], 'title_style': g['title_style'],
            'ratio': cfg['format']['aspect_ratio'], 'seed': m['seed'],
            'model_scene': m['no_name']['model'], 'model_title': m['with_name']['model'],
        })

# "Jouw keuzes" row on top: the user's picks, revisions where they asked for changes (2026-10-12)
PICKS = ['picks-standoff-c2r', 'picks-vault-c2r', 'concepts-strikeline-c2', 'picks-automat-c1r', 'concepts-automat-c2', 'picks-assay-c1r']
found = {g['key']: g for g in games}
games = [dict(found[k], set='keuzes') for k in PICKS if k in found] + [g for g in games if g['set'] != 'picks']

(PREVIEW / '_data.json').write_text(json.dumps(games, indent=2, ensure_ascii=False) + '\n', encoding='utf8')
html = (PREVIEW / 'template.html').read_text(encoding='utf8').replace('/*DATA*/[]', json.dumps(games, ensure_ascii=False))
(PREVIEW / 'index.html').write_text(html, encoding='utf8')
print(f'{len(games)} games:', ', '.join(g["key"] for g in games))

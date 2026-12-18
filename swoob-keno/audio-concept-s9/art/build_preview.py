"""Builds art/preview.html (self-contained, < 16 MB) from preview.template.html + preview-src + gen."""
import base64, json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
def uri(p):
    ext = p.rsplit('.', 1)[1].lower(); mime = {'png': 'image/png', 'jpg': 'image/jpeg', 'gif': 'image/gif'}[ext]
    return f"data:{mime};base64," + base64.b64encode(open(p, 'rb').read()).decode()
JS = {'sea': uri('preview-src/sea.jpg'), 'phone': uri('preview-src/phone.jpg'), 'gun': uri('preview-src/gun.png'), 'basepatch': uri('preview-src/basepatch.png')}
for t in ('wood', 'steel', 'cruiser'):
    for s in ('idle', 'lit'): JS[f'boat_{t}_{s}'] = uri(f'preview-src/boat_{t}_{s}.png')
    JS[f'sheet_{t}'] = uri(f'preview-src/boat_{t}_sheet.jpg')
for f in ('flash_0', 'flash_1', 'flash_2', 'shell', 'splash_0', 'splash_1', 'splash_2', 'splash_3', 'wake'): JS[f] = uri(f'fx/{f}.png')
G = {'__SEA__': 'preview-src/sea.jpg', '__PHONE__': 'preview-src/phone.jpg', '__GUN__': 'preview-src/gun.png', '__BASEPATCH__': 'preview-src/basepatch.png', '__MONTAGE__': 'preview-src/montage.jpg'}
art = open('gen/REVIEW-artotty.md', encoding='utf-8').read() if os.path.exists('gen/REVIEW-artotty.md') else 'artotty is still judging this pack; this section fills in on the next publish.'
art = art.replace('&', '&amp;').replace('<', '&lt;')
html = open('preview.template.html', encoding='utf-8').read().replace('__ASSETS__', json.dumps(JS)).replace('__ARTOTTY__', art)
for ph, p in G.items(): html = html.replace(ph, uri(p))
open('preview.html', 'w', encoding='utf-8').write(html)
print('preview.html', round(os.path.getsize('preview.html') / 1e6, 2), 'MB')

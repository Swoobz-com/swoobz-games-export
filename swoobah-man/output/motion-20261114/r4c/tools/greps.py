# r4c: names + RG-C5 greps on the final CA -> ../data/names_rgc5_grep.txt
import re, hashlib, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CA = 'C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man'
rd = lambda p: open(p, encoding='utf-8').read()
js = {f: rd(f'{CA}/js/{f}') for f in os.listdir(f'{CA}/js') if f.endswith('.js')}
page, pre_page = rd(f'{CA}/boardxl.html'), rd(f'{R}/boardxl.pre-r4c.html')
env, pre_env = js['envworld.js'], rd(f'{R}/envworld.pre-r4c.js')
sfx = js['xlsfx.js']
P = [r"sfxLoad", r"sfxLoad", r"sfxLoad", r"(?:var|,)\s*X\s*[=,;]", r"(?:var|,)\s*X\s*[=,;]", r"(?:var|,)\s*k\s*[=,;]", r"(?:var|,)\s*k\s*[=,;]", r"class=|id=|@keyframes", r"function play[A-Za-z]+\(", r"function play[A-Za-z]+\(\)", r"(?i)stake|\bwin\b|meter|balance|streak|session|phase|banner|wager|worth", r"SwoobahXLPlay[^;]*", r"performance\.now|Date\.", r"X\.__play\(\)\.hunter|X\.__imp\(\)\[1\]"]
out = []
cnt = lambda pat, s: len(re.findall(pat, s))
out.append('# r4c names + RG-C5 grep (final CA)')
out.append(f'sfxLoad: pre page {cnt(P[0], pre_page)}, all js/*.js {sum(cnt(P[1], s) for s in js.values())}, final page {cnt(P[2], page)} (1 definition + 2 calls + 1 comment-free self call)')
out.append(f'oldLanterns locals X, k: declarations of X in envworld pre {cnt(P[3], pre_env)} / final {cnt(P[4], env)}; of k pre {cnt(P[5], pre_env)} / final {cnt(P[6], env)} (function-scoped in oldLanterns)')
for name in ('boardxl-html.r4c.diff', 'envworld.r4c.diff'):
    added = [l for l in rd(f'{R}/{name}').splitlines() if l.startswith('+') and not l.startswith('+++')]
    out.append(f'{name}: added lines {len(added)}; with class= / id= / @keyframes: {sum(1 for l in added if re.search(P[7], l))}')
out.append(f'--- js/xlsfx.js md5 {hashlib.md5(sfx.encode()).hexdigest()} ({len(sfx.encode())} B)')
out.append(f'play fns: {cnt(P[8], sfx)}, with zero params: {cnt(P[9], sfx)}')
body = '\n'.join(sfx.splitlines()[2:])
out.append(f'money/state words outside the 2-line header (stake|win|meter|balance|streak|session|phase|banner|wager|worth): {cnt(P[10], body)}')
out.append(f'reads of the game: {re.findall(P[11], sfx)}')
out.append(f'clock reads (performance.now / Date.): {cnt(P[12], sfx)}; ctx.currentTime is the audio clock for scheduling only')
out.append(f'--- envworld edit reads: {re.findall(P[13], env)}')
open(f'{R}/data/names_rgc5_grep.txt', 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print('\n'.join(out))

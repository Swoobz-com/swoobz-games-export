"""Record blocked preflight without touching source sprites or game code."""
from pathlib import Path
import json
P = Path(__file__).resolve().parent
R = P.parent.parent
numbers = json.loads((P / 'preflight-numbers.json').read_text(encoding='utf-8'))
manifest_path = R / 'manifest.json'
manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
manifest['chest_revision_20260920_preflight'] = {
    'status': 'BLOCKED_NOT_GENERATED', 'generation_count': 0, 'spent_usd': 0,
    'cap_usd': 0.75, 'numbers': 'deck/chest-work/preflight-numbers.json',
    'assets_replaced': [], 'proof': 'NOT_CREATED',
    'note': 'Same-region cream contrast conflicts with bright face. A separate numeral treatment requires a decision. Required image tool has no exposed price quote. Existing sprites unchanged.'
}
manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
preview_path = R / 'preview/index.html'
html = preview_path.read_text(encoding='utf-8')
rows = ''.join('<tr><td>{}</td><td>{:.3f}:1</td><td>FAIL tegenover 4,5:1</td></tr>'.format(r['background_BT709_L'], r['contrast_upper_bound']) for r in numbers['contrast_bounds'])
block = '''
<!-- CHEST-PREFLIGHT-20260920 START -->
<section id="chest-preflight-20260920">
<h2>Kisten en nieuw vlot: gestopt voor generatie</h2>
<p><b>20 september 2026 - $0,00 besteed - GEEN nieuwe sprites of compositieproef.</b> Bestaande boten en vlotten zijn ongewijzigd. De lichte plank en 4,5:1 contrast met #F3E6C8 botsen als dezelfde plankregio als cijferachtergrond wordt gemeten.</p>
<table><thead><tr><th>Achtergrond L (BT.709, 0-255)</th><th>Theoretische contrastbovengrens</th><th>Doel</th></tr></thead><tbody>''' + rows + '''</tbody></table>
<p>Voor 4,5:1 moet diezelfde achtergrondregio hoogstens L=104,019 hebben. Dit is geen meting van nieuwe sprites. Een aparte donkere cijferachtergrond of contour kan naast een lichtere plank bestaan; daarvoor is eerst een expliciete keuze nodig. Geen plank is stilzwijgend donkerder gemaakt.</p>
<p>De beschikbare beeldtool biedt bovendien geen prijsquote, dus de harde limiet van $0,75 kan niet vooraf worden bewaakt. Geen generatie of modelvervanging gestart. Alle sprite-, kist-, spill-, schaal- en compositiepoorten zijn <b>NIET UITGEVOERD</b>, niet PASS.</p>
<p><a href="../deck/chest-work/preflight-numbers.json">Rekenwaarden en ontbrekende metingen</a> - <a href="../deck/chest-work/check_contrast.py">Herhaalbare berekening</a></p>
</section>
<!-- CHEST-PREFLIGHT-20260920 END -->
'''
start = '<!-- CHEST-PREFLIGHT-20260920 START -->'
end = '<!-- CHEST-PREFLIGHT-20260920 END -->'
if start in html:
    a, rest = html.split(start, 1)
    _, b = rest.split(end, 1)
    html = a + block + b
else:
    assert '</header>' in html
    html = html.replace('</header>', '</header>\n' + block, 1)
preview_path.write_text(html, encoding='utf-8')
reflection = {
    'Task': 'Regenerate d14 raft and three registered chest states with coins under USD0.75.',
    'Outcome': 'FAIL: no requested art generated; preflight only.',
    'What I did right': ['Viewed d14, raft, boat and backdrop.', 'Calculated contrast before spending.', 'Source sprites and game code unchanged; no server started.'],
    'What I did wrong': ['Overlong background reads before feasibility arithmetic.', 'First Python console read failed under cp1252.', 'Long Bash heredoc failed to parse; used dedicated Write fallback.', 'Initial contrast commentary was too broad: same-region bound does not forbid a separate dark glyph backing.'],
    'Next steps': ['Owner/judge specifies numeral treatment or relaxes contrast/brightness.', 'Establish priced authorised image workflow before generating; do not substitute after account/model failures.', 'Create registered chest sheet; all requested asset measurements remain missing.'],
    'durable_lesson': 'Contrast proofs must name their ROI; average face luma is not the luma behind each glyph. Colour arithmetic belongs in code, not Jev.',
    'memory_scope': 'Reflection inside allowed output folder; no report markdown or global memory write under latest scope restrictions.'
}
(P / 'run-self-evaluation.json').write_text(json.dumps(reflection, indent=2) + '\n', encoding='utf-8')
for f in [*P.glob('*'), manifest_path, preview_path]:
    if f.is_file():
        print(str(f), f.stat().st_size, 'bytes')

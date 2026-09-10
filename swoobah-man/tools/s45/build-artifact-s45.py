import base64, pathlib, sys
ROOT = pathlib.Path(r"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man")
OUT = pathlib.Path(__file__).parent / "s45-meetronde.html"

def b64(p):
    return "data:image/png;base64," + base64.b64encode((ROOT / p).read_bytes()).decode()

imgs = {
    "D_BEFORE": b64("output/perf-s45-before-fix/desktop-4x-s38-r1.png"),
    "D_AFTER": b64("output/perf-s45-after-fix1/desktop-4x-s38-r1.png"),
    "P_BEFORE": b64("output/perf-s45-before-fix/phone-4x-s41-r1.png"),
    "P_AFTER": b64("output/perf-s45-after-fix1/phone-4x-s41-r1.png"),
}

html = r"""<title>Swoobah Man Meetronde 45</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
<style>
:root{--bg:#f4f0e9;--paper:#fbf8f3;--ink:#1d1915;--muted:#6b615a;--line:#d9d0c4;--accent:#c9531f;--pass:#1f7f74;--passbg:#dcefec;--failbg:#f8ded2;--warnbg:#f3e6c8;--warn:#8a6a12;--mono:'IBM Plex Mono',ui-monospace,Menlo,Consolas,monospace;--sans:'IBM Plex Sans',system-ui,'Segoe UI',sans-serif;--disp:'Barlow Condensed','Arial Narrow',Impact,sans-serif}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#15120f;--paper:#1d1915;--ink:#efe8de;--muted:#a3978b;--line:#3a322b;--accent:#e8743d;--pass:#5fc4b6;--passbg:#173532;--failbg:#3d2216;--warnbg:#3a3015;--warn:#e0b74a}}
:root[data-theme="dark"]{--bg:#15120f;--paper:#1d1915;--ink:#efe8de;--muted:#a3978b;--line:#3a322b;--accent:#e8743d;--pass:#5fc4b6;--passbg:#173532;--failbg:#3d2216;--warnbg:#3a3015;--warn:#e0b74a}
body{background:var(--bg);color:var(--ink);font-family:var(--sans);font-size:15px;line-height:1.55;margin:0}
main{max-width:920px;margin:0 auto;padding:40px 24px 80px}
h1{font-family:var(--disp);font-weight:700;font-size:44px;line-height:1;letter-spacing:.01em;margin:0 0 6px;text-wrap:balance}
h2{font-family:var(--disp);font-weight:600;font-size:26px;margin:44px 0 12px;letter-spacing:.01em}
.eyebrow{font-family:var(--mono);font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
p{max-width:68ch}
.verdicts{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:24px 0 8px}
.v{background:var(--paper);border:1px solid var(--line);padding:16px 18px;border-top:4px solid var(--line)}
.v.pass{border-top-color:var(--pass)}.v.fail{border-top-color:var(--accent)}
.v .k{font-family:var(--disp);font-size:30px;font-weight:700;line-height:1;margin:6px 0 4px}
.v .k.pass{color:var(--pass)}.v .k.fail{color:var(--accent)}
.v .s{font-size:13px;color:var(--muted)}
table{border-collapse:collapse;width:100%;font-size:13.5px;font-variant-numeric:tabular-nums}
.tw{overflow-x:auto;border:1px solid var(--line);background:var(--paper)}
th,td{padding:7px 10px;text-align:left;border-bottom:1px solid var(--line);white-space:nowrap}
th{font-family:var(--mono);font-size:11.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--muted);font-weight:500}
td.n{font-family:var(--mono)}
tr:last-child td{border-bottom:0}
.pill{display:inline-block;font-family:var(--mono);font-size:11px;padding:1px 7px;border-radius:3px;letter-spacing:.04em}
.pill.pass{background:var(--passbg);color:var(--pass)}.pill.fail{background:var(--failbg);color:var(--accent)}.pill.warn{background:var(--warnbg);color:var(--warn)}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0}
.pair figure{margin:0;background:var(--paper);border:1px solid var(--line);padding:8px}
.pair img{width:100%;display:block}
figcaption{font-family:var(--mono);font-size:11.5px;color:var(--muted);margin-top:6px}
.note{border-left:3px solid var(--accent);padding:10px 14px;background:var(--paper);margin:14px 0;max-width:72ch}
.decision{background:var(--paper);border:1px solid var(--line);padding:16px 18px;margin:12px 0}
.decision b.t{font-family:var(--disp);font-size:20px;font-weight:600}
code{font-family:var(--mono);font-size:12.5px;background:var(--paper);padding:1px 5px;border:1px solid var(--line)}
ol li{margin:6px 0;max-width:72ch}
@media (max-width:640px){.verdicts,.pair{grid-template-columns:1fr}h1{font-size:34px}}
</style>
<main>
<div class="eyebrow">Swoobah Man · sessie 45 · 10 sep 2026 · commits 9588e24f → 7bd5a1fd</div>
<h1>Eerst meten, dan bakken</h1>
<p>Jouw opdracht letterlijk gedraaid: 10 s echt spel op <code>boardxl.html</code>, headed Chrome, CPU-throttle 4× via CDP (gecontroleerd met een busy-loop: 3,9–5,2×), desktop 1600×900 en telefoon 412×915 @2.625, <code>?cast=s38</code> en <code>?cast=s41</code>. Frame-tijd = tijd tussen twee <em>verschillende</em> vsync-timestamps, want de pagina bleek meer dan één tick per frame te draaien. Poort: P95 ≤ 16,7 ms.</p>

<div class="verdicts">
 <div class="v pass"><div class="eyebrow">1× · desktop en telefoon</div><div class="k pass">PASS</div><div class="s">P95 17,1 ms = precies één 60 Hz-vsync plus jitter. Ook vóór de fix al zo.</div></div>
 <div class="v pass"><div class="eyebrow">4× · telefoon</div><div class="k pass">FAIL → PASS</div><div class="s">Na fix 1: P95 33–84 → 17,1 ms op s38 en s41; onze tijd per frame 13–22 → 5–6,6 ms.</div></div>
 <div class="v fail"><div class="eyebrow">4× · desktop</div><div class="k fail">FAIL → FAIL</div><div class="s">P95 67–84 → 33–50 ms. Wat rest verandert pixels: twee keuzes voor jou hieronder.</div></div>
</div>
<p class="eyebrow">Per jouw regel: P95 &gt; 16,7 → teken-loop eerst, geen bake-ronde. Stap 3 (60 fps bake) is niet gestart.</p>

<h2>De oorzaak: de pagina tekende 2 tot 6 keer per frame</h2>
<p><code>tick()</code> zette <code>raf = 0</code> vóór <code>P.update()</code>. Elke <code>needsPaint → sync()</code> die tijdens de update afging (een commit, de rope-drop, een cache-build) zag "geen frame gepland" en startte een tweede keten. Elke keten plant zichzelf eeuwig opnieuw. Gemeten per seconde, één ronde s38 desktop:</p>
<div class="tw"><table>
<tr><th>seconde</th><td class="n">0</td><td class="n">1</td><td class="n">2</td><td class="n">3</td><td class="n">4</td><td class="n">5</td><td class="n">6</td><td class="n">7</td><td class="n">8</td><td class="n">9</td><td class="n">10</td><td class="n">11</td></tr>
<tr><th>ticks per vsync · vóór</th><td class="n">1,00</td><td class="n">1,48</td><td class="n">2,00</td><td class="n">2,00</td><td class="n">2,00</td><td class="n">2,00</td><td class="n">2,00</td><td class="n">2,93</td><td class="n">3,00</td><td class="n">3,00</td><td class="n">3,00</td><td class="n">3,00</td></tr>
<tr><th>ticks per vsync · na fix 1</th><td class="n">1,00</td><td class="n">1,00</td><td class="n">1,00</td><td class="n">1,00</td><td class="n">1,00</td><td class="n">1,00</td><td class="n">1,00</td><td class="n">1,00</td><td class="n">1,00</td><td class="n">1,00</td><td class="n">1,00</td><td class="n">1,00</td></tr>
</table></div>
<p><b>Fix 1</b> (commit <code>0d67c0d9</code>, alleen <code>boardxl.html</code>): <code>raf</code> houdt het id van de lopende callback; het einde van de tick beslist als enige: <code>raf = live() ? requestAnimationFrame(tick) : 0</code>. Bewijs: 1,00 tick/vsync elke seconde op s38 en s41, 1× en 4×; de s38-dump is byte-identiek aan HEAD (md5 <code>3162599807729f…</code>, twee onafhankelijke dumps); play-gate 72/72 inclusief "nul rAF als er niets beweegt"; ghost-trace 6/6; S44-probe groen.</p>

<h2>Vóór → na, per cel (P95 per weergegeven frame, twee herhalingen)</h2>
<div class="tw"><table>
<tr><th>cel</th><th>P95 vóór</th><th>P95 na</th><th>ticks/vsync</th><th>onze tijd/frame P95</th><th>poort</th></tr>
<tr><td>desktop 1× s38</td><td class="n">17,1</td><td class="n">17,1</td><td class="n">2,1 → 1</td><td class="n">11,9 → 4,6</td><td><span class="pill pass">PASS</span></td></tr>
<tr><td>desktop 1× s41</td><td class="n">17,1</td><td class="n">17,1</td><td class="n">3,0 → 1</td><td class="n">14,8 → 2,5</td><td><span class="pill pass">PASS</span></td></tr>
<tr><td>desktop 4× s38</td><td class="n">83,5 / 67,1</td><td class="n">33,3 / 49,7</td><td class="n">2,1 → 1</td><td class="n">75 / 66 → 19 / 20</td><td><span class="pill fail">FAIL</span></td></tr>
<tr><td>desktop 4× s41</td><td class="n">83,7 / 83,5</td><td class="n">33,7 / 33,4</td><td class="n">2,4 → 1</td><td class="n">69 / 66 → 24 / 20</td><td><span class="pill fail">FAIL</span></td></tr>
<tr><td>desktop 4× s41 disp=off</td><td class="n">66,9 / 82,9</td><td class="n">33,5 / 33,7</td><td class="n">1,9 → 1</td><td class="n">61 / 68 → 24 / 28</td><td><span class="pill fail">FAIL</span></td></tr>
<tr><td>telefoon 4× s38</td><td class="n">50,1 / 33,6</td><td class="n">17,1 / 17,1</td><td class="n">4,1 → 1</td><td class="n">41 / 25 → 7,3 / 7,1</td><td><span class="pill pass">PASS</span></td></tr>
<tr><td>telefoon 4× s41</td><td class="n">83,5 / 33,6</td><td class="n">17,1 / 17,1</td><td class="n">2,2 → 1</td><td class="n">62 / 23 → 6,8 / 7,7</td><td><span class="pill pass">PASS</span></td></tr>
<tr><td>telefoon 4× s41 disp=off</td><td class="n">33,5 / 49,8</td><td class="n">17,1 / 17,1</td><td class="n">1,9 → 1</td><td class="n">23 / 30 → 9,4 / 8,9</td><td><span class="pill pass">PASS</span></td></tr>
</table></div>
<p class="eyebrow">Telefoon 1× stond al op 17,1 vóór de fix en is niet opnieuw gedraaid. Alle herhalingen en histogrammen: output/perf-s45-before-fix/ en output/perf-s45-after-fix1/.</p>

<div class="pair">
 <figure><img src="D_BEFORE" alt="Histogram frametijd desktop 4x s38 vóór de fix"><figcaption>desktop 4× s38 · vóór fix 1 · P95 83,5 ms</figcaption></figure>
 <figure><img src="D_AFTER" alt="Histogram frametijd desktop 4x s38 na de fix"><figcaption>desktop 4× s38 · na fix 1 · P95 33,3 ms</figcaption></figure>
 <figure><img src="P_BEFORE" alt="Histogram frametijd telefoon 4x s41 vóór de fix"><figcaption>telefoon 4× s41 · vóór fix 1 · P95 83,5 ms</figcaption></figure>
 <figure><img src="P_AFTER" alt="Histogram frametijd telefoon 4x s41 na de fix"><figcaption>telefoon 4× s41 · na fix 1 · P95 17,1 ms</figcaption></figure>
</div>

<h2>Wat desktop 4× nog kost, per frame (één tick nu)</h2>
<div class="tw"><table>
<tr><th>laag</th><th>s38 gem / P95</th><th>s41 gem / P95</th><th>wat het is</th></tr>
<tr><td>bord</td><td class="n">6,2–8,0 / 8–13</td><td class="n">6,3–7,0 / 9–10</td><td>1388 drawImage per frame: 1 plaat + 476 laanlichtjes + 940 pellet-schaduw+sprite, elk frame opnieuw onder de camera-drift</td></tr>
<tr><td>cast</td><td class="n">2,3–3,8 / 10–12</td><td class="n">5,8–8,0 / 12–15</td><td>de lava-bounce: gemiddeld 7,7 geclipte blits per frame (max 12); elke clip onder de bordtransformatie is een gerasterd masker</td></tr>
<tr><td>update</td><td class="n">0,1 / 0,3</td><td class="n">0,1 / 0,4</td><td>verwaarloosbaar</td></tr>
</table></div>
<div class="note">Ronde 2 heeft beide lagen aangepakt onder de byte-identiteitswet. <b>Niets is behouden</b>: elke kandidaat met winst verandert pixels. Dat is jouw beslissing, niet de mijne. De code staat op HEAD; <code>node tools/s45/_cand.mjs A|D1 apply</code> zet een kandidaat terug voor een blik.</div>

<div class="decision"><b class="t">Keuze 1 · lava-bounce als bron-deelrechthoek (kandidaat A)</b><br>In plaats van clip + volledige blit per band één drawImage van het banddeel. Pixelverschil: op s38 maximaal 1/255 op de bandnaad (153 van 200 willekeurige transformaties raken 1 px); op s41 de rim-naad tot 7/255 op 1–5 % van het lijf, het meest onder de flip, links kijkend. Winst desktop 4×: s41 cast 8,0 → 0,7 ms/frame, s38 3,8 → 3,2. <b>Haalt de poort alleen niet</b> (P95 blijft 33). De LB-gate leest hiermee 2/5 rood, maar staat op HEAD ook 2/5 rood: de S37-vloeren dateren van vóór alpha 0,45 en zijn verouderd.</div>
<div class="decision"><b class="t">Keuze 2 · de 476 laanlichtjes als één laag (kandidaat D1) tegen jouw drift-regel</b><br>Als laag samengesteld is het exact (dump identiek bij vaste drift). Maar jouw S38c-regel laat de camera 0,5 % over 15 s ademen en herschaalt de view elk frame: een laag die meebeweegt moet elk frame opnieuw, een laag die stilstaat zet de lichtjes tot ~2 px naast hun laan aan de uitersten. Drift-vast gemeten: s38 bord 6,1 → 4,8 ms, <b>P95 33,3 → 17,1 = PASS</b>; A+D1 samen: s38 8,8 en s41 10,4 ms per frame, beide PASS op desktop 4×. Dit is de hefboom die desktop 4× omzet, en hij kost de ademende lichtjes.</div>

<h2>Stap 2 · de cache, uitgesplitst</h2>
<div class="tw"><table>
<tr><th>figuur · desktop</th><th>records</th><th>maten</th><th>MB totaal</th><th>MB per maat min / med / max</th><th>aangeraakt in 10 s</th><th>doel &lt; 1 MB/maat</th></tr>
<tr><td>cyan</td><td class="n">320</td><td class="n">16 (31–46 px)</td><td class="n">33,65</td><td class="n">1,35 / 2,11 / 2,97</td><td class="n">24 records · 5,1 MB</td><td><span class="pill fail">elke maat erboven</span></td></tr>
<tr><td>violet</td><td class="n">320</td><td class="n">16</td><td class="n">37,12</td><td class="n">1,49 / 2,34 / 3,31</td><td class="n">25 records · 4,2 MB</td><td><span class="pill fail">elke maat erboven</span></td></tr>
<tr><td>telefoon (beide)</td><td class="n">0</td><td class="n">0</td><td class="n">0</td><td class="n">—</td><td class="n">—</td><td><span class="pill warn">geen cache</span></td></tr>
</table></div>
<p>Per maat is één figuur 20 sheets; idle 30 + move 24 cellen × 3 skins (plus rim, 41 %) zijn 1,7 van de 2,1 MB. De hefbomen doorgerekend, niet toegepast: rims op halve resolutie → 23,3 / 25,7 MB; one-shots lazy → 30,8 / 34,0; maten binnen 7 % samenvouwen (5 in plaats van 16) → 10,9 / 12,0; alle drie samen → <b>6,6 / 7,3 MB per figuur, 0,94–1,81 MB per maat</b>, zes figuren ≈ 42 MB. De grootste maat komt niet onder 1 MB zonder minder frames of lagere rims.</p>
<div class="note"><b>Telefoon:</b> de sprite is daar 98–146 px op een 2×-cel van 120 px (ratio &gt; 0,5), dus elk frame is een directe 2×-blit en <b>202 van de 476 vakjes schalen het 2×-sheet op</b>. Jouw "telefoon 1,5×" uit stap 3 maakt dat 1,1–1,6× opschalen van een 90 px-cel. Wil je dat, of eerder een 2,5×-bron voor de telefoon?</div>

<h2>Wat ik van je nodig heb</h2>
<ol>
<li><b>Fix 1 staat</b> (pixel-identiek, alle gates groen). Akkoord dat die blijft?</li>
<li><b>Keuze 1</b>: kandidaat A ja of nee, op s38 (1/255), op s41 (7/255 op ≤ 5 % rim)?</li>
<li><b>Keuze 2</b>: lichtjes drift-vast (desktop 4× PASS) of ademend (desktop 4× FAIL)? Of een derde weg: een laag die alleen opnieuw gebouwd wordt als de drift een halve pixel verschoven is.</li>
<li><b>Telefoon-bron</b>: 1,5× (jouw stap 3) betekent opschalen op 202 vakjes. Bevestig, of kies 2,5×.</li>
<li>Stap 3 (60 fps bake) start pas als desktop 4× de poort haalt, of als jij de poort voor desktop anders zet.</li>
</ol>
<p class="eyebrow">Reproduceerbaar: node tools/s45/histogram.mjs --matrix · _probe-ticks.mjs · cache-breakdown.mjs · output/perf-s45/round2/ROUND2.md</p>
</main>
"""
for k, v in imgs.items():
    html = html.replace(k, v)
OUT.write_text(html, encoding="utf-8")
print("written", len(html), OUT)

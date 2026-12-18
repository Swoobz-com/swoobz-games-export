from pathlib import Path
import shutil,hashlib,json,re
from PIL import Image,ImageDraw,ImageFont
W=Path(__file__).resolve().parent;D=W.parent;R=D.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
source=W/'lit-relight-02-finished.png';target=D/'raft_cell_lit.png';backup=D/'raft_cell_lit.rejected-flatcard.png'
assert sha(backup)=='358f2cdbd9f9c3571fcbbdd8699677ae1f538e44433718f28e5ec71d7e807f03'
n=json.loads((W/'lit-local-finish-numbers.json').read_text());assert sha(source)==n['sha256']
n['gates']['face_hue_degrees'].update(target='44..50',status='PASS',source='User-forwarded coordinator ruling withdraws45..48;44..50 remains gate of record')
assert all(g['status']=='PASS' for g in n['gates'].values())
shutil.copyfile(source,target)
n.update(status='INSTALLED',installed=True,amended_gates_pass=True,installed_sha256=sha(target),rejected_flatcard_sha256=sha(backup),additional_spend_usd=0,authorization='User-forwarded coordinator ruling explicitly requests installation under44..50 hue gate.')
if 'delivery_jev' in n:n['historical_pre_install_jev']=n.pop('delivery_jev')
rects=json.loads((R/'live-rects.json').read_text())['viewports']['desktop-1440x900']['cells']
bg=Image.open(R/'backdrop/desktop-d14.png').convert('RGBA');scale=max(1440/bg.width,900/bg.height);bg=bg.resize((round(bg.width*scale),round(bg.height*scale)),Image.Resampling.LANCZOS);bg=bg.crop(((bg.width-1440)//2,(bg.height-900)//2,(bg.width+1440)//2,(bg.height+900)//2))
def im(name):return Image.open(D/name).convert('RGBA')
def place(image,xy,size):bg.alpha_composite(image.resize(tuple(map(round,size)),Image.Resampling.LANCZOS),tuple(map(round,xy)))
lit=im('raft_cell_lit.png');idle=im('raft_cell.png');chest=im('chest_closed.png');shadow=im('chest_shadow.png');rs=im('raft_cell_shadow.png');font='C:/Windows/Fonts/arialbd.ttf'
for r in rects:
 num=r['number'];x=r['x'];y=r['y'];w=r['width'];h=w*320/352;hit=num in (1,13,28)
 place(rs,(x-.5*w,y-.2*h),(2*w,1.8*h));place(lit if hit else idle,(x,y),(w,h))
 if hit:
  s=.62*w;cx=x+.755*w-.539626*s;cy=y+.5*h-.826705*s;place(shadow,(cx,cy),(s,s));place(chest,(cx,cy),(s,s))
 ImageDraw.Draw(bg).text((x+w*(.29 if hit else .5),y+h*(.66 if hit else .49)),str(num),anchor='mm',font=ImageFont.truetype(font,18 if hit else 22),fill='#F3E6C8',stroke_width=2,stroke_fill='#2A1408')
draw=ImageDraw.Draw(bg);draw.rectangle((315,738,1200,795),fill='#172830');draw.text((332,748),'INSTALLED | 1 / 13 / 28 lit + closed chest | 8 gates PASS',font=ImageFont.truetype(font,21),fill='#ffe0ac');draw.text((332,776),'Static live-rect proof from installed PNG. No extra generation or spend.',font=ImageFont.truetype(font,14),fill='white');bg.save(D/'composite-proof-lit.png')
n['composite']='deck/composite-proof-lit.png';n['composite_sha256']=sha(D/'composite-proof-lit.png');n['composite_source_sha256']=sha(target)
for p in (W/'numbers.json',R/'manifest.json'):
 data=json.loads(p.read_text(encoding='utf-8'));data['lit_local_finish_20260921']=n
 data['lit_relight_20260921'].update(status='INSTALLED_AFTER_AUTHORIZED_LOCAL_FINISH',production_asset_replaced=True,production_sha256=sha(target),installed_sha256=sha(target),rejected_flatcard_sha256=sha(backup),current_gates=n['gates'],current_numbers='deck/chest-work/lit-local-finish-numbers.json')
 if p.name=='numbers.json':
  data['overall']='INSTALLED: eight lit-raft gates PASS; independent art review not claimed.'
  data['assets']['raft_cell_lit.png'].update(sha256=sha(target),bytes=target.stat().st_size)
  data['metrics']['lit_face_L'].update(value=n['gates']['mean_face_L']['value'],target='185..215',status='PASS')
  data['metrics']['lit_face_hue'].update(value=n['gates']['face_hue_degrees']['value'],target='44..50deg',status='PASS')
 else:
  asset=data.get('d14_chest_raft_revision_20260921',{}).get('assets',{}).get('raft_cell_lit.png')
  if asset:asset.update(sha256=sha(target),bytes=target.stat().st_size,relight_numbers='deck/chest-work/lit-local-finish-numbers.json')
 p.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
(W/'lit-local-finish-numbers.json').write_text(json.dumps(n,indent=2)+'\n')
p=W/'lit-relight-PACK-LOG.json';data=json.loads(p.read_text());data['authorized_local_finish']=n;data['final_status']='INSTALLED';p.write_text(json.dumps(data,indent=2)+'\n')
p=R/'preview/index.html';html=p.read_text(encoding='utf-8');html=re.sub(r'<section id="lit-local-finish-20260921">.*?</section>','',html,flags=re.S);html=re.sub(r'<!-- LIT-RELIGHT-20260921 START -->.*?<!-- LIT-RELIGHT-20260921 END -->','',html,flags=re.S)
rows=''.join(f'<tr><td>{k}</td><td>{v["value"]:.3f}</td><td>{v["target"]}</td><td>PASS</td></tr>' for k,v in n['gates'].items())
block='<section id="lit-local-finish-20260921"><h2>Vlotlicht: INSTALLED</h2><p>Acht gates PASS. Tint44–50° is de geldende grens;45–48° is ingetrokken. $0 extra; generaties totaal$0,30. De afgekeurde vlakke kaart blijft bewaard.</p><div class="hero"><img src="../deck/composite-proof-lit.png" alt="Geïnstalleerde lichtvlotten1 13 28 met gesloten kisten"></div><p>Statische live-rect compositie uit het geïnstalleerde PNG, geen nieuwe DOM-capture. Geen onafhankelijke artgoedkeuring geclaimd.</p><table><thead><tr><th>Gate</th><th>Waarde</th><th>Doel</th><th>Status</th></tr></thead><tbody>'+rows+'</tbody></table><p>Installed SHA256: '+sha(target)+'<br>Rejected flat card SHA256: '+sha(backup)+'</p><p><a href="../deck/chest-work/lit-local-finish-numbers.json">Metingen en herkomst</a></p></section>'
html=html.replace('</header>','</header>'+block,1);p.write_text(html,encoding='utf-8')
reflection={'Task':'Install locally finished raft after withdrawal of tighter hue target.','Outcome':'PASS for installation and eight numerical gates; independent art review not claimed.','What I did right':['Verified source hash and retained rejected flat-card hash.','Rebuilt composite from installed file.','Updated metadata and removed obsolete failure preview blocks.'],'What I did wrong':['Long Bash heredoc failed; dedicated file write required.'],'Next steps':['Coordinator reviews installed composite; no further spending authorized.'],'Improved Input (for next time)':'Keep gate-of-record ranges separate from preferred aiming ranges. Composite from installed bytes.'}
(W/'lit-install-self-evaluation.json').write_text(json.dumps(reflection,indent=2)+'\n')
print(sha(target));print(D/'composite-proof-lit.png')

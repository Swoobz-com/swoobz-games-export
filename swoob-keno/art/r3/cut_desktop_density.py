"""Desktop only: one generated master, r3 cover/luma, no repairs or phone writes."""
from pathlib import Path
import sys,json,hashlib
sys.dont_write_bytecode=True
import numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
R=Path(__file__).resolve().parent
sys.path.insert(0,str(R))
import cut_backdrop_revision as C
V=R/'backdrop/revision-20260919/desktop-density'
VIEW=(1440,900);OUT=(2880,1800);BAND=[417,84,1003,431];LOWER=[420,440,1000,900]
GUNS={'upper_left':[299,320,401,430],'upper_right':[1020,324,1120,434],'lower_left':[464,543,563,648],'lower_right':[875,543,973,649]}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def dump(p,d):p.write_text(json.dumps(d,indent=2),encoding='utf-8')
def status(ok):return 'PASS' if ok else 'FAIL'
def desc(p):
 im=Image.open(p);return {'file':p.relative_to(R).as_posix(),'size':list(im.size),'mode':im.mode,'sha256':sha(p)}
def tiles(gray,box):
 x,y,z,t=box;p=gray[y:t,x:z]
 return [{'bbox_view':[x+xx,y+yy,x+xx+32,y+yy+32],'std':float(p[yy:yy+32,xx:xx+32].std())} for yy in range(0,p.shape[0]-31,32) for xx in range(0,p.shape[1]-31,32)]
def density(im):
 ts=tiles(np.array(im.resize(VIEW,Image.Resampling.LANCZOS).convert('L')).astype(np.float32),LOWER);v=np.array([q['std'] for q in ts])
 return {'window_view':LOWER,'tile_count':len(ts),'median_tile_std':float(np.median(v)),'dead_tiles':int((v<3).sum()),'dead_percent':float((v<3).mean()*100),'tiles':ts}
def hp(im):
 a=np.array(im.convert('L')).astype(np.float32);return a-cv2.GaussianBlur(a,(0,0),2)
keep=json.loads((V/'keep-hashes.json').read_text())
assert all(sha(R/p)==h for p,h in keep.items())
raw=Image.open(V/'desktop-native.png').convert('RGB');im,tr=C.cover(raw,VIEW,OUT)
a=C.rgb(im);l=C.lum(a);mask=C.rectmask(a.shape,[q*2 for q in BAND]);wf=float(109/l[mask].mean());of=float(130/l[~mask].mean())
a*=np.where(mask,wf,of)[...,None];ll=C.lum(a);shoulder=np.where(mask,np.minimum(1,157.5/np.maximum(ll,1e-6)),1);a*=shoulder[...,None]
im=Image.fromarray(np.uint8(np.clip(np.rint(a),0,255)));im.save(R/'backdrop/desktop.png')
# Measurements below decode the actual shipped PNG.
im=Image.open(R/'backdrop/desktop.png').convert('RGB');a=C.rgb(im);l=C.lum(a)
tr.update(raft_view=BAND,raft_shipped=[q*2 for q in BAND],rgb_multiply_raft=wf,rgb_multiply_outer=of,highlight_shoulder='RGB-ratio-preserving cap L157.5 inside requested band',highlight_shoulder_pixels=int((shoulder<1).sum()),repairs='NONE; water has only cover resampling and RGB exposure',keying='N/A, opaque full-bleed environment',guns={k:{'view_bbox':v} for k,v in GUNS.items()},cannon_bbox_method='conservative hand-marked gun/carriage/platform envelopes, not alpha segmentation',procedural_registration=False)
view=im.resize(VIEW,Image.Resampling.LANCZOS);gray=np.array(view.convert('L')).astype(np.float32)
n={'source':'User desktop-only amendment 2026-09-19; spec section7 amended gutter gate','band_L_definition':'BT.709 encoded RGB 0..255 on shipped PNG; prior r3 instrument','texture_definition':'PIL 8-bit L, Lanczos to 1440x900 for density/planks; Gaussian sigma2 with OpenCV BORDER_DEFAULT','raft_window_view':BAND,'raft':C.stats(l[mask]),'outer':C.stats(l[~mask]),'pixels_over160_in_raft':int((l[mask]>160).sum()),'density_lower':density(im),'density_previous_calibration':density(Image.open(V/'previous-desktop.png')),'gates':{}}
for k,ok in [('band_mean_80_115',80<=l[mask].mean()<=115),('band_max_le160',l[mask].max()<=160),('band_std_le28',l[mask].std()<=28),('band_pixels_over160_zero',not (l[mask]>160).any()),('outer_mean100_150',100<=l[~mask].mean()<=150),('density_median_ge12',n['density_lower']['median_tile_std']>=12),('dead_tiles_le20_percent',n['density_lower']['dead_percent']<=20)]:n['gates'][k]=status(ok)
live=json.loads((V/'live-geometry.json').read_text())['desktop'];cm=np.zeros((900,1440),np.uint8);lr=np.array(Image.open(V/'desktop-live-original.png').convert('RGB'));faces=[]
for b in live['cells']:
 x,y,z,t=np.rint(b).astype(int);cm[y:t,x:z]=1;pa=lr[y+4:t-4,x+4:z-4];pl=C.lum(pa.astype(np.float32));faces.append(np.median(pa[(pl>=20)&(pl<50)],axis=0))
face=np.median(faces,axis=0)
# Actual cell shape: framework/arcade.css .cell radius var(--r-sm)=8px.
# Evaluate analytic rounded-box signed distance at view-pixel centres, preserving subpixel DOM geometry.
yg,xg=np.mgrid[:900,:1440];xg=xg+.5;yg=yg+.5;dist=np.full((900,1440),np.inf)
for x,y,z,t in live['cells']:
 qx=np.abs(xg-(x+z)/2)-(z-x)/2+8;qy=np.abs(yg-(y+t)/2)-(t-y)/2+8
 sd=np.sqrt(np.maximum(qx,0)**2+np.maximum(qy,0)**2)+np.minimum(np.maximum(qx,qy),0)-8
 dist=np.minimum(dist,sd)
ring=(dist>0)&(dist<=8)&C.rectmask(cm.shape,BAND)
rel=C.relative(np.array(view));fr=C.relative(face);contrast=(np.maximum(rel,fr)+.05)/(np.minimum(rel,fr)+.05);pct=float((contrast[ring]>=3).mean()*100)
n['gutter_ring']={'layer':'adjacent timber on shipped plate at view resolution, before existing opaque board panel','definition':'union of live subpixel cell rounded rectangles, CSS radius8px; analytic exterior distance (0,8] at view-pixel centres, intersect raft; retain plank gaps','pixels':int(ring.sum()),'pass_pixels':int((contrast[ring]>=3).sum()),'face_rgb':face.tolist(),'face_provenance':'40 live face medians, all [27,32,40]','threshold_ratio':3,'required_percent':95,'actual_percent':pct,'min_ratio':float(contrast[ring].min()),'p5_ratio':float(np.percentile(contrast[ring],5))};n['gates']['gutter_ring_95_percent_ge3']=status(pct>=95)
ov=Image.open(V/'desktop-live-overlay.png').convert('RGBA');comp=Image.alpha_composite(view.convert('RGBA'),ov).convert('RGB');comp.save(V/'desktop-live-composite.png')
cr=C.relative(np.array(comp));cc=(np.maximum(cr,fr)+.05)/(np.minimum(cr,fr)+.05);n['gutter_ring']['live_chrome_composite_percent_ge3']=float((cc[ring]>=3).mean()*100)
a8=np.array(im);water=(a8[:,:,1]>a8[:,:,0]*1.10)&(a8[:,:,2]>a8[:,:,0]*1.05)&(a8[:,:,1]>35)&(a8[:,:,2]>40);water[mask]=False
high=hp(im);ww=200;I=cv2.integral(high*high);W=cv2.integral(water.astype('uint8'))
def bs(v):return v[ww:,ww:]-v[:-ww,ww:]-v[ww:,:-ww]+v[:-ww,:-ww]
sq=bs(I)/(ww*ww);valid=bs(W)==ww*ww;val=np.where(valid,sq,np.inf);yy,xx=np.unravel_index(val.argmin(),val.shape);minimum=float(np.sqrt(val[yy,xx]));wb=[int(xx),int(yy),int(xx+ww),int(yy+ww)]
n['water']={'definition':'PIL L on SHIPPED 2880x1800; Gaussian sigma2 plate px; RMS in 200x200 windows at every integer top-left without padding','mask':'G>1.10R and B>1.05R and G>35 and B>40; raft excluded; 100% window coverage; no texture filtering','scope_limitation':'Every fully colour-classified water window, not exhaustive semantic classification of white foam/shadows; minimum patch visually checked','qualifying_windows':int(valid.sum()),'min_rms':minimum,'min_bbox_plate':wb,'min_bbox_view':[q/2 for q in wb],'windows_below5':int(((sq<25)&valid).sum()),'windows_below2':int(((sq<4)&valid).sum()),'repairs':'none'}
n['gates']['water_all_windows_ge5']=status(minimum>=5);n['gates']['water_no_window_below2']=status(minimum>=2)
im.crop(wb).save(V/'water-min-window.png');Image.fromarray(water.astype('uint8')*255).save(V/'water-material-mask.png')
for label,src in [('new',view),('previous',Image.open(V/'previous-desktop.png').resize(VIEW,Image.Resampling.LANCZOS))]:
 h=hp(src.crop(BAND));n.setdefault('plank_frequency',{})[label+'_sigma2_view_rms']=float(np.sqrt(np.mean(h*h)))
n['plank_frequency'].update(window_view=BAND,count_observed=6,strand_noise_observed=False,threshold='Approximate 8.6; no tolerance specified; no invented PASS margin')
b=C.rgb(view);warm=(b[:,:,0]>b[:,:,1]*1.055)&(b[:,:,1]>b[:,:,2]*1.12)&C.rectmask(b.shape,[405,60,1010,440]);_,lab,st,_=cv2.connectedComponentsWithStats(warm.astype('uint8'));ix=1+np.argmax(st[1:,4]);x,y,w,h,_=st[ix];env=[int(x),int(y),int(x+w),int(y+h)]
n['raft_envelope']={'target_view':BAND,'observed_warm_envelope_view':env,'method':'warm-colour largest component restricted to expected raft neighbourhood','max_abs_delta_view_px':int(np.max(np.abs(np.array(env)-BAND)))};n['gates']['raft_exact_envelope']=status(env==BAND)
alpha=np.array(ov.getchannel('A'))/255;n['cannons']={}
for k,bb in GUNS.items():
 x,y,z,t=bb;n['cannons'][k]={'bbox_view':bb,'inside_x420_1000_y440_830':bool(x>=420 and z<=1000 and y>=440 and t<=830),'above_y440':bool(y<440),'visible_bbox_fraction_under_live_chrome':float((1-alpha[y:t,x:z]).mean()),'producer_observation':'platform joins continuous jetty/stone arm from fort, not floating pallet'}
n['gates']['all_four_cannons_in_lower_field']=status(all(q['inside_x420_1000_y440_830'] for q in n['cannons'].values()));n['gates']['none_above_y440']=status(all(not q['above_y440'] for q in n['cannons'].values()))
ts=tiles(gray,[420,835,1000,900]);vs=[q['std'] for q in ts];p=gray[835:900,420:1000];mm=cv2.integral(p);ss=cv2.integral(p*p);sz=32
def s32(i):return i[sz:,sz:]-i[:-sz,sz:]-i[sz:,:-sz]+i[:-sz,:-sz]
sl=np.sqrt(np.maximum(0,s32(ss)/1024-(s32(mm)/1024)**2))
n['money_strip']={'window_view':[420,835,1000,900],'tiles':len(ts),'max_tile_std':max(vs),'median_tile_std':float(np.median(vs)),'max_sliding32_std':float(sl.max()),'note':'Central region alone fails; whole-width includes side walls too'};n['gates']['money_strip_local_std_lt8']=status(sl.max()<8)
n['pick_clear']={'footprint_view':[655,700,765,805],'producer_observation':'left hull/sail intrudes into lower-left part, see pick-footprint.png','status':'FAIL'};n['gates']['pick_footprint_clear']='FAIL';view.crop((655,700,765,805)).save(V/'pick-footprint.png')
n['shipped_file']=desc(R/'backdrop/desktop.png');n['status']='FAIL';n['independent_art_judgement']='NOT RUN; producer measurements only';dump(V/'numbers.json',n);dump(V/'transforms.json',tr)
rv=np.array(view).copy();rv[ring&(contrast>=3)]=[70,225,80];rv[ring&(contrast<3)]=[250,60,65];Image.fromarray(rv).save(V/'gutter-ring.png')
di=view.copy();d=ImageDraw.Draw(di)
for t in n['density_lower']['tiles']:d.rectangle(t['bbox_view'],outline=(255,65,65) if t['std']<3 else (60,220,110),width=1)
for k,bb in GUNS.items():d.rectangle(bb,outline=(255,130,40),width=2);d.text((bb[0],bb[1]-12),k,fill='white')
di.save(V/'density-and-cannon-boxes.png');view.save(V/'desktop-shipped-preview.png')
m=json.loads((V/'previous-manifest.json').read_text());m['spend_usd']=round(m['spend_usd']+.30,2);m['generations']+=1
for i,e in enumerate(m['backdrop']):
 if e['key']=='desktop':m['backdrop'][i]={**desc(R/'backdrop/desktop.png'),'key':'desktop',**tr,'gate_status':'FAIL','native_source_dir':V.relative_to(R).as_posix()}
for i,e in enumerate(m.get('assembled',[])):
 if 'desktop' in e['file']:m['assembled'][i]={**desc(V/'desktop-live-composite.png'),'state':'idle','layer_order':'failed desktop candidate under fresh live chrome, existing opacity retained'}
m['composite_gates']['desktop']={'backdrop_only':n,'independent_art_gate':'NOT RUN'}
m['desktop_density_revision_20260919']={'status':'FAIL','scope':'desktop backdrop only, no repairs or relocations','cost_this_round_usd':.30,'cumulative_r3_usd':m['spend_usd'],'request_id':'01a0b9d2-e291-7500-a41f-1031a1a1e8be','model':'fal-ai/nano-banana-pro/edit','evidence_dir':V.relative_to(R).as_posix(),'previous_desktop':(V/'previous-desktop.png').relative_to(R).as_posix(),'phone_untouched':True,'residuals':['two guns above y440 and outside column; upper-left hidden by paytable, upper-right exposed','water RMS below2 without local repairs','money-strip texture >8 and hull enters PICK footprint','raft envelope up to2px off exact lock','opaque live board still darkens timber; asset gate not integrated proof','KEEP gun/base cuts incompatible with new backdrop; not changed or approved'],'reproduce':'python art/r3/cut_desktop_density.py','numeric_logic':'deterministic code, not AI classification','jev_scope':json.loads((V/'jev-intake-answer.json').read_text()),'keep_file_count':len(keep)};dump(R/'manifest.json',m)
mont=Image.new('RGB',(2880,2370),(18,23,30));d=ImageDraw.Draw(mont);f=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',27);ft=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',38)
def text(x,y,s,font=f):d.text((x,y),s,font=font,fill=(234,237,243))
text(24,14,'SWOOB KENO | DESKTOP DENSITY REVISION | FAIL | ONE GENERATION',ft);text(24,65,'$0.30 this round / $2.70 cumulative r3. Phone + boats/life/fx/gun/deck unchanged. No game writes.')
text(24,108,'SHIPPED CANDIDATE');text(1460,108,'FRESH LIVE CHROME: existing opacity');mont.paste(view,(0,150));mont.paste(comp,(1440,150))
text(24,1065,f"Band mean {n['raft']['mean']:.2f} / max {n['raft']['max']:.2f} / std {n['raft']['std']:.2f}; outer {n['outer']['mean']:.2f}: PASS")
text(24,1106,f"Density {n['density_lower']['median_tile_std']:.2f}: PASS; dead {n['density_lower']['dead_percent']:.2f}%: PASS; gutter >=3:1 {pct:.2f}%: PASS")
text(24,1147,f"Water min {minimum:.3f}: FAIL; 2 guns above y440: FAIL; money local max {sl.max():.2f}: FAIL; PICK intrusion: FAIL")
text(24,1188,'Below: green textured tiles / red dead tiles; orange gun boxes. Right: gutter green passes / red fails.')
mont.paste(di,(0,1240));mont.paste(Image.fromarray(rv),(1440,1240))
text(24,2160,'Raft target (417,84)-(1003,431); observed '+str(env)+'; up to2px drift: FAIL exact lock.')
text(24,2202,f"Six broad planks; sigma2 view RMS {n['plank_frequency']['new_sigma2_view_rms']:.2f} (previous {n['plank_frequency']['previous_sigma2_view_rms']:.2f}). No invented tolerance for ~8.6.")
text(24,2244,'Water = native output + crop/RGB multiply only. No blur repair, texture injection or reroll.')
text(24,2286,'Producer evidence, NOT independent art approval. Existing opaque board prevents integrated gutter contrast.')
mont.save(R/'qa_montage.png');mont.thumbnail((1800,1800));mont.save(V/'montage-preview.png')
assert all(sha(R/p)==h for p,h in keep.items());dump(V/'keep-check.json',{'files':len(keep),'changed':[],'phone_sha256':sha(R/'backdrop/phone.png')})
print(json.dumps({k:v for k,v in n.items() if k in ['raft','outer','pixels_over160_in_raft','gutter_ring','water','gates','plank_frequency','money_strip','raft_envelope']},indent=2))

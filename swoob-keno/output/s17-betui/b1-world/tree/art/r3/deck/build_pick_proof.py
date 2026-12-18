"""Executed by cut_pick_sprites.py with its arrays and paths in scope."""
native=Image.open(R/'backdrop/revision-20260919/d14/desktop-proof-native.png').convert('RGB')
small=np.array(native.resize((1440,804),Image.Resampling.LANCZOS));bg=Image.fromarray(np.pad(small,((48,48),(0,0),(0,0)),mode='reflect')).convert('RGBA')
g=json.loads((R/'live-rects.json').read_text())['viewports']['desktop-1440x900']
proof=bg.copy();overlay=Image.new('RGBA',bg.size);allcells=np.zeros((900,1440),bool)
font=ImageFont.truetype(FONT,22);picked={6,18,27}
for c in g['cells']:
 num=c['number'];xx=round(c['x']);yy=round(c['y']);cw=round(c['right'])-xx;ch=round(c['height']);allcells[yy:yy+ch,xx:xx+cw]=True
 im=Image.fromarray(lit if num in picked else idle).resize((cw,round(h*cw/352)),Image.Resampling.LANCZOS)
 ry=round(c['y']+c['height']-im.height-3);overlay.alpha_composite(im,(xx,ry))
 if num in picked:
  ship=Image.open(B/'pick_boat.png').resize((108,122),Image.Resampling.LANCZOS);sh=Image.open(B/'pick_boat_shadow.png').resize((108,122),Image.Resampling.LANCZOS)
  bx=round(c['x']+c['width']/2-54);by=ry+round(im.height*.32)-103
  overlay.alpha_composite(sh,(bx,by));overlay.alpha_composite(ship,(bx,by))
 draw=ImageDraw.Draw(overlay);ty=ry+im.height*.49
 draw.text((c['x']+c['width']/2,ty),str(num),font=font,anchor='mm',fill=tuple(cream.tolist())+(255,))
proof=Image.alpha_composite(bg,overlay).convert('RGB');proof.save(D/'composite-proof.png');overlay.save(W/'proof-overlay.png')
# Conservative colour proxy in the visually isolated old-raft region; not semantic segmentation.
ar=np.array(bg)[:,:,:3].astype(float);oldzone=np.zeros((900,1440),bool);oldzone[350:713,330:1110]=True
warm=(ar[:,:,0]>1.055*ar[:,:,1])&(ar[:,:,1]>1.12*ar[:,:,2]);old=oldzone&warm
coverage=np.array(overlay)[:,:,3]/255;left=old&(coverage<.95);gutters=left&~allcells
nums['composite']={'size':[1440,900],'viewport_source':'live-rects.json desktop-1440x900','backdrop_transform':'native2752x1536 ->1440x804 Lanczos, reflect48px top/bottom; same mapping as existing desktop-proof.png, NOT a repaired backdrop','picked_cells':sorted(picked),'raft_reuse_count':40,'rotated_or_mirrored_instances':0,'old_raft_proxy_method':'Warm R>1.055G and G>1.12B in viewed raft-only XYXY[330,350,1110,713]; leftover if new overlay alpha<0.95. Proxy includes rope/numeral; no water reflections claimed. Pixel frame1440x900.','old_raft_proxy_pixels':int(old.sum()),'old_raft_pixels_left_visible_proxy':int(left.sum()),'between_cell_sliver_pixels_proxy':int(gutters.sum()),'between_cell_sliver_area_alpha_weighted':float(((1-coverage)*gutters).sum()),'sliver_gate_pass':bool(gutters.sum()==0)}
maskvis=np.array(proof);maskvis[left]=[240,30,170];maskvis[gutters]=[255,255,0];Image.fromarray(maskvis).save(D/'sliver-proof.png')
def checker(size):
 yy,xx=np.mgrid[:size[1],:size[0]];a=np.where(((xx//16+yy//16)%2)[:,:,None],np.array([58,64,69]),np.array([83,89,94]));return Image.fromarray(a.astype(np.uint8)).convert('RGBA')
mont=Image.new('RGB',(1200,830),'#182027');md=ImageDraw.Draw(mont);ft=ImageFont.truetype(FONT,18)
items=[('d14 raft reference',Image.open(W/'raft-reference.png')),('Corrected generated raft',Image.open(W/'raft-raw.png')),('IDLE keyed / graded',Image.open(D/'raft_cell.png')),('LIT same alpha',Image.open(D/'raft_cell_lit.png')),('d14 pick boat reference',Image.open(W/'boat-reference.png')),('Generated boat',Image.open(W/'boat-raw.png')),('Keyed / cloth darkened',Image.open(B/'pick_boat.png')),('Contact shadow only',Image.open(B/'pick_boat_shadow.png'))]
for i,(label,im) in enumerate(items):
 xx=(i%4)*300;yy=(i//4)*310;md.text((xx+10,yy+8),label,font=ft,fill='white');tile=checker((280,260));im=im.convert('RGBA');im.thumbnail((270,250));tile.alpha_composite(im,((280-im.width)//2,(260-im.height)//2));mont.paste(tile.convert('RGB'),(xx+10,yy+38))
md.text((16,636),'NATIVE DISPLAY SCALE: 88px cells, unchanged orientation; hull ~70px',font=ft,fill='white')
for j,n in enumerate([5,6,18,27]):
 c=g['cells'][n-1];xx=round(c['x']);yy=round(c['y']);tile=proof.crop((xx,yy,round(c['right']),round(c['bottom'])));mont.paste(tile,(20+j*120,674))
md.text((540,674),'Magenta = visible old-raft proxy; yellow = between-cell slivers.',font=ImageFont.truetype(FONT,15),fill='white')
md.text((540,701),'Static proof only; no game CSS/JS or live DOM changed.',font=ImageFont.truetype(FONT,15),fill='white')
# Complete boat at actual deployment scale, not clipped to cell bounds.
actual=checker((120,122));actual.alpha_composite(Image.open(B/'pick_boat.png').resize((108,122),Image.Resampling.LANCZOS),(6,0))
mont.paste(actual.convert('RGB'),(540,708))
md.text((675,737),'Complete boat at 1/4 source scale; hull ~70px.',font=ImageFont.truetype(FONT,14),fill='white')
mont.save(D/'qa_montage.png')
nums['raft']['numeral_idle_pass']=nums['raft']['idle_numeral_contrast_min']>=4.5
nums['raft']['numeral_lit_pass']=nums['raft']['lit_numeral_contrast_min']>=4.5
nums['raft']['state_boundary_pass']=nums['raft']['idle_lit_boundary_contrast_min']>=3
(D/'pick-sprite-numbers.json').write_text(json.dumps(nums,indent=2),encoding='utf-8')
print(json.dumps(nums,indent=2))

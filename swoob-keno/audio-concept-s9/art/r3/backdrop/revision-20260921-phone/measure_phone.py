from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
from scipy.ndimage import gaussian_filter,binary_dilation
import json,sys
ROOT=Path(__file__).resolve().parents[4]
OUT=Path(__file__).resolve().parent
RECTS=json.loads((ROOT/'art/r3/live-rects.json').read_text())['viewports']
def cover(im,w,h):
 s=max(w/im.width,h/im.height);nw,nh=round(im.width*s),round(im.height*s)
 resized=im.resize((nw,nh),Image.Resampling.LANCZOS)
 return resized.crop(((nw-w)//2,(nh-h)//2,(nw-w)//2+w,(nh-h)//2+h))
def arrays(im):
 a=np.array(im.convert('RGB')).astype(float);L=a@np.array([.2126,.7152,.0722]);r,g,b=a.transpose(2,0,1);s=(a.max(2)-a.min(2))/np.maximum(a.max(2),1)
 proxy=((r>g+8)&(g>b+8))|(L<65)|(s<.12)
 water=(g-r>15)&(b-r>15)&(L>85)
 return a,L,proxy,water

def measure(file):
 im=Image.open(file).convert('RGB');a,L,proxy,water=arrays(im)
 result={'file':str(file),'size':list(im.size),'luminance_definition':'BT.709 gamma-encoded RGB luma, 0..255','pixel_frame':'CSS viewport pixels after center cover-fit; whole plate native pixels','proxy_definition':'(R>G+8 and G>B+8) OR L<65 OR HSV S<0.12; proxy is not object segmentation','aspect':im.width/im.height,'aspect_relative_error_pct':abs(im.width/im.height/(412/915)-1)*100,'near_black_pct':float((L<22).mean()*100),'phones':{}}
 result['gates']={'aspect':result['aspect_relative_error_pct']<=2,'near_black':result['near_black_pct']<=12}
 for name,data in RECTS.items():
  if not ('pixel7' in name or 'iphone14pro' in name):continue
  w,h=data['viewport']['width'],data['viewport']['height'];v=cover(im,w,h);a,L,proxy,water=arrays(v);b=data['board'];x,y,x2,y2=[round(b[t]) for t in ['x','y','right','bottom']];mask=np.zeros((h,w),bool);mask[y:y2,x:x2]=True
  ring=binary_dilation(mask,iterations=24)&~mask&water
  hp=np.abs(L-gaussian_filter(L,1.2));inside=float(hp[mask].mean());outside=float(hp[ring].mean());ratio=inside/outside
  px1,px2=(63,349) if w==412 else (58,332);topL=L[5:41,px1:px2];topW=water[5:41,px1:px2]
  q={'board':b,'board_area_css':int(mask.sum()),'wood_ui_proxy_pixels':int((proxy&mask).sum()),'board_nonwater_proxy_pixels':int((~water&mask).sum()),'board_water_luma_mean':float(L[mask].mean()),'water_classified_fraction':float(water[mask].mean()),'top_band_luma_std':float(topL.std()),'top_band_scenery_proxy_pct':float((~topW).mean()*100),'highpass_inside':inside,'highpass_surrounding_water':outside,'highpass_ratio':ratio,'surrounding_water_samples':int(ring.sum())}
  q['gates']={'wood_ui_proxy':q['wood_ui_proxy_pixels']<500,'board_water_luma':150<=q['board_water_luma_mean']<=190,'top_band_structure_proxy':q['top_band_luma_std']>=8 and q['top_band_scenery_proxy_pct']>=10,'seam_patch':.67<=ratio<=1.5,'board_water_coverage_proxy':q['water_classified_fraction']>=.99}
  result['phones'][name]=q
  v.save(OUT/(Path(file).stem+'-'+name+'-plate.png'))
 result['all_numeric_gates_pass']=all(result['gates'].values()) and all(all(v['gates'].values()) for v in result['phones'].values())
 out=OUT/(Path(file).stem+'-numbers.json');out.write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2));return result
if __name__=='__main__':measure(Path(sys.argv[1]))

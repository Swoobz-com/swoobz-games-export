"""field = per-component polynomial fitted on the ANNULUS of clean body around each hole
   (interpolation, not extrapolation) + harmonic residual for the exact seam."""
import numpy as np, sys, json
from PIL import Image, ImageFilter
from scipy import ndimage
from skimage.color import rgb2lab, lab2rgb

def build(deg, ringw, save=None):
    ba = np.asarray(Image.open('parts/body.png').convert('RGBA')); H, W = ba.shape[:2]
    lab = rgb2lab(ba[..., :3].astype(np.float64)/255.); L,A,B = lab[...,0],lab[...,1],lab[...,2]
    Cc = np.hypot(A,B); op = ba[...,3] > 250
    ed = ndimage.distance_transform_edt(op); interior = op & (ed > 30); spec = L > 80
    b0 = interior & ~spec; med = np.median(Cc[b0]); mad = np.median(np.abs(Cc[b0]-med))
    clean = b0 & (np.abs(Cc-med) < 3.5*max(mad,1e-6))
    yy, xx = np.mgrid[0:H,0:W].astype(float)
    COMP = [('eye-L',302.5,204.,126.,124.), ('eye-R',565.,204.,118.,124.), ('mouth',436.5,377.,62.,66.)]
    comps = {n: ((((xx-cx)/rx)**2+((yy-cy)/ry)**2) <= 1.) & interior for n,cx,cy,rx,ry in COMP}
    mask = np.zeros((H,W),bool)
    for m in comps.values(): mask |= m
    def design(x,y,d):
        T=[np.ones_like(x)]
        for dd in range(1,d+1):
            for i in range(dd+1): T.append(x**(dd-i)*y**i)
        return np.stack(T,-1)
    out = lab.copy()
    for n,cx,cy,rx,ry in COMP:
        m = comps[n]
        ring = ndimage.binary_dilation(m, iterations=ringw) & ~m & clean & ~mask
        sx = (xx-cx)/rx; sy = (yy-cy)/ry
        i = np.where(ring); Xr = design(sx[i], sy[i], deg); Xa = design(sx, sy, deg)
        ys,xs = np.where(m); y0,y1,x0,x1 = ys.min()-25, ys.max()+26, xs.min()-25, xs.max()+26
        mm = m[y0:y1, x0:x1]
        for k, ch in enumerate((L,A,B)):
            c,*_ = np.linalg.lstsq(Xr, ch[i], rcond=None)
            field = Xa @ c
            r = ch - field; r[m] = 0.0
            u = r[y0:y1, x0:x1].copy()
            for _ in range(3000):
                s = np.zeros_like(u); s[1:-1,1:-1]=(u[:-2,1:-1]+u[2:,1:-1]+u[1:-1,:-2]+u[1:-1,2:])/4.
                u = np.where(mm, s, u)
            rr = r.copy(); rr[y0:y1,x0:x1] = u
            out[...,k] = np.where(m, field+rr, out[...,k])
    fill = np.clip(lab2rgb(out),0,1)*255.
    soft = np.asarray(Image.fromarray((mask*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))).astype(float)/255.
    soft *= mask
    o = ba.astype(float).copy()
    for k in range(3): o[...,k] = ba[...,k]*(1-soft)+fill[...,k]*soft
    o[...,3] = ba[...,3]
    img = Image.fromarray(np.clip(o,0,255).astype(np.uint8),'RGBA')
    if save: img.save(save)
    return img, mask

if __name__ == '__main__':
    from PIL import ImageDraw, ImageFont
    outs = []
    for deg, rw in ((2,30),(3,30),(2,55),(3,55)):
        img, mask = build(deg, rw)
        bg = Image.new('RGBA', img.size, (128,128,128,255)); bg.alpha_composite(img)
        outs.append((f'deg{deg} ring{rw}', bg.convert('RGB').crop((120,30,760,500)).resize((320,235))))
        img.save(f'_inpaint/cand-deg{deg}-ring{rw}.png')
    sheet = Image.new('RGB',(320*4+50,255),(238,238,242)); d=ImageDraw.Draw(sheet)
    try: F=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',13)
    except Exception: F=ImageFont.load_default()
    for i,(nm,im) in enumerate(outs):
        sheet.paste(im,(i*(320+12)+6,18)); d.text((i*(320+12)+6,2),nm,fill=(20,20,26),font=F)
    sheet.save('_inpaint/_cands.png'); print('candidates written')

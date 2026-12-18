"""plateotty plates-v2 (2026-09-24): CYAN full-eye plates, lid, pupil, and the body skirt under the hem.
Procedural ($0): colours are sampled from the approved S46 matte-v2 plates (never modified; read from the poseboards copy,
which is byte-identical to output/spine-s46/cyan/images-matte-v2).
Writes plates-v2/cyan/images/*.png and plates-v2/cyan/cyan-plates-v2.json (attachments, the two bone moves, clip polygons,
the new slots). Re-run: python cyan_plates.py  (needs TMP/rsk renders from jobsk.json for the skirt)."""
import json, os, math, numpy as np
from scipy import ndimage as ndi
from plib import *

OUT = os.path.join(V2, 'cyan', 'images'); os.makedirs(OUT, exist_ok=True)
SRC = os.path.join(CE, 'poseboards', 'cyan', 'images')
K = 9.61            # texels per rig unit (the S46 eye plate: 211 px / 21.954)
SUP = 4             # supersampling for anti-aliasing

# ---- geometry (rig units, eye-bone space, y up). 1 rig unit = 0.5 game px ------------------------------------------
A_W, B_W = 10.0, 8.8      # white ellipse semi-axes (5.0 x 4.4 game px); outer width 10.9 game px = the S46 width
T_RING = 0.9              # dark ring width (0.45 game px; the S46 ring measures 0.44-0.6)
DROP = 1.4                # the eye's lower edge sits 1.4 rig (0.7 game px) below the S46 lower edge
OLD_BOT = -7.44           # S46 eye plate lower edge (14.879 / 2)
CY = OLD_BOT - DROP + T_RING + B_W          # white centre y = 1.66
R_P = 3.0                 # pupil radius (1.5 game px)
SIDE_SX = 0.93            # side skin: eye, lid and clip foreshortened in x (the forward eye crossed the dome edge)
LID_BONE_Y = CY + B_W + T_RING * 0.5        # lid hinge at the ring's mid-line on top: 11.71 (S46: 7.543)
PAD = 0.4

# ---- colours sampled from the S46 plates (medians, see sample() below) ---------------------------------------------------
def sample():
    e = load_rgba(os.path.join(SRC, 'eye-L.png')); rgb = e[..., :3]; a = e[..., 3]
    Lm = rgb.mean(-1); sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(rgb.max(-1), 1)
    white = (a > 250) & (Lm > 170) & (sat < 0.25); ring = (a > 250) & (Lm < 110)
    p = load_rgba(os.path.join(SRC, 'pupil-L.png')); pa = p[..., 3] > 250
    l = load_rgba(os.path.join(SRC, 'eyelid-L.png')); la = l[..., 3] > 250; lL = l[..., :3].mean(-1)
    return dict(white=np.median(rgb[white], 0), white_hi=np.percentile(rgb[white], 90, axis=0), ring=np.median(rgb[ring], 0),
                ring_dark=np.percentile(rgb[ring], 25, axis=0),
                pupil_top=np.median(p[5:15, :, :3][pa[5:15]], 0), pupil_bot=np.median(p[-15:-5, :, :3][pa[-15:-5]], 0),
                lid=np.median(l[..., :3][la & (lL > 80)], 0), lash=np.median(l[..., :3][la & (lL < 60)], 0))

def grid(w_rig, h_rig, cx_rig, cy_rig):
    """texel-centre coordinates (rig units, y up) for a plate of w x h rig units centred at (cx, cy), supersampled"""
    W = int(round(w_rig * K)); H = int(round(h_rig * K))
    xs = (np.arange(W * SUP) + 0.5) / (SUP * K) - w_rig / 2 + cx_rig
    ys = cy_rig + h_rig / 2 - (np.arange(H * SUP) + 0.5) / (SUP * K)
    X, Y = np.meshgrid(xs, ys)
    return X, Y, W, H

def ell_sd(X, Y, a, b, cx=0.0, cy=0.0):
    """approximate signed distance to an ellipse (rig units, <0 inside), first-order: (r-1)/|grad r|"""
    u = (X - cx) / a; v = (Y - cy) / b; r = np.sqrt(u * u + v * v) + 1e-9
    g = np.sqrt((u / a) ** 2 + (v / b) ** 2) / r
    return (r - 1) / np.maximum(g, 1e-9)

def down(rgb, a):
    """supersampled straight rgb + coverage -> texel RGBA (premultiplied box)"""
    H, W = a.shape[0] // SUP, a.shape[1] // SUP
    pm = (rgb * a[..., None]).reshape(H, SUP, W, SUP, 3).mean((1, 3)); A = a.reshape(H, SUP, W, SUP).mean((1, 3))
    out = np.zeros((H, W, 4)); out[..., 3] = A * 255
    nz = A > 1e-6; out[..., :3][nz] = pm[nz] / A[nz][:, None]
    return out

def bleed(rgba):
    """transparent texels take the nearest opaque colour (no key/black halo under bilinear filtering)"""
    a = rgba[..., 3]; m = a > 0
    if m.all(): return rgba
    idx = ndi.distance_transform_edt(~m, return_distances=False, return_indices=True)
    out = rgba.copy(); out[..., :3] = rgba[..., :3][idx[0], idx[1]]; return out

def cov(sd):   # coverage from a signed distance (rig units) at the supersample footprint
    return np.clip(0.5 - sd * K * SUP, 0, 1)

def make_eye(C, mirror=False):
    w = 2 * (A_W + T_RING + PAD); h = 2 * (B_W + T_RING + PAD)
    X, Y, W, H = grid(w, h, 0.0, CY)
    sd_out = ell_sd(X, Y, A_W + T_RING, B_W + T_RING, 0, CY); sd_in = ell_sd(X, Y, A_W, B_W, 0, CY)
    a = cov(sd_out); inner = cov(sd_in)
    yn = (Y - CY) / B_W                                           # -1 bottom .. +1 top of the white
    # white: the S46 median white, a cool shade under the brow over the top third, a soft 0.6-rig inner shade at the ring
    top = np.clip((yn - 0.25) / 0.75, 0, 1) ** 1.5
    shade = np.array([208.0, 219.0, 231.0])
    wrgb = C['white'][None, None] * (1 - top[..., None] * 0.9) + shade[None, None] * (top[..., None] * 0.9)
    rim = np.clip(1 + sd_in / 0.8, 0, 1)                          # 1 at the ring edge -> 0 at 0.8 rig inside
    wrgb = wrgb * (1 - 0.07 * rim[..., None])
    # ring: the S46 ring colour, a touch darker on top (same light as the white's shade)
    rrgb = C['ring'][None, None] * (1 - 0.5 * np.clip(yn, 0, 1)[..., None]) + C['ring_dark'][None, None] * (0.5 * np.clip(yn, 0, 1)[..., None])
    rgb = rrgb * (1 - inner[..., None]) + wrgb * inner[..., None]
    out = bleed(down(rgb, a))
    if mirror: out = out[:, ::-1]
    return out, dict(x=0.0, y=round(CY, 4), width=round(W / K, 3), height=round(H / K, 3))

def make_pupil(C):
    w = 2 * (R_P + PAD)
    X, Y, W, H = grid(w, w, 0, 0)
    sd = np.sqrt(X * X + Y * Y) - R_P; a = cov(sd)
    t = np.clip((Y + R_P) / (2 * R_P), 0, 1)[..., None]            # 0 bottom .. 1 top
    rgb = C['pupil_bot'][None, None] * (1 - t) + C['pupil_top'][None, None] * t
    # catchlights (upper-left, the scene's key light; not mirrored between the eyes)
    for (cx, cy, r, s) in [(-0.36 * R_P, 0.36 * R_P, 0.30 * R_P, 1.0), (0.30 * R_P, -0.36 * R_P, 0.12 * R_P, 0.75)]:
        c = cov(np.sqrt((X - cx) ** 2 + (Y - cy) ** 2) - r)[..., None] * s
        rgb = rgb * (1 - c) + np.array([250.0, 252.0, 255.0]) * c
    out = bleed(down(rgb, a))
    return out, dict(x=0.0, y=0.0, width=round(W / K, 3), height=round(H / K, 3))

def make_lid(C, lidcol):
    # lid plate in LID-BONE space (hinge at y=0 = the ring's top mid-line); it hangs down over the white.
    a_l = (A_W + T_RING) * 1.12                                   # wider than the clip x 1.06 (eye-bone scale keys)
    top = T_RING * 0.5 + PAD; bot = -(2 * B_W + T_RING * 0.5 + 0.35)   # at scaleY 1 the lash line lands on the lower ring
    sag = 3.0                                                     # the lash line dips 1.5 game px at the centre
    w = 2 * (a_l + PAD); h = top - bot + PAD
    X, Y, W, H = grid(w, h, 0.0, (top + bot - PAD) / 2)
    edge = bot + sag * np.clip(X / a_l, -1, 1) ** 2               # lower edge: lowest in the middle
    sd = np.maximum(edge - Y, np.maximum(Y - top, np.abs(X) - a_l))
    a = cov(sd)
    d_up = Y - edge                                               # distance above the lower edge (rig)
    # lid skin: the face teal sampled around the eyes, lighter toward the hinge; lash line 1.0 rig in the S46 lash colour
    tt = np.clip((Y - edge) / (top - bot), 0, 1)[..., None]
    rgb = lidcol[None, None] * (0.86 + 0.14 * tt)
    lash = np.clip(1.0 - d_up / 1.0, 0, 1)[..., None]
    rgb = rgb * (1 - lash) + C['lash'][None, None] * lash
    # a soft contact shadow BELOW the lash (alpha < 0.5, so it never counts as lid coverage)
    Xs, Ys = X, Y
    shadow = np.clip(1 - (edge - Ys) / 1.4, 0, 1) * (Ys < edge) * (np.abs(Xs) < a_l) * 0.28
    a_tot = np.maximum(a, shadow)
    rgb = np.where((a >= shadow)[..., None], rgb, np.array(C['ring'])[None, None] * 0.6)
    out = bleed(down(rgb, a_tot))
    yc = (top + bot - PAD) / 2
    return out, dict(x=0.0, y=round(yc, 4), width=round(W / K, 3), height=round(H / K, 3))

def clip_polygon(n=64, sx=1.0, dx=0.0):
    """lid clip = the white ellipse grown by half the ring, eye-bone space, counter-clockwise"""
    th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    xs = dx + sx * (A_W + T_RING * 0.55) * np.cos(th); ys = CY + (B_W + T_RING * 0.55) * np.sin(th)
    return [round(float(v), 3) for p in zip(xs, ys) for v in p]

def face_teal():
    r = Render(os.path.join(TMP, 'r0'), 'setup_F')
    body = r.slots('^body$') & ~r.slots('^(eye|pupil|mouth|highlight)'); ys, xs = np.nonzero(r.slots('^eye-L$'))
    band = np.zeros_like(body); y0 = ys.min(); band[max(0, y0 - int(3 * r.SS)):y0, xs.min():xs.max()] = True
    m = body & band & (r.rgba[..., 3] > 250)
    return np.median(r.rgba[..., :3][m], 0)

def make_skirt(lift_game=3.0):
    """body skirt: the hem's own rendered look, raised by lift_game px, kept strictly inside the hem's opaque interior
    (eroded 8 texels; body 15) or the opaque body above the cut, so the rest pose is unchanged; drawn UNDER body and hem."""
    h = Render(os.path.join(TMP, 'rsk'), 'hem_front'); b = Render(os.path.join(TMP, 'rsk'), 'body_front')
    U = h.U; sh = int(round(lift_game * 2 * U))                    # game px -> rig units (x2) -> texels
    ha = h.rgba[..., 3]; ba = b.rgba[..., 3]
    hop = ndi.binary_erosion(ha >= 254.5, iterations=8); bop = ndi.binary_erosion(ba >= 254.5, iterations=15)
    raised = np.zeros_like(h.rgba); raised[:-sh] = h.rgba[sh:]     # image rows move UP by sh
    ys_b = np.nonzero((ba > 128).any(1))[0]; cut = ys_b.max()      # the body's bottom row (the flat cut)
    keep = hop | (bop & (np.arange(ha.shape[0])[:, None] > cut - int(4 * U)))
    sk = raised.copy(); sk[..., 3] = np.where(keep, raised[..., 3], 0)
    sk[: cut - int(4 * U)] = 0                                    # nothing more than 4 rig units above the cut
    ys, xs = np.nonzero(sk[..., 3] > 0)
    y0, y1, x0, x1 = ys.min() - 2, ys.max() + 3, xs.min() - 2, xs.max() + 3
    crop = bleed(sk[y0:y1, x0:x1])
    # region centre in world rig units -> wave-root space (identity rotation/scale at setup)
    cxw = ((x0 + x1) / 2 - h.RX) / U; cyw = (h.RY - (y0 + y1) / 2) / U
    wr = h.bones['wave-root']
    att = dict(x=round(cxw - wr[0], 4), y=round(cyw - wr[1], 4), width=round((x1 - x0) / U, 3), height=round((y1 - y0) / U, 3))
    hidden = (sk[..., 3] > 0) & ~(ha >= 254.5) & ~(ba >= 254.5)
    return crop, att, dict(texels_per_rig=U, raise_game_px=lift_game, rest_exposed_texels=int(hidden.sum()), cut_row=int(cut))

if __name__ == '__main__':
    C = sample(); lidcol = face_teal()
    eL, eatt = make_eye(C); eR, _ = make_eye(C, mirror=True)
    pL, patt = make_pupil(C)
    lL, latt = make_lid(C, lidcol); lR = lL[:, ::-1]
    sk, skatt, skinfo = make_skirt(3.0)
    for n, im in [('eye-L', eL), ('eye-R', eR), ('pupil-L', pL), ('pupil-R', pL), ('eyelid-L', lL), ('eyelid-R', lR), ('body-skirt', sk)]:
        save_rgba(im, os.path.join(OUT, n + '.png'))
    poly = clip_polygon(); polyS = clip_polygon(sx=SIDE_SX, dx=3.5)
    spec = {
        'made_by': 'plateotty 2026-09-24 plates-v2 (tools/cyan_plates.py, procedural, $0)',
        'rig': 'S46 cyan (output/spine-s46/cyan/cyan.json, never modified); units = rig units (1 rig unit = 0.5 game px at the s41 board scale)',
        'colours_sampled_from_S46': {k: [round(float(x), 1) for x in v] for k, v in C.items()} | {'lid_face_teal': [round(float(x), 1) for x in lidcol]},
        'geometry': dict(white_semi_axes=[A_W, B_W], ring=T_RING, white_centre_y_eye_space=round(CY, 3), pupil_radius=R_P,
                         eye_outer_size_game_px=[round(2 * (A_W + T_RING) / 2, 2), round(2 * (B_W + T_RING) / 2, 2)], s46_eye_outer_size_game_px=[10.98, 7.44],
                         eye_lower_edge_moved_game_px=-DROP / 2, eye_bone_positions='UNCHANGED (eye-L -13.474, eye-R 12.694 in face space)'),
        'attachments': {
            'eye-L': {'slot': 'eye-L', 'bone': 'eye-L', 'type': 'region', 'path': 'eye-L', **eatt, 'skins': {'front': {}, 'side': {'x': 3.5, 'scaleX': SIDE_SX}}},
            'eye-R': {'slot': 'eye-R', 'bone': 'eye-R', 'type': 'region', 'path': 'eye-R', **eatt, 'skins': {'front': {}, 'side': {'x': 3.5, 'scaleX': SIDE_SX}}},
            'pupil-L': {'slot': 'pupil-L', 'bone': 'pupil-L', 'type': 'region', 'path': 'pupil-L', **patt, 'skins': {'front': {}, 'side': {'x': 6.0}}},
            'pupil-R': {'slot': 'pupil-R', 'bone': 'pupil-R', 'type': 'region', 'path': 'pupil-R', **patt, 'skins': {'front': {}, 'side': {'x': 6.0}}},
            'eyelid-L': {'slot': 'eyelid-L', 'bone': 'lid-L', 'type': 'region', 'path': 'eyelid-L', **latt, 'skins': {'front': {}, 'side': {'x': 3.5, 'scaleX': SIDE_SX}}},
            'eyelid-R': {'slot': 'eyelid-R', 'bone': 'lid-R', 'type': 'region', 'path': 'eyelid-R', **latt, 'skins': {'front': {}, 'side': {'x': 3.5, 'scaleX': SIDE_SX}}},
            'body-skirt': {'slot': 'body-skirt', 'bone': 'wave-root', 'type': 'region', 'path': 'body-skirt', **skatt, 'skins': {'front': {}, 'side': {}, 'back': {}}},
        },
        'rig_changes_required': {
            'bones': [{'name': 'lid-L', 'set': {'y': round(LID_BONE_Y, 3)}, 'was': {'y': 7.543}}, {'name': 'lid-R', 'set': {'y': round(LID_BONE_Y, 3)}, 'was': {'y': 7.543}}],
            'why_bones': 'the lid scales from its bone (scaleY 0 = open, 1 = closed); the hinge must sit on the new, taller eye top or a half-closed lid floats inside the white. Every S46 lid key keeps its meaning (0.5 = half closed).',
            'new_slots_in_draw_order': [
                {'name': 'body-skirt', 'bone': 'wave-root', 'attachment': 'body-skirt', 'before': 'body', 'why': 'under the body AND the hem; hidden at rest (0 texels exposed); shows the hem\'s own rim 3 game px up once the hem lifts past 3 px, so a hem that tucks never leaves a flat edge'},
                {'name': 'lidclip-L', 'bone': 'eye-L', 'attachment': 'lidclip-L', 'before': 'eyelid-L'},
                {'name': 'lidclip-R', 'bone': 'eye-R', 'attachment': 'lidclip-R', 'before': 'eyelid-R'}],
            'clipping_attachments': {
                'lidclip-L': {'type': 'clipping', 'end': 'eyelid-L', 'vertexCount': len(poly) // 2, 'vertices': poly, 'skins': {'front': {}, 'side': {'vertices': polyS}}},
                'lidclip-R': {'type': 'clipping', 'end': 'eyelid-R', 'vertexCount': len(poly) // 2, 'vertices': poly, 'skins': {'front': {}, 'side': {'vertices': polyS}}}},
            'why_clip': 'a lid scaled from the top of an ellipse always overhangs the ellipse at the sides; the clip (the white + half the ring, on the eye bone so it follows eye scale keys) keeps the ring and the face untouched at every lid value',
            'no_other_change': 'body mesh, hem mesh, all deform timelines, all bone keys unchanged; the body mesh is NOT re-cut because its S46 deform timelines are keyed per vertex'},
        'skirt': skinfo,
        'pupil_travel_budget': 'every keyed pupil position in poseboards/cyan/cyan-poses.json (front x -5.2..5.2, y -3.2..3.3; side x+2.5) keeps the disc inside the white; see GATES.md for the margin',
    }
    json.dump(spec, open(os.path.join(V2, 'cyan', 'cyan-plates-v2.json'), 'w'), indent=1)
    print(json.dumps({k: v for k, v in spec['attachments'].items()}, indent=0)[:1500]); print(skinfo)

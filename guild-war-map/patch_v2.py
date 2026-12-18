"""Derive render2.py (fast + flashy cut) from render.py."""
s = open("render.py").read()


def rep(a, b):
    global s
    assert a in s, a[:60]
    s = s.replace(a, b)


rep('OUT = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else "GUILD-WAR-MAP-visual.mp4"',
    'OUT = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else "GUILD-WAR-MAP-v2-visual.mp4"\nBAR = 132  # cinematic letterbox')
rep('''    ("MOONCAT|BETS",        (470, 600), 3.5),
    ("ROBIN|BOOKIES",       (640, 445), 6.0),
    ("WHITE|LOTUS",         (720, 252), 8.5),
    ("NS|BROOKLYN",         (1180, 350), 11.0),
    ("MIKE|CANT|MISS",      (930, 590), 13.5),
    ("SUITED|APES|SOCIETY", (300, 335), 16.0),''',
    '''    ("MOONCAT|BETS",        (470, 600), 2.6),
    ("ROBIN|BOOKIES",       (640, 445), 4.0),
    ("WHITE|LOTUS",         (720, 252), 5.4),
    ("NS|BROOKLYN",         (1180, 350), 6.8),
    ("MIKE|CANT|MISS",      (930, 590), 8.2),
    ("SUITED|APES|SOCIETY", (300, 335), 9.6),''')
rep('''BIG_RING_T = 17.6
MAP_END = 22.6        # fade to black finished at CARD_T
CARD_T = 23.0
CARD_LINES = [("WHICH GUILD", 23.4), ("WILL CONQUER", 24.4), ("THE WORLD?", 25.4)]
TOTAL = 31.0''',
    '''BIG_RING_T = 10.9
DROP_DUR = 0.36
# flash cuts: (t_start, guild index) 0.36 s each, zoom 2.4 on that banner
CUTS = [(13.2, 2), (13.56, 3), (13.92, 4), (14.28, 0), (14.64, 1), (15.0, 5)]
MAP_END = 15.36        # hard cut to the card
CARD_T = 15.4
CARD_LINES = [("WHICH GUILD", 15.55), ("WILL CONQUER", 16.1), ("THE WORLD?", 16.65)]
NAMES_T = 17.6
TOTAL = 21.5''')
rep('''    (0.0, 672, 384, 1.00),
    (3.5, 500, 540, 1.55),
    (6.0, 650, 420, 1.55),
    (8.5, 760, 250, 1.55),
    (11.0, 1100, 340, 1.55),
    (13.5, 930, 540, 1.55),
    (16.0, 330, 330, 1.55),
    (20.5, 672, 384, 1.00),
    (23.0, 672, 384, 1.00),''',
    '''    (0.0, 672, 384, 1.00),
    (2.6, 500, 540, 1.7),
    (4.0, 650, 420, 1.7),
    (5.4, 760, 250, 1.7),
    (6.8, 1100, 340, 1.7),
    (8.2, 930, 540, 1.7),
    (9.6, 330, 330, 1.7),
    (10.8, 400, 250, 1.35),
    (13.2, 672, 384, 1.00),
    (16.0, 672, 384, 1.00),''')
rep("        t0 = T - 0.6\n", "        t0 = T - DROP_DUR\n")
rep("            p = (t - t0) / 0.6\n            q = p * p\n            scale = 1 + 1.3 * (1 - q)\n            yoff = -1100 * (1 - q)\n            alpha = min(1, p * 2.5)\n            rot = -6 * (1 - q)",
    "            p = (t - t0) / DROP_DUR\n            q = p * p * p\n            scale = 1 + 1.8 * (1 - q)\n            yoff = -1400 * (1 - q)\n            alpha = min(1, p * 4)\n            rot = -9 * (1 - q)")
rep("        if 0 <= t - T < 0.5:\n            shk = max(shk, 16 * (1 - (t - T) / 0.5) ** 2)",
    "        if 0 <= t - T < 0.45:\n            shk = max(shk, 30 * (1 - (t - T) / 0.45) ** 2)")
rep("    if 0 <= t - BIG_RING_T < 0.6:\n        shk = max(shk, 22 * (1 - (t - BIG_RING_T) / 0.6) ** 2)",
    "    if 0 <= t - BIG_RING_T < 0.6:\n        shk = max(shk, 34 * (1 - (t - BIG_RING_T) / 0.6) ** 2)\n"
    "    punch = 0.0\n    for _, _, T in GUILDS:\n        if 0 <= t - T < 0.35:\n            punch = max(punch, 0.12 * (1 - (t - T) / 0.35) ** 2)\n"
    "    cam = (cam[0], cam[1], cam[2] * (1 + punch))\n"
    "    for c0, gi in CUTS:\n        if c0 <= t < c0 + 0.36:\n            px, py = GUILDS[gi][1]\n            u = (t - c0) / 0.36\n"
    "            cam = (px + 10, py - 70, 2.4 + 0.25 * u)\n            shk = max(shk, 10)")
rep("        if t >= T:\n            u = t - T\n            splat(",
    "        if t < T:\n            u = (T - t) / DROP_DUR\n"
    "            ring(src, sx, sy, 90 * s / 1.43 * (0.4 + u * 2.2), 4, 0.9 * (1 - u), (255, 60, 60))\n"
    "            ring(src, sx, sy, 90 * s / 1.43 * (0.4 + u * 2.2) * 0.6, 3, 0.7 * (1 - u), (255, 60, 60))\n"
    "        if t >= T:\n            u = t - T\n            burst(src, sx, sy, 420 * s / 1.43 * min(1, u / 0.35), max(0, 1 - u / 0.45))\n            splat(")
rep("            ring(src, sx, sy, 260 * s / 1.43 * (u / 0.7), 7 * (1 - u / 0.7) + 1, max(0, 1 - u / 0.7))",
    "            ring(src, sx, sy, 420 * s / 1.43 * (u / 0.6), 9 * (1 - u / 0.6) + 1, max(0, 1 - u / 0.6))")
rep("            ring(src, sx, sy, 260 * s / 1.43 * max(0, (u - 0.18) / 0.7), 4 * (1 - (u - 0.18) / 0.7) + 1, max(0, 1 - (u - 0.18) / 0.7) * 0.7)",
    "            ring(src, sx, sy, 420 * s / 1.43 * max(0, (u - 0.12) / 0.6), 5 * (1 - (u - 0.12) / 0.6) + 1, max(0, 1 - (u - 0.12) / 0.6) * 0.8)")
rep("        for k in range(3):\n            uu = u - k * 0.3\n            if uu > 0:\n                ring(src, cx, cy, 1500 * s / 1.43 * (uu / 1.6), 10 * (1 - uu / 1.6) + 1, max(0, 1 - uu / 1.6) * 0.9)",
    "        for k in range(4):\n            uu = u - k * 0.22\n            if uu > 0:\n                ring(src, cx, cy, 1700 * s / 1.43 * (uu / 1.2), 12 * (1 - uu / 1.2) + 1, max(0, 1 - uu / 1.2) * 0.95)")
rep('''    draw_sparks(src, t, 0.55)
    f = 1.0
    if t < 1.2:
        f = t / 1.2
    if t > MAP_END:
        f = max(0, 1 - (t - MAP_END) / (CARD_T - MAP_END))
    out = src.convert("RGB")
    if f < 1:
        out = ImageEnhance.Brightness(out).enhance(f)
    return out''',
    '''    draw_sparks(src, t, 0.7)
    f = 1.0
    if t < 0.7:
        f = t / 0.7
    out = src.convert("RGB")
    if f < 1:
        out = ImageEnhance.Brightness(out).enhance(f)
    fl = 0.0
    for _, _, T in GUILDS:
        if 0 <= t - T < 0.14:
            fl = max(fl, 0.85 * (1 - (t - T) / 0.14))
    if 0 <= t - BIG_RING_T < 0.2:
        fl = max(fl, 0.9 * (1 - (t - BIG_RING_T) / 0.2))
    for c0, _ in CUTS:
        if 0 <= t - c0 < 0.08:
            fl = max(fl, 0.7)
    return post(out, shk, fl, t)''')
rep('''def render_map_frame(t):''',
    '''def burst(img, cx, cy, r, alpha):
    """radial ember streaks from the spike"""
    if alpha <= 0 or r <= 2:
        return
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for k in range(22):
        a = k * 0.2856 + 0.1
        r0 = r * (0.25 + 0.15 * ((k * 7) % 5) / 5)
        r1 = r * (0.7 + 0.3 * ((k * 13) % 7) / 7)
        d.line((cx + math.cos(a) * r0, cy + math.sin(a) * r0 * 0.5, cx + math.cos(a) * r1, cy + math.sin(a) * r1 * 0.5),
               fill=(255, 150, 60, int(230 * alpha)), width=3)
    layer = layer.filter(ImageFilter.GaussianBlur(1.5))
    img.alpha_composite(layer)


def post(out, shk, fl, t):
    """chromatic split on shake frames, white flash, letterbox"""
    a = np.asarray(out).astype(np.float32)
    if shk > 6:
        k = int(min(14, shk * 0.5))
        a[..., 0] = np.roll(a[..., 0], k, axis=1)
        a[..., 2] = np.roll(a[..., 2], -k, axis=1)
    if fl > 0:
        a = a + (255 - a) * fl * 0.9
        a[..., 1:] *= (1 - fl * 0.15)
    a = np.clip(a, 0, 255).astype(np.uint8)
    out = Image.fromarray(a)
    d = ImageDraw.Draw(out)
    d.rectangle((0, 0, W, BAR), fill=(0, 0, 0))
    d.rectangle((0, H - BAR, W, H), fill=(0, 0, 0))
    return out


def render_map_frame(t):''')
rep('''    shk = 0
    y = H / 2 - 1.5 * 230 + 30''', '''    shk = 0
    fl = 0
    y = H / 2 - 1.5 * 230 + 30''')
rep('''            sc = 1 + 0.9 * max(0, 1 - v / 0.22) ** 2 if v < 0.22 else 1
            if v < 0.5:
                shk = max(shk, 18 * (1 - v / 0.5) ** 2)''',
    '''            sc = 1 + 1.4 * max(0, 1 - v / 0.16) ** 2 if v < 0.16 else 1
            if v < 0.45:
                shk = max(shk, 26 * (1 - v / 0.45) ** 2)
            if v < 0.1:
                fl = max(fl, 0.8 * (1 - v / 0.1))''')
rep('''    draw_sparks(img, t, 0.7)
    if shk:
        img = img.transform(img.size, Image.AFFINE, (1, 0, shk * math.sin(t * 97), 0, 1, shk * math.cos(t * 83)), resample=Image.BILINEAR)
    out = img.convert("RGB")
    if t > TOTAL - 1.2:
        out = ImageEnhance.Brightness(out).enhance(max(0, (TOTAL - t) / 1.2))
    return out''',
    '''    if t >= NAMES_T:
        v = t - NAMES_T
        if v < 0.1:
            fl = max(fl, 0.9 * (1 - v / 0.1))
        nf = ImageFont.truetype(FONT, 46)
        names = "MOONCAT BETS   |   ROBIN BOOKIES   |   WHITE LOTUS   |   NS BROOKLYN   |   MIKE CANT MISS   |   SUITED APES SOCIETY"
        d = ImageDraw.Draw(img)
        bb = d.textbbox((0, 0), names, font=nf)
        d.text((W / 2 - (bb[2] - bb[0]) / 2, H - BAR - 90), names, font=nf, fill=(200, 24, 42, 255))
        ring(img, W / 2, H / 2, 1300 * min(1, v / 1.0), 10 * (1 - min(1, v)) + 1, max(0, 1 - v) * 0.9)
    draw_sparks(img, t, 0.9)
    if shk:
        img = img.transform(img.size, Image.AFFINE, (1, 0, shk * math.sin(t * 97), 0, 1, shk * math.cos(t * 83)), resample=Image.BILINEAR)
    out = img.convert("RGB")
    if t > TOTAL - 1.0:
        out = ImageEnhance.Brightness(out).enhance(max(0, (TOTAL - t) / 1.0))
    return post(out, shk, fl, t)''')
rep("        for t in [0.6, 3.2, 3.55, 4.0, 8.6, 11.2, 16.4, 17.9, 21.0, 23.5, 25.6, 28.0]:",
    "        for t in [0.5, 2.45, 2.62, 2.9, 5.45, 8.25, 9.66, 11.0, 12.8, 13.3, 14.0, 15.2, 15.6, 16.7, 17.7, 19.5]:")
rep('frame(t).resize((960, 540)).save(f"qa/prev-{t:05.2f}.jpg", quality=88)',
    'frame(t).resize((960, 540)).save(f"qa/v2-{t:05.2f}.jpg", quality=88)')
open("render2.py", "w").write(s)
print("render2.py written")

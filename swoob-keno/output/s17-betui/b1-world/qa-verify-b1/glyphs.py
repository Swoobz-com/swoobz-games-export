import re, sys, glob
from fontTools.ttLib import TTFont
def cmap(p):
    f = TTFont(p); return set(f.getBestCmap().keys())
pairs = {"Rubik": ("fonts/Rubik-wght.ttf", "fonts/b1/rubik-wght-b1.woff2"), "LilitaOne": ("art/s8/font/LilitaOne-Regular.ttf", "fonts/b1/lilitaone-b1.woff2"),
         "Anton": (None, "fonts/b1/anton-b1.woff2")}
# every distinct non-ASCII-letter char that appears in shipped source text (strings in js/html/css) - superset of anything the UI can print
files = ["index.html"] + glob.glob("js/*.js") + ["ui-s17/look-n.js", "ui-s17/looks.js", "ui-v2/v2.js"] + glob.glob("framework/*.js") + ["ui-s17/look-n.b1.css", "styles.b1.css", "ui-v2/v2.b1.css", "framework/arcade.b1.css", "ui-s17/looks.b1.css"]
chars = {}
for fn in files:
    if "s8-art-data" in fn or "s13-water" in fn or "keno-audio" in fn or "rig-data" in fn: continue
    s = open(fn, encoding="utf8", errors="ignore").read()
    s = re.sub(r"data:[a-z/+;]+[^\"') ]+", "", s)
    for ch in s:
        if ord(ch) > 126 or ch in "\u00a0": chars.setdefault(ch, set()).add(fn)
print("non-ASCII chars in shipped source:", len(chars))
for name, (orig, b1) in pairs.items():
    cb = cmap(b1)
    print("==", name, "b1 subset glyphs", len(cb), "ASCII 0x20-0x7e all present:", all(c in cb for c in range(0x20, 0x7f)))
    if orig:
        co = cmap(orig)
        lost = sorted(c for c in co - cb)
        used_lost = [(hex(c), chr(c), sorted(chars[chr(c)])[:3]) for c in lost if chr(c) in chars]
        print("   original glyphs", len(co), "dropped by subset", len(lost), "| dropped AND appearing in shipped source:", used_lost[:20])
        used_missing_in_both = [(hex(ord(ch)), ch) for ch in chars if ord(ch) not in co]
        print("   chars used in source that the ORIGINAL font lacks too (fallback in n3 as well):", len(used_missing_in_both), used_missing_in_both[:12])

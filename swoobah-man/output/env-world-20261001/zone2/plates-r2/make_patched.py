"""Copies the verifier's four scripts and changes ONLY constants: output folder, and (v_s01, v_disc, v_s01_oval) the file extents/offsets
that the originals hard-code for the round-1 files (64x57 at 1685,274 / 50x43 at 1692,281). No logic line is touched; vdiff/*.diff shows it."""
import re, os, subprocess
H = os.path.dirname(os.path.abspath(__file__))
OLD_OUT = "OUT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone2/verify-verotty/'"
NEW_OUT = "OUT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone2/plates-r2/vrun/'"
import json
rep = json.load(open(f'{H}/cut_s01_r2_report.json')); L = rep['layer']; U = rep['under']
LX, LY, LW, LH = L['x'], L['y'], L['w'], L['h']; UX, UY, UW, UH = U['x'], U['y'], U['w'], U['h']
subs = {
 'v_disc': [(OLD_OUT, NEW_OUT), ("1685,274,'zone2/clean/S01-under.png',1692,281,", f"{LX},{LY},'zone2/clean/S01-under.png',{UX},{UY},")],
 'v_ringbox': [(OLD_OUT, NEW_OUT)],
 'v_s01_oval': [(OLD_OUT, NEW_OUT), ("base[281:324,1692:1742]=U[...,:3]*a+base[281:324,1692:1742]*(1-a)", f"base[{UY}:{UY+UH},{UX}:{UX+UW}]=U[...,:3]*a+base[{UY}:{UY+UH},{UX}:{UX+UW}]*(1-a)"),
                ("hole[274-y0:331-y0,1685-x0:1749-x0]", f"hole[{LY}-y0:{LY+LH}-y0,{LX}-x0:{LX+LW}-x0]")],
 'v_s01': [(OLD_OUT, NEW_OUT), ("SX,SY,UX,UY=1685,274,1692,281", f"SX,SY,UX,UY={LX},{LY},{UX},{UY}"),
           ("d[SY:SY+57,SX:SX+64]", f"d[SY:SY+{LH},SX:SX+{LW}]"), ("d[UY:UY+43,UX:UX+50]", f"d[UY:UY+{UH},UX:UX+{UW}]"),
           ("pc=plate[SY:SY+57,SX:SX+64]", f"pc=plate[SY:SY+{LH},SX:SX+{LW}]"), ("(64*sc,57*sc)", f"({LW}*sc,{LH}*sc)"),
           ("restA[SY-cy0:SY-cy0+57,SX-cx0:SX-cx0+64]", f"restA[SY-cy0:SY-cy0+{LH},SX-cx0:SX-cx0+{LW}]"),
           ("ua[UY:UY+43,UX:UX+50]", f"ua[UY:UY+{UH},UX:UX+{UW}]")],
}
os.makedirs(f'{H}/vdiff', exist_ok=True)
for k, lst in subs.items():
    s = open(f'{H}/verifier-orig/{k}.py', newline='').read()
    for o, n in lst:
        assert s.count(o) >= 1, (k, o); s = s.replace(o, n)
    open(f'{H}/vrun/{k}.py', 'w', newline='').write(s)
    r = subprocess.run(['diff', f'{H}/verifier-orig/{k}.py', f'{H}/vrun/{k}.py'], capture_output=True, text=True)
    open(f'{H}/vdiff/{k}.diff', 'w').write(r.stdout)

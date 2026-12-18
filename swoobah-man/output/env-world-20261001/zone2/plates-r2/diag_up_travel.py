"""DIAGNOSTIC (not the verifier run): the verifier's v_disc.py arithmetic for S01 only, over an upward travel scan (dy -1 ... -7.44, tilt +-6),
to find how far the stone can go up before the disc-edge step exceeds rest + 1.0 dL. Output: diag/up_travel.json"""
import os, json
H=os.path.dirname(os.path.abspath(__file__))
s=open(f'{H}/vrun/v_disc.py').read()
s=s.replace("OUT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone2/plates-r2/vrun/'", f"OUT='{H.replace(chr(92),'/')}/diag/'")
s=s.replace("cases={'S01'","cases0={'S01'").replace("R={}\nfor k,(lf","cases={'S01':cases0['S01']}\nR={}\nfor k,(lf")
old="    poses=[(0,0),(-amp,6),(-amp,-6),(amp,6),(amp,-6),(round(ed,2),6),(round(ed,2),-6),(round(eu,2),6)]"
assert old in s
s=s.replace(old,"    poses=[(0,0)]+[(dd,rr) for dd in (-1,-2,-3,-4,-5,-6,-7,-7.44) for rr in (6,-6)]+[(4,6),(5.67,6),(5.67,-6)]")
s=s.replace("diag/'+'v_disc_numbers.json","diag/'+'up_travel.json").replace("OUT+'v_disc_numbers.json'","OUT+'up_travel.json'")
os.makedirs(f'{H}/diag',exist_ok=True); exec(compile(s,'diag_up','exec'))

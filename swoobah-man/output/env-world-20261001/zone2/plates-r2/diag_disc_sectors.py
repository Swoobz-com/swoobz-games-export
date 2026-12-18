"""DIAGNOSTIC (not the verifier run): same arithmetic as the verifier's v_disc.py, only the per-pose result line is extended with the mean step by
compass sector of the contour pixel around the pivot (N = up on screen). Output goes to diag/, nothing else."""
import re, json, os
H=os.path.dirname(os.path.abspath(__file__))
s=open(f'{H}/vrun/v_disc.py').read()
s=s.replace("OUT='C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/zone2/plates-r2/vrun/'", f"OUT='{H.replace(chr(92),'/')}/diag/'")
s=s.replace("cases={'S01'","cases0={'S01'")
s=s.replace("R={}\nfor k,(lf","cases={'S01':cases0['S01']}\nR={}\nfor k,(lf")
old="        r[f'dy{dy}_r{rt}']={'disc_edge_step_dL_mean'"
new="""        yy_,xx_=by[sel],bx[sel]; ang=np.degrees(np.arctan2(-(yy_-(piv[1]-y0+dy)),(xx_-(piv[0]-x0))))%360
        sec={nm:round(float(step[sel][(ang>=lo)&(ang<hi)].mean()),2) if ((ang>=lo)&(ang<hi)).any() else None for nm,lo,hi in (('E',-1,45),('NE',45,90),('NW',90,135),('W',135,180),('W2',180,225),('S',225,315),('E2',315,361))}
        sec['N_share_of_px']=round(float(((ang>=45)&(ang<135)).mean()),2)
        lo_=L[po[:,0],po[:,1]][sel]>=47.0; sec['step_where_outside_L_ge_47']=[round(float(step[sel][lo_].mean()),2),int(lo_.sum())]
        r[f'dy{dy}_r{rt}']={'sectors':sec,'disc_edge_step_dL_mean'"""
assert old in s; s=s.replace(old,new)
os.makedirs(f'{H}/diag',exist_ok=True)
exec(compile(s,'diag','exec'))

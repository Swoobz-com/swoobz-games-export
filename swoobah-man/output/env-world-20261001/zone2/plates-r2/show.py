import json
d=json.load(open('vrun/v_s01_numbers.json')); print('A1',d['A1']); print('alpha',d['alpha']); print('A2',d['A2'])
d=json.load(open('vrun/v_disc_numbers.json'))
for k,v in d.items(): print(k,{kk:(vv if not isinstance(vv,dict) else (vv['disc_edge_step_dL_mean'],vv['p95'])) for kk,vv in v.items()})
print(json.load(open('vrun/v_ringbox_numbers.json')))
print(json.load(open('vrun/v_s01_oval_numbers.json')))

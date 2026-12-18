from pathlib import Path
import subprocess,os,time
p=Path.cwd();out=p/'output/perf-s45-20260913/verify-perf'
while 'DONE' not in (out/'probes-and-profile.log').read_text(encoding='utf-8',errors='replace'):time.sleep(5)
subprocess.run(['python',str(out/'attribute.py')],cwd=p)
with (out/'spike.log').open('w',encoding='utf-8') as f:
 subprocess.run(['node',str(out/'_spike-hunt.mjs'),'--cast','s41','--loads','1','--ms','12000','--tag','verify'],cwd=p,env=dict(os.environ,PORT_XL='5197'),stdout=f,stderr=subprocess.STDOUT)
print('FINISHED',flush=True)

from pathlib import Path
import subprocess,os,time
p=Path.cwd();o=p/'output/perf-s45-20260913/verify-perf'
while 'QUIET DONE' not in (o/'quiet-run.log').read_text(encoding='utf-8',errors='replace'):time.sleep(5)
with (o/'isolate.log').open('w',encoding='utf-8') as f:
 r=subprocess.run(['node',str(o/'isolate.mjs'),'--profile','desktop-4x-s41'],cwd=p,env=dict(os.environ,PORT_XL='5197'),stdout=f,stderr=subprocess.STDOUT)
print('ISOLATION DONE',r.returncode,flush=True)

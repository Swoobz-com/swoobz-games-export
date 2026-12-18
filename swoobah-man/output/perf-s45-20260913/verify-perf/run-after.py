from pathlib import Path
import subprocess, os, time, json, hashlib
p=Path.cwd(); out=p/'output/perf-s45-20260913/verify-perf'; env=dict(os.environ,PORT_XL='5197')
while 'server pid' not in (out/'matrix.log').read_text(encoding='utf-8',errors='replace'): time.sleep(5)
def run(args,name):
 with (out/(name+'.log')).open('w',encoding='utf-8') as f:
  r=subprocess.run(['node',*args],cwd=p,env=env,stdout=f,stderr=subprocess.STDOUT)
 print(name,r.returncode,flush=True)
 return r.returncode
srv=subprocess.Popen(['node',str(p/'serve.mjs'),'5197'],cwd=p,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 time.sleep(1)
 run([str(out/'_probe-s41.mjs'),'dump','s38','verify'],'dump')
 b=out/'probes/px-verify.bin'
 if b.exists(): print('MD5',hashlib.md5(b.read_bytes()).hexdigest(),flush=True)
 run([str(out/'_probe-s44.mjs')],'s44')
finally: srv.terminate(); srv.wait()
run([str(out/'_qa-blink.mjs')],'blink')
run(['tools/s45/_probe-ticks.mjs','s41','5197'],'ticks')
rows=[]
for f in (out/'matrix').glob('desktop-4x-*-r[123].json'):
 d=json.loads(f.read_text()); rows.append((d['measurement']['vsyncDeltaMs']['p95'],d['cell']))
worst=max(rows)[1]; print('WORST',max(rows),flush=True)
run([str(out/'profile.mjs'),'--profile',worst],'profile')
print('DONE',flush=True)

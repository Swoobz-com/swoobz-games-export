from pathlib import Path
import subprocess,os,time
p=Path.cwd();out=p/'output/perf-s45-20260913/verify-perf'
while not (out/'finish.log').exists() or 'FINISHED' not in (out/'finish.log').read_text(encoding='utf-8',errors='replace'):time.sleep(5)
with (out/'quiet-preflight.log').open('w',encoding='utf-8') as f:
 subprocess.run(['powershell.exe','-NoProfile','-Command','$p=Get-CimInstance Win32_Process; "CHROME_COUNT="+(@($p|Where-Object Name -eq "chrome.exe").Count); $p|Where-Object {$_.Name -eq "node.exe"}|ForEach-Object {"$($_.ProcessId) $($_.CommandLine)"}'],stdout=f,stderr=subprocess.STDOUT)
if 'CHROME_COUNT=0' not in (out/'quiet-preflight.log').read_text():print('NOT ISOLATED: skipped quiet matrix',flush=True);raise SystemExit(1)
with (out/'quiet-matrix.log').open('w',encoding='utf-8') as f:
 r=subprocess.run(['node',str(out/'quiet-histogram.mjs'),'--matrix','--reps','3','--only','4x'],cwd=p,env=dict(os.environ,PORT_XL='5197'),stdout=f,stderr=subprocess.STDOUT)
print('QUIET MATRIX EXIT',r.returncode,flush=True)
srv=subprocess.Popen(['node',str(p/'serve.mjs'),'5197'],cwd=p,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 time.sleep(1)
 with (out/'s44-rerun.log').open('w',encoding='utf-8') as f:
  r=subprocess.run(['node',str(out/'_probe-s44.mjs')],cwd=p,env=dict(os.environ,PORT_XL='5197'),stdout=f,stderr=subprocess.STDOUT)
 print('S44 RERUN EXIT',r.returncode,flush=True)
finally:srv.terminate();srv.wait()
print('QUIET DONE',flush=True)

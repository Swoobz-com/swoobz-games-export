$env:PATH = "C:\Users\Erstr\tools\node-v24.22.1-win-x64;" + $env:PATH
$S = "C:\Users\Erstr\AppData\Local\Temp\claude\a69e7365727ef6d6\4c455da7-964b-480d-a1df-2b4243622478\scratchpad\verify-7c-ui"
Set-Location "$S\h"
$log = "$S\run-old3.log"
"start $(Get-Date)" | Out-File $log
function Swap($tree, $harness) {
  $pidf = Get-Content "$S\srv.pid"
  $cl = (Get-CimInstance Win32_Process -Filter "ProcessId=$pidf").CommandLine
  if ($cl -like "*verify-7c-ui*serve.mjs*5511*") { Stop-Process -Id $pidf -Force } else { "REFUSED to kill pid $pidf : $cl" | Out-File $log -Append; exit 1 }
  Start-Sleep -Milliseconds 1500
  $env:PUBLIC_DIR = "$S/$tree/app/platform/public"; $env:HARNESS = $harness
  $p = Start-Process node -ArgumentList "$S\h\serve.mjs","5511" -PassThru -WindowStyle Hidden -RedirectStandardOutput "$S\srv.out" -RedirectStandardError "$S\srv.err"
  $p.Id | Out-File "$S\srv.pid"
  Start-Sleep -Milliseconds 1500
  "server now: $tree $harness pid $($p.Id)" | Out-File $log -Append
}
function Run1($label, $envs, $script) {
  foreach ($k in $envs.Keys) { Set-Item "Env:$k" $envs[$k] }
  "--- $label" | Out-File $log -Append
  node $script 2>&1 | Out-File $log -Append
  foreach ($k in $envs.Keys) { Remove-Item "Env:$k" -ErrorAction SilentlyContinue }
}
Swap "old" "out/h-old.js"
Run1 "old instant 50 @390x844" @{SPEED="instant"; ROUNDS="50"; SIZE="390x844"; LABEL="old-instant-50-390x844"} "e-auto.mjs"
Swap "new" "out/h-new.js"
Run1 "new instant 50 @390x844" @{SPEED="instant"; ROUNDS="50"; SIZE="390x844"; LABEL="new-instant-50-390x844"} "e-auto.mjs"
"end $(Get-Date)" | Out-File $log -Append

$env:PATH = "C:\Users\Erstr\tools\node-v24.22.1-win-x64;" + $env:PATH
$S = "C:\Users\Erstr\AppData\Local\Temp\claude\a69e7365727ef6d6\4c455da7-964b-480d-a1df-2b4243622478\scratchpad\verify-7c-ui"
Set-Location "$S\h"
$log = "$S\run-new.log"
"start $(Get-Date)" | Out-File $log
function Run1($label, $envs, $script) {
  foreach ($k in $envs.Keys) { Set-Item "Env:$k" $envs[$k] }
  "--- $label" | Out-File $log -Append
  node $script 2>&1 | Out-File $log -Append
  foreach ($k in $envs.Keys) { Remove-Item "Env:$k" -ErrorAction SilentlyContinue }
}
Run1 "new instant 100 @390x844" @{SPEED="instant"; ROUNDS="100"; SIZE="390x844"; LABEL="new-instant-100-390x844"} "e-auto.mjs"
Run1 "new instant 25 @360x664" @{SPEED="instant"; ROUNDS="25"; SIZE="360x664"; LABEL="new-instant-25-360x664"} "e-auto.mjs"
Run1 "new normal 16 @390x844" @{SPEED="normal"; ROUNDS="16"; SIZE="390x844"; LABEL="new-normal-16-390x844"} "e-auto.mjs"
Run1 "new turbo 16 @390x844" @{SPEED="turbo"; ROUNDS="16"; SIZE="390x844"; LABEL="new-turbo-16-390x844"} "e-auto.mjs"
Run1 "new manual instant" @{SPEED="instant"} "g-manual.mjs"
Run1 "new manual turbo" @{SPEED="turbo"; DELAYS="0,150"; N="4"} "g-manual.mjs"
Run1 "autolock" @{} "i-autolock.mjs"
Run1 "loss full" @{MODE="full"; LIMITS="1,5,10,25"} "h-loss.mjs"
"end $(Get-Date)" | Out-File $log -Append


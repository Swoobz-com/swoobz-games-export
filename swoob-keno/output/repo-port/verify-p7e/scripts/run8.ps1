$env:PATH = "C:\Users\Erstr\tools\node-v24.22.1-win-x64;" + $env:PATH
$S = "C:\Users\Erstr\AppData\Local\Temp\claude\a69e7365727ef6d6\4c455da7-964b-480d-a1df-2b4243622478\scratchpad\verify-7e"
Set-Location "$S\h"
$log = "$S\run8.log"
"start $(Get-Date)" | Out-File $log
$env:URL0 = "http://127.0.0.1:5511/"; $env:TAG = "p7e"; $env:SCEN = "all"; $env:ROUNDS = "10"
foreach ($sz in "390x844","360x664") { foreach ($sp in "instant","turbo","normal") {
  $env:SIZE = $sz; $env:SPEED = $sp
  node t8.mjs 2>&1 | Out-File $log -Append
} }
"end $(Get-Date)" | Out-File $log -Append


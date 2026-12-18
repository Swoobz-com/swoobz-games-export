$env:PATH = "C:\Users\Erstr\tools\node-v24.22.1-win-x64;" + $env:PATH
$S = "C:\Users\Erstr\AppData\Local\Temp\claude\a69e7365727ef6d6\4c455da7-964b-480d-a1df-2b4243622478\scratchpad\verify-7d"
Set-Location "$S\h"
$log = "$S\run9b.log"
"start $(Get-Date)" | Out-File $log
$plan = @( @("new","instant","b"), @("old","turbo","a"), @("new","turbo","a"), @("old","normal","a"), @("new","normal","a") )
foreach ($x in $plan) {
  $env:URL0 = if ($x[0] -eq "old") { "http://127.0.0.1:5512/" } else { "http://127.0.0.1:5511/" }
  $env:SPEED = $x[1]; $env:ROUNDS = "50"; $env:LABEL = "$($x[0])-$($x[1])-$($x[2])"
  node t9run.mjs 2>&1 | Out-File $log -Append
}
"end $(Get-Date)" | Out-File $log -Append

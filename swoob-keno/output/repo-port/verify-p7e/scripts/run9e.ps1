$env:PATH = "C:\Users\Erstr\tools\node-v24.22.1-win-x64;" + $env:PATH
$S = "C:\Users\Erstr\AppData\Local\Temp\claude\a69e7365727ef6d6\4c455da7-964b-480d-a1df-2b4243622478\scratchpad\verify-7e"
Set-Location "$S\h"
$log = "$S\run9e.log"
"start $(Get-Date)" | Out-File $log
$url = @{ new = "http://127.0.0.1:5511/"; prev = "http://127.0.0.1:5512/"; base = "http://127.0.0.1:5513/" }
# interleaved so drift in the machine hits every version alike: base, new, prev, base, new
$plan = @(
  @("base","instant","a"), @("new","instant","a"), @("prev","instant","a"), @("base","instant","b"), @("new","instant","b"),
  @("base","turbo","a"), @("new","turbo","a"), @("prev","turbo","a"), @("base","turbo","b"), @("new","turbo","b"),
  @("base","normal","a"), @("new","normal","a"), @("prev","normal","a"), @("base","normal","b"), @("new","normal","b")
)
foreach ($x in $plan) {
  $env:URL0 = $url[$x[0]]; $env:SPEED = $x[1]; $env:ROUNDS = "50"; $env:LABEL = "$($x[0])-$($x[1])-$($x[2])"
  node t9run.mjs 2>&1 | Out-File $log -Append
}
"end $(Get-Date)" | Out-File $log -Append

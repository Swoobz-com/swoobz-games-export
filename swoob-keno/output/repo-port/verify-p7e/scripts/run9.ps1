$env:PATH = "C:\Users\Erstr\tools\node-v24.22.1-win-x64;" + $env:PATH
$S = "C:\Users\Erstr\AppData\Local\Temp\claude\a69e7365727ef6d6\4c455da7-964b-480d-a1df-2b4243622478\scratchpad\verify-7d"
Set-Location "$S\h"
$log = "$S\run9.log"
"start $(Get-Date)" | Out-File $log
foreach ($sp in "instant","turbo","normal") {
  foreach ($v in @(@("old","http://127.0.0.1:5512/"),@("new","http://127.0.0.1:5511/"),@("old","http://127.0.0.1:5512/"),@("new","http://127.0.0.1:5511/"))) {
    $env:URL0 = $v[1]; $env:SPEED = $sp; $env:ROUNDS = "50"
    $rep = if ($script:seen -and $script:seen["$($v[0])$sp"]) { "b" } else { "a" }
    if (-not $script:seen) { $script:seen = @{} }
    $script:seen["$($v[0])$sp"] = $true
    $env:LABEL = "$($v[0])-$sp-$rep"
    node t9run.mjs 2>&1 | Out-File $log -Append
  }
}
"end $(Get-Date)" | Out-File $log -Append

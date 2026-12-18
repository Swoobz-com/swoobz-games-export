$env:PATH = "C:\Users\Erstr\tools\node-v24.22.1-win-x64;" + $env:PATH
$V = "C:\Users\Erstr\AppData\Local\Temp\claude\a69e7365727ef6d6\4c455da7-964b-480d-a1df-2b4243622478\scratchpad\verify-7e"
Set-Location "$V\h"
$log = "$V\mut.log"
"start $(Get-Date)" | Out-File $log
$env:REBUILD = "0"; node mut.mjs s.json 2>&1 | Out-File $log -Append
$env:REBUILD = "1"; node mut.mjs u.json 2>&1 | Out-File $log -Append
$env:REBUILD = "1"; node mut.mjs f.json 2>&1 | Out-File $log -Append
"end $(Get-Date)" | Out-File $log -Append

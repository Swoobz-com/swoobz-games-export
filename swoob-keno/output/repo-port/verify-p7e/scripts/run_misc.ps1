$env:PATH = "C:\Users\Erstr\tools\node-v24.22.1-win-x64;" + $env:PATH
$V = "C:\Users\Erstr\AppData\Local\Temp\claude\a69e7365727ef6d6\4c455da7-964b-480d-a1df-2b4243622478\scratchpad\verify-7e"
Set-Location "$V\h"
$env:URL0 = "http://127.0.0.1:5511/"
$log = "$V\misc.log"
"start" | Out-File $log
foreach ($script in "t6.mjs","t6b.mjs","tglob.mjs") { "=== $script" | Out-File $log -Append; node $script 2>&1 | Out-File $log -Append }
"end" | Out-File $log -Append

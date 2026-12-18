# kill ONLY my own vrun jobs "synth pre desktop {8|33}" (exact command-line match) and their descendants, once each is seen
$seen = @{}
function Add-Desc($all, $p, $ids) { foreach ($c in ($all | Where-Object { $_.ParentProcessId -eq $p })) { if ($ids.Add([int]$c.ProcessId)) { Add-Desc $all $c.ProcessId $ids } } }
for ($n = 0; $n -lt 5400; $n++) {
  $all = Get-CimInstance Win32_Process
  foreach ($r in ($all | Where-Object { $_.CommandLine -match 'node\.exe.* vrun\.mjs synth pre desktop (8|33) (def|env) ' })) {
    $rid = [int]$r.ProcessId
    if ($seen.ContainsKey($rid)) { continue }
    $seen[$rid] = 1
    $ids = New-Object System.Collections.Generic.HashSet[int]
    [void]$ids.Add($rid); Add-Desc $all $rid $ids
    "kill " + $rid + " (" + $ids.Count + " procs) :: " + $r.CommandLine.Substring(30, 90)
    foreach ($i in $ids) { Stop-Process -Id $i -Force -ErrorAction SilentlyContinue }
  }
  Start-Sleep -Milliseconds 1500
}

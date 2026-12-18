# stop only my two r4f servers: check each PID's command line names srv.mjs and port 5491/5492 first
foreach ($id in 48132, 1632) {
  $p = Get-CimInstance Win32_Process -Filter "ProcessId=$id"
  if ($p -and $p.CommandLine -match 'srv\.mjs 549[12]') { Write-Output "kill $id : $($p.CommandLine)"; Stop-Process -Id $id -Force }
  else { Write-Output "skip $id : $($p.CommandLine)" }
}

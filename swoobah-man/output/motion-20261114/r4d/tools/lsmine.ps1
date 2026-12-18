# r4d: list node processes started from r4d/tools (vserve, vrun, probes), with PID and command line
Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and ($_.CommandLine -match 'vrun.mjs|vserve.mjs|probe_|fakereal|_qa-') } | ForEach-Object { "{0} {1}" -f $_.ProcessId, ($_.CommandLine.Substring(0, [Math]::Min(200, $_.CommandLine.Length))) }

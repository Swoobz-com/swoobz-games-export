Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'run-l7' } | ForEach-Object { "$($_.ProcessId) $($_.Name) $($_.CommandLine)" }

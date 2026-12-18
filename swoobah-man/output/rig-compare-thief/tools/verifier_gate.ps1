# exit 0 = machine free (no S45 round19/verify node/chrome); exit 1 = busy. Prints what it found.
$p = Get-CimInstance Win32_Process -Filter "Name='node.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -match 'round19|verify' }
if ($p) { $p | ForEach-Object { "BUSY pid=$($_.ProcessId) $($_.Name) $($_.CommandLine.Substring(0,[Math]::Min(140,$_.CommandLine.Length)))" }; exit 1 } else { "FREE $(Get-Date -Format s)"; exit 0 }

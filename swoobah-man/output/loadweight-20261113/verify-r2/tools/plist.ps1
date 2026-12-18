Get-CimInstance Win32_Process -Filter "Name='node.exe'" | ForEach-Object { $c = $_.CommandLine; if ($c.Length -gt 140) { $c = $c.Substring(0,140) }; "$($_.ProcessId) $c" }

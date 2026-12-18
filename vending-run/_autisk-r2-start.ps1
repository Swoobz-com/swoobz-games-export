$p = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','npx vite --port 5295 --strictPort > _autisk-r2-vite.log 2>&1' -WorkingDirectory 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/vending-run' -WindowStyle Hidden -PassThru
$p.Id | Out-File -FilePath '_autisk-r2-pid.txt' -Encoding ascii
Write-Output ("started pid " + $p.Id)

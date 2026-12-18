# P3 item 6 — a mutable scratch mirror of the repo. Junctions for everything except
# app/platform/lib, which is a REAL copy (the only tree mutated). Depth matches the real
# repo so vitest.config.ts's repoRoot = __dirname/../.. resolves.
$ErrorActionPreference = "Stop"
$repo = "C:\Users\Erstr\swoobz-keno"
$scratch = "C:\Users\Erstr\AppData\Local\Temp\claude\C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export\4c455da7-964b-480d-a1df-2b4243622478\scratchpad\vp3\mutrepo"

if (Test-Path $scratch) { cmd /c "rmdir /S /Q `"$scratch`"" | Out-Null }
New-Item -ItemType Directory -Path $scratch | Out-Null
New-Item -ItemType Directory -Path "$scratch\app" | Out-Null
New-Item -ItemType Directory -Path "$scratch\app\platform" | Out-Null

# root entries: junction directories, copy files
foreach ($e in Get-ChildItem -Force $repo) {
  if ($e.Name -eq "app") { continue }
  if ($e.PSIsContainer) {
    New-Item -ItemType Junction -Path "$scratch\$($e.Name)" -Target $e.FullName | Out-Null
  } else {
    Copy-Item $e.FullName "$scratch\$($e.Name)"
  }
}
# app entries other than platform
foreach ($e in Get-ChildItem -Force "$repo\app") {
  if ($e.Name -eq "platform") { continue }
  if ($e.PSIsContainer) {
    New-Item -ItemType Junction -Path "$scratch\app\$($e.Name)" -Target $e.FullName | Out-Null
  } else {
    Copy-Item $e.FullName "$scratch\app\$($e.Name)"
  }
}
# app/platform entries: junction all except lib, which is a real copy
foreach ($e in Get-ChildItem -Force "$repo\app\platform") {
  if ($e.Name -eq "lib") { continue }
  if ($e.PSIsContainer) {
    New-Item -ItemType Junction -Path "$scratch\app\platform\$($e.Name)" -Target $e.FullName | Out-Null
  } else {
    Copy-Item $e.FullName "$scratch\app\platform\$($e.Name)"
  }
}
Write-Host "copying app/platform/lib (real copy)..."
robocopy "$repo\app\platform\lib" "$scratch\app\platform\lib" /E /NFL /NDL /NJH /NJS /NP | Out-Null
Write-Host "scratch mirror ready: $scratch"
Get-ChildItem $scratch | Select-Object Name, LinkType | Format-Table

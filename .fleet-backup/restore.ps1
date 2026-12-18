# Restores every file changed by the model-per-role policy (2026-09-10). Run from anywhere:
#   powershell -File .fleet-backup/restore.ps1
$ErrorActionPreference = 'Stop'
$B    = Split-Path -Parent $MyInvocation.MyCommand.Path
$Repo = Split-Path -Parent $B
$Home = $env:USERPROFILE
function Put($src, $dst) { New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dst) | Out-Null; Copy-Item -Force $src $dst; Write-Host "restored $dst" }
Put (Join-Path $B 'AGENTS.md')               (Join-Path $Repo 'AGENTS.md')
Put (Join-Path $B 'originals\AGENTS.md')     (Join-Path $Repo 'originals\AGENTS.md')
Put (Join-Path $B 'streetfighter\AGENTS.md') (Join-Path $Repo 'streetfighter\AGENTS.md')
Put (Join-Path $B 'home\.claude\CLAUDE.md')  (Join-Path $Home '.claude\CLAUDE.md')
Get-ChildItem -Recurse -File (Join-Path $B 'home\.claude\agents') | ForEach-Object {
  $rel = $_.FullName.Substring((Join-Path $B 'home\.claude\agents').Length).TrimStart('\')
  Put $_.FullName (Join-Path $Home ('.claude\agents\' + $rel))
}
Put (Join-Path $B 'codex-config.toml') (Join-Path $Home '.codex\config.toml')
foreach ($n in 'sol','luna','astra') { $f = Join-Path $Home ('.codex' + $n + '.config.toml'); if (Test-Path $f) { Remove-Item -Force $f; Write-Host "removed $f" } }
codex features disable context_management 2>$null | Out-Null; Write-Host 'codex feature context_management disabled'
Write-Host ""; Write-Host "Done. Run /reload-plugins in Claude Code. Codex picks up config.toml on next start."

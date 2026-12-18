# .fleet-backup — restore point BEFORE the model-per-role policy (2026-09-10)

Taken right before the "fixed model-per-role policy" change (Claude Code fleet → CLIProxyAPI model ids gpt-5.6-sol / gpt-5.6-luna / gpt-6-astra, Codex default gpt-6-astra xhigh + profiles). Everything here is a byte copy of the file as it was.

## What is in here
- `AGENTS.md`, `originals/AGENTS.md`, `streetfighter/AGENTS.md` — the repo's agent guidance files (relative to the repo root).
- `home/.claude/CLAUDE.md` — Tim's global Claude Code instructions (`~/.claude/CLAUDE.md`).
- `home/.claude/agents/**` — every agent DEFINITION file (frontmatter `name:`), same relative path under `~/.claude/agents/`. Listed in `agent-files.txt`. Memory/log files were not touched and are not here.
- `codex-config.toml` — `~/.codex/config.toml`.

## Restore (one command)
    powershell -File .fleet-backup/restore.ps1
It copies every file back to its original location (repo files, `~/.claude/CLAUDE.md`, the agent files, `~/.codex/config.toml`) and prints each path. Then run `/reload-plugins` in Claude Code so the agent roster re-reads its frontmatter. Codex reads config.toml on next start.

## Restore by hand
    copy .fleet-backup\AGENTS.md AGENTS.md            (and the two nested ones)
    copy .fleet-backup\home\.claude\CLAUDE.md %USERPROFILE%\.claude\CLAUDE.md
    robocopy .fleet-backup\home\.claude\agents %USERPROFILE%\.claude\agents /E   (agent .md files only are in the backup, so nothing else is overwritten)
    copy .fleet-backup\codex-config.toml %USERPROFILE%\.codex\config.toml

## Also undone by restore.ps1
- Deletes `~/.codex/sol.config.toml`, `luna.config.toml`, `astra.config.toml` (codex 0.154 profile files added by the policy).
- Runs `codex features disable context_management` (the one experimental feature the policy enabled).

## Note
The Codex features toggled by the policy change (`codex features enable <name>`) live in Codex's own state, not in this file; `codex features disable <name>` undoes them. The names actually enabled are recorded in the commit message / report of the change.

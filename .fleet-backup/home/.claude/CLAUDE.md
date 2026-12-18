# graphify
- **graphify** (`~/.claude/skills/graphify/SKILL.md`) - any input to knowledge graph. Trigger: `/graphify`
When the user types `/graphify`, invoke the Skill tool with `skill: "graphify"` before doing anything else.

# Global agents & skills (available in EVERY project)
The full slot-R&D + Swoobz roster lives in `~/.claude/agents/` and the skills in `~/.claude/skills/`, so they load in every project, not just stormforge:
- slot-rnd/ — slotty · wotty · hotty · codotty · themotty · artotty · animotty · autisk · jesse · verotty (+ their AGENT_MEMORY.md, SNAPSHOTS.md, JESSE-LOOP/VERIFY-LOOP contracts, CHARACTER-ANIMATION-STANDARD, SELF-IMPROVEMENT — these ARE the agents' accumulated memory and travel with the folder).
- art/ — game-art-director, theme-composer, composition/lighting/material/color, motion-director, taste-guardian, cohesion-reviewer (+ TRAINING-CORPUS).
- qa/ — swoobz-game-qa-orchestrator + the specialist QA agents.
- aliveness-director, game-designer.
- symbol-fx/ — symbotty (orchestrator) · teardotty (tutorial/reference teardown) · plateotty (headroom-gated symbol art + layer cut) · rigotty (Spine rig via spine-mcp) · gateotty (independent rig verifier). The symbol win-animation pack pipeline born from the Armanimation P1–P6 reproduction (2026-09-09); method = skill slot-asset-pack-from-reference/TECHNIQUES.md. Entry point: symbotty.
Skills: character-assets, new-slot, the swoobz-* discipline set, graphify, etc.
- The 32 stormforge METHOD skills (alpha-keying, rtp-tuning, fusion-core-identity, force-state-hooks, qa-real-render, loop-guard, …) are JUNCTIONED into `~/.claude/skills/` from their source of truth `C:\Users\Erstr\stormforge\.claude\skills\` (git-versioned there; junctioned 2026-07-10 so they load in EVERY project). Edit them in stormforge + commit; the junction makes it global automatically. If stormforge ever moves, re-run the mklink /J junctions.
NB: these agents reference stormforge-relative paths (src/engine, snapshots/, output/sbfp-combo/) — fine in stormforge; in other projects they still load and carry their knowledge, just adapt the paths.
- Stormforge's deep reference docs are retrievable from ANY project by absolute path: `C:\Users\Erstr\stormforge\STANDARD.md` (vocabulary/state names/skill routing/settled decisions), `duel-slot-framework\docs\CHARACTER-KEYING-PIPELINE.md` (keying recipe of record), `~/.claude/agents/slot-rnd/AGENT_MEMORY.md` + `CHARACTER-ANIMATION-STANDARD.md`, `frameworks/README.md` (build-base registry).

# SAVE-GLOBAL LAW (Tim, 2026-07-10)
EVERYTHING durable we produce — solved-issue fixes, skills, memories, playbooks, standards — must be
retrievable from a FRESH session in a NEW folder. Default homes: skills → stormforge/.claude/skills
(+ junction into ~/.claude/skills), memories → ~/.claude/memory/ (+ MEMORY.md index line), agent
doctrine → ~/.claude/agents/. Before ending any task that produced durable knowledge, check: "would a
new session in an empty folder find this?" — if not, it isn't saved yet.

# Global cross-project memory (read every session, write here for future projects)
Persistent knowledge shared across ALL projects lives in `~/.claude/memory/`.
- AT SESSION START: read `~/.claude/memory/MEMORY.md` (the one-line index) and treat relevant entries as background context (verify before relying — they reflect what was true when written).
- WHEN YOU LEARN SOMETHING REUSABLE across projects (a hard-won technique, a tool gotcha, a user preference/feedback, a pipeline lesson): save it as a new `.md` file in `~/.claude/memory/` (frontmatter: name / description / metadata.type = user|feedback|project|reference) and add a one-line pointer to `~/.claude/memory/MEMORY.md`. Check for an existing file first — update, don't duplicate.
- Project-specific facts (only relevant to one codebase) still go in that project's own auto-memory; only CROSS-PROJECT knowledge goes in `~/.claude/memory/`.

# DEV-SERVER HYGIENE LAW (Tim, 2026-07-12) — one live server per game
Every time you (or any agent you dispatch) start a localhost dev server (`npm run dev`, vite,
etc.) for a game/project, FIRST close the old server(s) of THAT SAME game so memory isn't
leaked across sessions:
1. Find listening node/vite PIDs: `netstat -ano | findstr LISTENING` → for each candidate PID
   check its COMMAND LINE + working directory (`wmic process where processid=<pid> get commandline`
   or `Get-CimInstance Win32_Process -Filter "ProcessId=<pid>" | Select CommandLine`).
2. Kill ONLY PIDs whose command line points at the same game/project folder you're about to
   serve. NEVER kill by name or port blindly — other projects' servers, other agents' servers
   on neighbouring ports, and sim/vitest pools are OFF-LIMITS (see ~/.claude/memory/node-server-hygiene.md).
3. Then start your own server (prefer `--strictPort` on a known port so stale-vs-fresh is
   unambiguous), and kill your OWN PID in a `finally` when done.
A QA agent that needs a *fresh* build also purges `node_modules/.vite` before restarting.

# Operating manual (read at session start, inhabit throughout)
`~/.claude/OPERATING-MANUAL.md` — the senior-operator craft handoff (written by Fable 5 before the model
transition): how to read requests beneath the words, cut problems along verification lines, rank risk by
blast-radius×silence, verify by re-deriving, label known-vs-guessed, attack your own conclusion, report
answer→reasoning→risk, and the 8 competence-shaped mistakes + the 5-question self-test to run before sending.

# Slop-guard skills (Tim, 2026-08-28 — installed globally, ALWAYS use)
Three vendored skills in `~/.claude/skills/`:
- **stop-slop** + **humanizer** — invoke on ANY user-facing prose you draft (devnotes, Discord posts, README/rules copy, player-facing text): strip AI writing tells, then humanize.
- **install-anti-slop** — vendors opinionated Oxlint rules into a TS/JS repo on request; the skill copy is patched to ALWAYS also enable Oxlint's built-in `complexity` (cyclomatic, max 10) rule.
Sources: github dmmulroy/anti-slop · hardikpandya/stop-slop · blader/humanizer.

# Mobile-portrait UI skill (Tim, 2026-08-28)
`mobile-portrait-ui` (stormforge source, junctioned global) — the Hacksaw portrait grammar for slot mobile UIs + the QA checklist. ALWAYS invoke it when designing, changing, or QA-ing a game's mobile/portrait UI.

# /trailergame (Tim, 2026-09-04) — H3 Max intro trailer for ANY game
`trailergame` (stormforge source, junctioned global) — type `/trailergame` inside a game folder and it runs the
whole YUREII intro flow for THAT game: discover character/backgrounds/logo/lore → rewrite Tim's Sentinel H3 Max
hype sheet for the game (Workflow: 3 drafts · 3 judges · synthesis · preflight) → upload refs to fal → fire 2
takes per shot → dense-sheet QA (spelling, glyphs before the logo, on-model) → patched re-fire → assemble two
32 s intros → README + SendUserFile. Deliverable lives in `<game>/trailer/`. Worked example: `noname/yureii-intro-trailer/`.

# /assetgeneration (Tim, 2026-09-09) — review · build · animate slot art
`assetgeneration` (stormforge source, junctioned global) — `/assetgeneration review <art>` measures whether Tim's
art comes together (keying, palette/register, luminance ladder, headroom for win-glow, silhouettes, light, cohesion
verdict) with a per-item preview; `/assetgeneration build <character image>` builds a WHOLE environment around one
character (bible + grammar from the character → backdrops, frame, symbols, logo, UI, FX, ceremony; one style-lock,
headroom-gated, ladder-measured, cohesion-reviewed, preview); `/assetgeneration animate <symbols>` runs the symbol-fx
roster (symbotty → plateotty/rigotty/gateotty) for tutorial-grade Spine win animations. ALWAYS invoke it when Tim
types `/assetgeneration`, asks "komt mijn art samen", or wants an environment/pack built around a character.

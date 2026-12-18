# MODEL-MAP — historical migration ledger, not current routing policy

Current routing uses tier aliases only. `~/.claude/agents/AGENTS.md` §1 is the sole source of truth:

| Alias | Role |
|---|---|
| `opus` | Orchestration/spec, money and critical paths, geometry/3D/rigging, and full primary verification. |
| `sonnet` | Coding, refactors, and tests. |
| `haiku` | Research, lookups, trivial work, and documentation. |
| `fable` | Targeted diff-only second opinion after primary verification. |

The launcher maps aliases for native and fleet mode; project and agent files do not pin concrete IDs or effort. If a required tier cannot launch, report a blocker. Do not auto-substitute.

The table below is the preserved 2026-09-10 `was`/`now` migration record. Its concrete IDs are historical mapping evidence only and must not be copied into current instructions or agent frontmatter.

| agent file (under ~/.claude/agents/) | was | now |
|---|---|---|
| aliveness-director/prompt.md | claude-fable-5 | claude-fable-5-1 |
| art/asset-curator.md | claude-sonnet-5 | gpt-5.6-luna(high) |
| art/audio-design-director.md | claude-fable-5 | claude-fable-5-1 |
| art/color-palette-curator.md | claude-fable-5 | claude-fable-5-1 |
| art/composition-designer.md | claude-fable-5 | claude-fable-5-1 |
| art/end-to-end-cohesion-reviewer.md | claude-fable-5 | gpt-6-astra(xhigh) |
| art/game-art-director.md | claude-opus-5 | claude-fable-5-1 |
| art/game-feel-engineer.md | claude-fable-5 | gpt-5.6-sol(high) |
| art/lighting-designer.md | claude-fable-5 | claude-fable-5-1 |
| art/material-surface-designer.md | claude-fable-5 | claude-fable-5-1 |
| art/motion-director.md | claude-fable-5 | claude-fable-5-1 |
| art/taste-guardian.md | claude-fable-5 | gpt-6-astra(xhigh) |
| art/theme-composer.md | claude-fable-5 | claude-fable-5-1 |
| fabi.md | claude-opus-5 | claude-fable-5-1 |
| game-asset-generator.md | claude-sonnet-5 | gpt-5.6-luna(high) |
| game-balance-analyst.md | claude-fable-5 | gpt-6-astra(xhigh) |
| game-designer.md | claude-fable-5 | claude-fable-5-1 |
| markt-onderzoek-assistent.md | claude-sonnet-5 | gpt-5.6-luna(high) |
| momo-tokenomics/chief-judge.md | claude-opus-5 | claude-fable-5-1 |
| momo-tokenomics/contract-feasibility-engineer.md | claude-opus-5 | gpt-6-astra(xhigh) |
| momo-tokenomics/floor-dynamics-analyst.md | claude-opus-5 | gpt-6-astra(high) |
| momo-tokenomics/floor-holder-advocate.md | claude-opus-5 | claude-fable-5-1 |
| momo-tokenomics/flywheel-tokenomics-analyst.md | claude-opus-5 | gpt-6-astra(xhigh) |
| momo-tokenomics/nft-market-researcher.md | claude-opus-5 | gpt-5.6-luna(high) |
| momo-tokenomics/nft-rarity-architect.md | claude-opus-5 | gpt-6-astra(xhigh) |
| momo-tokenomics/rare-holder-advocate.md | claude-opus-5 | claude-fable-5-1 |
| momo-tokenomics/red-team-exploit-hunter.md | claude-opus-5 | gpt-6-astra(xhigh) |
| momo-tokenomics/simulation-quant.md | claude-opus-5 | gpt-6-astra(xhigh) |
| momo-tokenomics/token-structuring-counsel.md | claude-opus-5 | gpt-6-astra(high) |
| momo-tokenomics/vault-peg-analyst.md | claude-opus-5 | gpt-6-astra(xhigh) |
| promptotty.md | claude-fable-5 | claude-fable-5-1 |
| qa/swoobz-3d-scene-qa.md | claude-fable-5 | gpt-6-astra(xhigh) |
| qa/swoobz-accessibility-qa.md | claude-fable-5 | gpt-6-astra(xhigh) |
| qa/swoobz-brand-cohesion-qa.md | claude-fable-5 | gpt-6-astra(xhigh) |
| qa/swoobz-casino-fairness-qa.md | claude-fable-5 | gpt-6-astra(xhigh) |
| qa/swoobz-game-flow-qa.md | claude-fable-5 | gpt-6-astra(xhigh) |
| qa/swoobz-game-qa-orchestrator.md | claude-opus-5 | claude-fable-5-1 |
| qa/swoobz-grinding-mechanics-qa.md | claude-fable-5 | gpt-6-astra(xhigh) |
| qa/swoobz-mobile-touch-qa.md | claude-fable-5 | gpt-6-astra(xhigh) |
| qa/swoobz-rg-c5-qa.md | claude-fable-5 | gpt-6-astra(xhigh) |
| qa/swoobz-visual-regression-qa.md | claude-fable-5 | gpt-6-astra(xhigh) |
| slot-rnd/animotty.md | claude-fable-5 | gpt-6-astra(xhigh) |
| slot-rnd/artotty.md | claude-fable-5 | gpt-6-astra(xhigh) |
| slot-rnd/autisk.md | claude-fable-5 | gpt-6-astra(xhigh) |
| slot-rnd/codotty.md | claude-sonnet-5 | gpt-5.6-sol(high) |
| slot-rnd/hotty.md | claude-fable-5 | claude-fable-5-1 |
| slot-rnd/jesse.md | claude-fable-5 | gpt-6-astra(xhigh) |
| slot-rnd/slotty.md | claude-sonnet-5 | gpt-5.6-luna(high) |
| slot-rnd/themotty.md | claude-sonnet-5 | claude-fable-5-1 |
| slot-rnd/verotty.md | claude-fable-5 | gpt-6-astra(xhigh) |
| slot-rnd/wotty.md | claude-sonnet-5 | gpt-5.6-luna(high) |
| symbol-fx/gateotty.md | opus | gpt-6-astra(xhigh) |
| symbol-fx/plateotty.md | opus | gpt-5.6-sol(high) |
| symbol-fx/rigotty.md | opus | gpt-6-astra(high) |
| symbol-fx/symbotty.md | opus | claude-fable-5-1 |
| symbol-fx/teardotty.md | opus | gpt-5.6-luna(max) |

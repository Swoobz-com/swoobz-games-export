# M1 second opinion (second-opinion-hi on Opus 5.5, Jev d-20261107T014940-3807ec), diff-only, v6 9ddd9ab0 -> v7 1de0a4b9
VERDICT: DISAGREE. 0 BLOCKER, 2 MAJOR, 5 MINOR. The agent had no Write tool, so the orchestrator saved its report in substance.

## Agreed with the primary pass
Zone-1 pixel identity (VERDICT:24), default URL (VERDICT:27), F1-F5/F7 (VERDICT:40-45), and rulings A/B4: one shared clock, events gated by blocked() and TW (diff:1061-1069), steam on mt (diff:1410). No load races: abort checks S.ready (diff:404), ready only after buildStatic (diff:543), a late halo is closed (diff:988). The POOLS removal is complete (diff:674-683).

## MAJOR 1: the phone-budget line was marked PASS against a non-budget
- PLAN:67 says the budget is "nog niet bepaald"; VERDICT:31 passes row 7b against zone 1's own 22 MiB.
- Plate crops and decoded bitmaps stay loaded for every ready zone (diff:223; zoneRelease only runs on failure, diff:560-567). Two zones peak at 42.9 MiB.
- The line is OPEN until a budget number is set.

## MAJOR 2: the new manifest fields are unvalidated, giving a half state instead of a dropped zone (PLAN:93; header claim diff:214)
- Unchecked fields: t2Mul, periodMul, capGlowScale, capGlowRadius (diff:604, 1258-1261, 1283-1286); ampScale (diff:604); vent glowAlpha and phaseMs (diff:692, 1422); an unknown pass, an unknown kind, a missing parent (diff:601-602).
- t2Mul 0 -> NaN, and the stems and caps silently vanish. capGlowScale 5 or glowAlpha 2 -> globalAlpha > 1 is ignored, so the glow jumps.
- No fault case covers these (VERDICT:29).

## MINOR
3. A negative jitterMs passes the rest check (diff:707), which breaks the eventAt ±1 search (diff:1001-1012).
4. evStart hashes only the event index, not the zone (diff:997), so cross-zone collisions are built in. The planner only warns (diff:471), while PLAN:95 and 191 put it in M1.
5. The vent lane-alpha field is missing from parseVent (diff:685-693), which PLAN:96 asks for. Undisclosed. Zone 2's ST1 needs it.
6. A throw in the global checks (diff:460, deriveTransientWindow, planAudit) aborts every zone (diff:435), not only the bad one.
7. ZONE_BUILD_MARGIN_PX 160 (diff:250) has no derivation against the halo pad 54, flash radius 78 and the cap glows.

## Flips to AGREE
- MAJOR 1 relabelled OPEN, or a budget set and measured.
- MAJOR 2: range checks that drop the zone, plus a fault case per field.
- MINORs 3-7 may go into the Z2 brief.

# Round 2 re-judge: game-art-director (claude-opus-5-5), 2026-09-28
Jev check (jev-judge-r2.json): C first 0.78 (A 0.12, now 0.10, B 0.00), push first 0.89, obsidian 0.87.

**Ranking: C > A > now > B.** The fixes landed. Stone rims are clean, the painted cracks and dark boulders are back, the walls are darker without going brown or olive, and hotspots stay off the lane (0.3 % within one tile of it). At 1:1, though, C is now almost the same picture as `now`. What you see is slightly darker walls and a slightly brighter cast. The lava barely changes (chroma 97.6 vs 93.5), and the "concentrated bright spots over calmer broad lava" does not come through at game size. A keeps the best lava but its cast goes pale (exposure FAIL on cyan, pink and white). B remains the weakest: violet is at 1.5:1 and the cracks are weakened.

**Warden: obsidian.** It is the only dark figure in the cast, and the gold rim plus red visor make it instantly readable on the lane. Next to the lava, the lava bounce paints its lower robe copper, so there it looks close to bronze. Bronze stays in the same tan family as the white ghost.

**Verdict: one more narrow push before showing the user, then show C next to `now` and A.**
1. **Split the lava into two levels while keeping the cracks** (crack correlation ≥ 0.95). The broad surface goes about −5 L* toward a deeper saturated red-orange (hue ~38, C* ≥ 95). The hotspots, meaning the top ~10 % of pool-interior pixels at least one tile from the lane and built from the painting's own bright crack cells, go about +8 to +10 L* toward yellow-orange (hue ~60-65). Aim for a hotspot-to-broad-lava gap of ≥ 25 L* that you can see at 1x.
2. **Lane only:** lane median L* from 28.3 to about 24-25, pool rims excluded. That lifts violet and cyan against their surround without adding more cast lift, which is where A went pale.
3. **Obsidian warden next to lava:** cap the lava bounce on obsidian to a thin rim on the side facing the lava (about 30 % of the current fill), so the robe stays dark. Keep the gold rim and the visor at full strength.

The walls, tunnel, boulders and cast lift stay as they are in round 2.

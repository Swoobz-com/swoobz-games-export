// PLAYABLE-AFTER-BEATEN gating (phase 23, Tim 2026-07-24). Bosses are registered fighters so the
// campaign can render them in-fight and the Experience can resolve them for RENDERING unconditionally
// (friend-mode peers, campaign fights). But in the charSelect PICK grid a boss is selectable ONLY
// after its campaign node is beaten; until then it occupies a locked mystery "?" tile. This module is
// the ONE place that maps a fighter id to its gating node — derived from the campaign registry
// (CAMPAIGN_NODES.fighterId), never a duplicated table. PURE (no DOM, no React, no storage) so it is
// unit-testable and the gate stays presentation-only (it never touches stakes/payouts/engine).

import { CAMPAIGN_NODES } from '../engine/fightCampaign';

/** The always-available roster fighters — never gated, selectable from a fresh profile.
 *  phase 283 (Tim: "gorvak and volta can't be characters so remove those 2"): the two placeholder
 *  house fighters are gone and these three replace them.
 *  ⚠ `oni-tetsubo` IS node 2's in-fight body (fightCampaign.ts), which would normally gate it. It stays
 *  selectable because this list is checked FIRST in bossNodeId() below — the same "node body that is
 *  nonetheless always selectable" role volta used to fill. Removing it from this list would silently
 *  lock it behind node 2. */
export const ALWAYS_AVAILABLE_FIGHTER_IDS: readonly string[] = [
  'gargoyle-spear',
  'lich-scythe',
  'oni-tetsubo',
];

/** The 1-based campaign node id a fighter is GATED behind, or null when the fighter is not a gated
 *  boss. Single source: it reads CAMPAIGN_NODES.fighterId. An always-available fighter is never a
 *  boss (VOLTA fills many node fighterId slots as the in-fight stand-in, but is always selectable),
 *  and a fighter that no node uses as its enemy is not gated either. */
export function bossNodeId(fighterId: string): number | null {
  if (ALWAYS_AVAILABLE_FIGHTER_IDS.includes(fighterId)) return null;
  const node = CAMPAIGN_NODES.find((n) => n.fighterId === fighterId);
  return node ? node.id : null;
}

/** Whether a fighter is selectable in the charSelect PICK grid, given campaign progress. Always-
 *  available fighters are always selectable; a gated boss is selectable only once its node is beaten.
 *  `beaten[i]` = node i+1 conquered (the same array the campaign persists, corrupt-safe upstream).
 *  A missing/false entry keeps the boss locked. */
export function isFighterSelectable(fighterId: string, beaten: readonly boolean[]): boolean {
  const nodeId = bossNodeId(fighterId);
  if (nodeId == null) return true;
  return beaten[nodeId - 1] === true;
}

/** The INVERSE of bossNodeId: the fighter a node makes newly playable, or null when it makes none.
 *  Beating a node is the game's only character-unlock mechanic (9 of the 12 fighters arrive this way)
 *  and until phase 294 nothing on screen ever said so.
 *
 *  ⚠ It reads `node.fighterId`, NEVER `node.enemy.id`, because fighterId is what isFighterSelectable
 *  actually gates on. KEEP IT THAT WAY EVEN THOUGH NO NODE DIVERGES ANY MORE. Until phase 305 node 2
 *  carried fighterId 'oni-tetsubo' against enemy.id 'kitsune-tanto', an id absent from the FIGHTERS
 *  registry — announcing the enemy id would have handed getFighter() an unknown id, which THROWS by
 *  contract (AGENTS.md), inside the victory render. Phase 305 made every node's two ids agree, so
 *  that specific trap is no longer LIVE and swapping this to `enemy.id` would pass every test today.
 *  It is still wrong: enemy.id is presentation data and fighterId is what the gate reads, so the two
 *  are free to diverge again the moment someone re-skins a node. `rosterGating.test.ts` now forbids
 *  divergence outright, which is what keeps this honest — that test is the tripwire, not node 2.
 *
 *  The bossNodeId round-trip is what makes node 2 correctly return null for free: oni-tetsubo is in
 *  ALWAYS_AVAILABLE_FIGHTER_IDS, so bossNodeId gives null, which is not 2. That keeps the "one place
 *  maps a fighter to its gating node" law — this function adds no second table to drift against. */
export function fighterUnlockedByNode(nodeId: number): string | null {
  const node = CAMPAIGN_NODES.find((n) => n.id === nodeId);
  if (!node) return null;
  return bossNodeId(node.fighterId) === nodeId ? node.fighterId : null;
}

// WI-8 glue (AUDIO-SPEC §B): hands the music and ambience director its closed arguments. NO decisions here: what plays, when it changes,
// what is fetched and how it fades are all src/audio/director.ts (pure) and src/audio/bedDirector.ts (runtime). The argument type is
// EXACT and CLOSED (rgc5Audio (d) pins it both ways): a phase, an arena, two fighter identities and the selectable roster. It carries no
// mode, no node and no amount of any kind, and FightExperience calls it once with the frozen argument text (diff guard rules 7 and 9).
//
// Lifecycle: the first effect forwards every change of the arguments (a repeat of what plays is a no-op inside the director, so the
// StrictMode double effect and every re-render are harmless); the second marks the mount, and its cleanup is the unmount, which the
// director defers by one task so a StrictMode re-mount never fades or restarts the beds. Every call is void and guarded: audio never
// throws into, blocks or delays a render.

import { useEffect } from 'react';
import { getAudioEngine } from '../audio/engine';
import type { ArenaId } from '../audio/director';
import type { AudioPhase } from '../audio/gameAudio';
import type { FighterId } from './useExchangeAudio';

export interface AudioDirectorArgs {
  phase: AudioPhase;
  arenaId: ArenaId;
  p1Id: FighterId;
  p2Id: FighterId | null;
  selectableIds: readonly FighterId[];
}

export function useAudioDirector(args: AudioDirectorArgs): void {
  const { phase, arenaId, p1Id, p2Id, selectableIds } = args;
  // the roster array is rebuilt on every render; its CONTENT is the dependency
  const rosterKey = selectableIds.join('|');
  useEffect(() => {
    try {
      getAudioEngine().beds?.update({ phase, arenaId, p1Id, p2Id, selectableIds });
    } catch {
      // audio never throws into a render
    }
  }, [phase, arenaId, p1Id, p2Id, rosterKey]);
  useEffect(() => {
    let beds: ReturnType<typeof getAudioEngine>['beds'] = null;
    try {
      beds = getAudioEngine().beds ?? null;
      beds?.acquire();
    } catch {
      beds = null;
    }
    return () => {
      try {
        beds?.release();
      } catch {
        // never throw from a cleanup
      }
    };
  }, []);
}

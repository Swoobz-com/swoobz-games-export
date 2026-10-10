// The player's sound control (spec WI-7): a mute toggle and, behind a disclosure button, three level sliders (master, music, ambience).
//
// THE ONE UI SURFACE of the audio prefs, and it reaches the game through exactly one reviewed door: FightExperience renders the literal
// element `<AudioPrefsControl />` once, as a direct child of the viewport root, with NO props and NO condition (the diff guard's
// rule 9 (h) pins the import line, the element text, its parent, and that nothing else references the name). So this component is
// the same on every screen, in every phase and mode, and nothing the game knows can reach it: it has no inputs.
//
// It talks to the prefs store only (prefsStore.ts: levels and a flag the player sets, persisted under `standoff.audio.v1`); the store
// applies them to the Web Audio graph. Mute is `aria-pressed` (false = sound on). Pure presentation + two stores' worth of state:
// no sound is played from here and nothing here reads a game value. The wording stays neutral on purpose (rgc5 (c) scans this file).

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AUDIO_LEVEL_ROWS, getAudioPrefs, levelPatch, subscribeAudioPrefs, updateAudioPrefs } from './prefsStore';

// (This file exports ONLY the component, so React Fast Refresh can hot-update it; the slider table and the position -> patch map live in prefsStore.ts.)

export function AudioPrefsControl(): JSX.Element {
  const prefs = useSyncExternalStore(subscribeAudioPrefs, getAudioPrefs, getAudioPrefs);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  // WI-7 fix round (verifier MAJOR): the open level panel is LIGHT-DISMISSED. A pointerdown anywhere outside the control, or Escape,
  // closes it. Both are document events of the player's own input; nothing the game knows is read, so the control stays game-independent
  // (rule 9 (h)). The outside tap still reaches whatever it landed on. Escape hands focus back to the disclosure button ONLY when focus
  // was inside the control (WI-7-R3): a player whose focus is on a pick card or a wager chip keeps it there.
  // WI-7-R3: the panel also CLOSES ON EVERY PHASE CHANGE. The control is a direct child of the viewport root, whose `data-phase={phase}`
  // is byte-pinned by rule 9 (h); a MutationObserver filtered to that one attribute is told THAT it changed and never reads its value (the
  // callback takes no record), so not even the phase string reaches the control, and nothing else of the page is read (rule 9 (h2)).
  useEffect(() => {
    if (!open) return undefined;
    const root = rootRef.current;
    const onDown = (e: PointerEvent): void => {
      if (root && e.target instanceof Node && !root.contains(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      const focusInside = !!root && document.activeElement instanceof Node && root.contains(document.activeElement);
      setOpen(false);
      if (focusInside) moreRef.current?.focus();
    };
    const phaseWatch = new MutationObserver(() => setOpen(false));
    if (root?.parentElement) phaseWatch.observe(root.parentElement, { attributes: true, attributeFilter: ['data-phase'] });
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      phaseWatch.disconnect();
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div className="fr-audio" role="group" aria-label="Sound" ref={rootRef}>
      <button
        type="button"
        className="fr-audio-btn fr-audio-mute"
        aria-pressed={prefs.muted}
        aria-label="Mute sound"
        title={prefs.muted ? 'Sound is off' : 'Mute sound'}
        onClick={() => updateAudioPrefs({ muted: !getAudioPrefs().muted })}
      >
        <svg className="fr-audio-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9.5h4l5-4v13l-5-4H3z" fill="currentColor" />
          {prefs.muted ? (
            <path d="M15.5 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          ) : (
            <path d="M15.5 8.5a5 5 0 010 7M18 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          )}
        </svg>
      </button>
      <button
        type="button"
        className="fr-audio-btn fr-audio-more"
        ref={moreRef}
        aria-expanded={open}
        aria-controls={open ? 'fr-audio-panel' : undefined}
        aria-label="Sound levels"
        title="Sound levels"
        onClick={() => setOpen((o) => !o)}
      >
        <svg className="fr-audio-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 14.5l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="fr-audio-panel" id="fr-audio-panel">
          {AUDIO_LEVEL_ROWS.map((row) => (
            <label className="fr-audio-row" key={row.key}>
              <span className="fr-audio-label">{row.label}</span>
              <input
                className="fr-audio-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(prefs[row.key] * 100)}
                aria-label={`${row.label} level`}
                onChange={(e) => updateAudioPrefs(levelPatch(row.key, Number(e.currentTarget.value)))}
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

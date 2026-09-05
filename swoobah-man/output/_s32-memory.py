p = r'C:\Users\Erstr\.claude\projects\C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export\memory\MEMORY.md'
s = open(p, 'rb').read().decode('utf-8')
old = '- [Swoobah Man status + handoff pointer](swoobah-man-status.md) — the Pac-Man-shaped Original.'
assert old in s
new = ('- [Swoobah Man status + handoff pointer](swoobah-man-status.md) — the Pac-Man-shaped Original. '
       '**2026-09-05 SESSION 32 CLOSE: THE WHOLE CAST IS IN THE GAME AND ALIVE (thief / warden / rope physics / pellets / four lane-walking ghosts, '
       'tik = lane chase, Mario Party aliveness E1-E6 + idle-break and hit clips), play gate 68/68, camera 13/13; '
       'ALWAYS read `swoobah-man/HANDOFF.md` 🟦 SESSION 32 CLOSE first (run-book, learnings, next: Tim\'s verdicts, rig R3-R5, the fps bisect).**')
s = s.replace(old, new, 1)
open(p, 'wb').write(s.encode('utf-8'))
q = r'C:\Users\Erstr\.claude\projects\C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export\memory\swoobah-man-status.md'
b = open(q, 'rb').read().rstrip(b'\n')
b += ('\n\n**SESSION 32 CLOSE (2026-09-05 21:30): brief written at the top of HANDOFF (🟦). Whole cast in the game and alive; gates 68/68 + 13/13; '
      'fps 14.6 ms avg headed (caches parked, reverted). Next: Tim\'s verdicts on tempo/size/moonlight, rig R3-R5, fps bisect, rope size needs the plate.**\n').encode('utf-8')
open(q, 'wb').write(b)
print('memory ok')

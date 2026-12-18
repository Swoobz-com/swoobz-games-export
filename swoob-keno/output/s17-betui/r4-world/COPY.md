# SWOOB KENO S17 r4 · look D · player-facing copy

The Skill tool was not available in this session. stop-slop and humanizer were applied by hand: short, concrete words, no hype, one name per thing.

## Casing rule (one rule, by role)
- **Controls: Title Case.** Random 5, Clear, Classic / Low / Medium / High, Play Safe, Fair Check, Close, Start 10 Rounds, Start Autoplay.
- **Micro-labels: CAPS, 12 px, tracking .06em.** Only RISK, DEMO CREDITS and BET.
- **Everything else in sentence case:** helper lines, status lines, slate lines and group titles.
- **Words painted on the world, in Lilita One caps:** FIRE, START and STOP on the wheel, plus the title. They are not labels.

## Strings changed from r3
| Where | r3 | r4 | Why |
|---|---|---|---|
| Credits label | `CREDITS` + a `DEMO` pill on the rim | `DEMO CREDITS` (the source is "Demo credits", set in caps by CSS) | DEMO folds into the label. The pill went (judges: it cut into the rim) |
| Tags | `PLAY SAFE`, `FAIR CHECK` (black pills) | `Play Safe`, `Fair Check` on kit wood plates. After a round the seal tag reads `Receipt` | Controls use Title Case |
| FIRE, ready | `FIRE` / `bet 1.00` | `FIRE` | The bet is on the BET plate beside it. "Bet 10.00" left the text-safe circle |
| FIRE, no picks | `FIRE` / `pick first` | `FIRE` (disabled wheel) | The slate already says `Pick up to 10 numbers.` |
| FIRE, low balance | `FIRE` / `low balance` | `FIRE` (disabled wheel) | The slate already says `Balance is below the bet.` |
| FIRE, autoplay ready | `START` / `10 rounds` | `START` | The card's button says `Start 10 Rounds`. The line left the safe circle |
| FIRE, autoplay running | `STOP` / `0 of 10` | `STOP` / `1/10` | One counter: the round being played, the same figure as the draw panel (N24) |
| FIRE, during the draw | `3/10` / `balls` | `FIRE` (dimmed wheel) | The draw panel says the ball count once |
| Draw panel | `Ball 3 of 10` / pegs / `5 numbers · bet 1.00 · Classic` | `Ball 3 of 10` / pegs | The bet is still on screen (the BET plate stays in the draw, N23). The sub-line was a duplicate |
| Draw panel, autoplay | `Autoplay 1 of 10` | `Autoplay 1/10 · ball 3` | The same `k/N` as FIRE |
| Slate, during the draw | `1/7 hit` / `Last ball: 12` / `Pays 0.24 credits now` | `1/7 hit` / `Pays 0.24 credits now` (or `No pay yet`, or `Cannons away` before the first ball) | The newest flag shows the last ball. Its line was a duplicate |
| Pennants before the first round | `1` … `10` | blank canvas | N26: they repeated the board's numbers. A pennant gets its number when its ball lands |
| Autoplay group titles | `ROUNDS`, `STOP AFTER LOSING`, `STOP ON A WIN OF` | `Rounds`, `Loss limit, in bets`, `Stop on a win of, × bet` | Sentence case. Each group now fits one row of chips on a phone |
| Autoplay chips | `1 bet` … `25 bets`, `1× bet` … `10× bet` | `1`, `5`, `10`, `25` and `Off`, `1×`, `2×`, `5×`, `10×` | The unit moved into the title |
| Autoplay checkbox | `STOP ABOVE START` | `Stop above my start balance` | Plain words, sentence case |
| Autoplay buttons | `Start 10 rounds`, `Start autoplay` | `Start 10 Rounds`, `Start Autoplay` | Controls use Title Case |
| Rules lead | 9 lines (it explained the ship marker and the sunk raft twice) | 6 sentences: picks, the 10 balls, hit = chest, flags, the table as × bet, risk, RTP in plain words, demo credits | N27: shorter |

## Unchanged
- The slate's pre-round lines: `Pick up to 10 numbers.`, `2 hits pay your bet back`, `Top pay 36.00 credits`.
- The result lines: `+29.22 credits`, `6 of your 7 hit`, `30.22 back on a 1.00 bet`.
- The risk note: `Classic: 96.2–96.6% paid back` / `over many rounds, not each one`.
- The chart caption: `Captain's Chart · credits back on a 1.00 bet`, plus the desktop RTP line.
- The play-safe card copy.
- The autoplay end messages.

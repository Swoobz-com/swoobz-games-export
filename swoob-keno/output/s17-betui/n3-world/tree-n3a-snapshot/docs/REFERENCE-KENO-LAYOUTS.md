# Referentie: Keno-layouts bij crypto-casino's (Stake, Rainbet + 3 vergelijkbare titels)

Peildatum onderzoek: 2026-09-17. Doel: meetbare feiten en beschrijvingen per UI-element, geen
smaakoordeel — grounding voor de layout-/effectenpas van Swoob Keno (Tim: "gaat vooral om smooth
effecten / transitions").

**Methodologische waarschuwing vooraf.** De meeste "keno review"-sites zijn SEO-content die
generieke, soms foutieve tekst over "klassieke keno" (80 nummers, 20 getrokken) hergebruiken zonder
het actuele productscherm te checken. De technisch betrouwbaarste bronnen zijn hier de
provably-fair-verifiers/analyzers, die de exacte spelparameters moeten reproduceren om te kunnen
verifiëren — die krijgen voorrang boven marketing-achtige reviewteksten waar de twee elkaar
tegenspreken. Dit conflict doet zich bij zowel Stake als Rainbet voor en wordt hieronder expliciet
benoemd, niet stilzwijgend opgelost.

---

## 1. Stake (stake.com Originals Keno)

1. **Board.** 40 nummers in een grid van 8 rijen x 5 kolommen [1][2]. Board staat centraal/prominent
   in het speelvlak; het bedieningspaneel zit als aparte kolom ernaast op desktop (typisch
   Stake-Originals-patroon: paneel links, board rechts/midden) — **niet gevonden**: een bron die de
   exacte links/rechts-positie voor Keno specifiek (in plaats van Stake Originals in het algemeen)
   bevestigt met een schermafbeelding. Verhouding board vs paneel op desktop/mobiel: **niet
   gevonden** in cijfers.
2. **Bedieningspaneel.** Volgorde zoals beschreven: bet amount, een risk-dropdown/-slider (Classic /
   Low / Medium / High) vlak boven de Play-knop, Auto Pick, Play/Bet-knop; een Manual/Auto-tab-structuur
   wordt genoemd voor autobet [1][3]. Knoptaal: "Bet", "Auto Pick", risiconiveaus in het Engels
   ("Classic/Low/Medium/High") [1][3].
3. **Pick-regels.** Kies 1 tot 10 van de 40 nummers ("keno spots"); er worden **10** nummers getrokken
   [4][5][6]. **Bronnen verschillen**: veel reviewsites (o.a. [7][8][9]) beschrijven in plaats daarvan
   80 nummers met 20 trekkingen — dit is het klassieke lottery-keno-format en wijkt af van wat de
   technische provably-fair-verifiers voor Stake's Keno-Original meten. De verifier-bronnen ([4][5][6],
   incl. een opensource-verifier die expliciet Stake/Shuffle/BC.Game/Rollbit/Roobet/Rainbet/Duel
   hetzelfde format toeschrijft [10]) zijn hier leidend: **40 nummers, 10 getrokken**, HMAC-SHA256
   Fisher-Yates-selectie zonder teruglegging. Auto-pick gedrag (random vs "hot numbers"): **niet
   gevonden**.
4. **Pay-ladder.** Getoond als een tabel/rij onderaan het board per hit-count; multiplier per hit
   verandert met risiconiveau, niet met het aantal picks los daarvan — bij "5 picks / Classic" is de
   tabel bijvoorbeeld 0 hits = 0x, 1 = 0,25x, 2 = 1,4x, 3 = 4,1x, 4 = 16,5x, 5 = 36x [11]. Bij High-risk
   levert 0-2 hits doorgaans 0x op; pas vanaf 3+ hits keert het uit [12]. Geraakte tegel licht op met
   een groen diamant-icoon onder het cijfer [13][14]. Kleur van 0x-treden: **niet gevonden**
   (aannemelijk grijs/gedimd, niet bevestigd met bron).
5. **Risk-tiers.** Classic, Low, Medium, High — keuze via een dropdown/slider vlak boven de
   inzet-/Play-knop; wijzigt alleen de multiplier-tabel, niet de trekking zelf [1][3][12].
6. **Reveal-choreografie.** Nummers/tegels "lichten op" bij trekking; exacte tempo in ms, richting
   (van boven?) en of het één-voor-één is: **niet gevonden** in enige geraadpleegde bron. Hit = tegel
   met groen diamant-icoon en cijfer [13]; drawn-maar-niet-gekozen en miss-tegels: kleurcodering
   **niet gevonden** met precisie (één bron noemt enkel "lights up on selection/draw" zonder
   hit/miss-onderscheid [2]). Win/settle-weergave (plaat/banner/popup): **niet gevonden**.
   Verlies-animatie: **niet gevonden**.
7. **Kleurtaal/register.** "Minimalistische donkere tonen" als achtergrond zodat het grid opvalt;
   subtiele animaties bij interactie [2]. Geen mono-cijfer-/typografiedetail gevonden. Donker-glas
   vs flat vs cards: **niet gevonden** met precisie — algemene Stake Originals-registeraanduiding is
   dark-UI met felle accentkleuren, niet Keno-specifiek geverifieerd.
8. **Fairness + delen.** Provably fair via Settings → Fairness (client seed instellen, server-seed-hash
   zien, seed-paar roteren om de vorige seed te onthullen) [15][16]. Elke ronde is achteraf verifieerbaar
   via server seed + client seed + nonce, extern of via derde-partij-tools [10][16]. Of een ronde
   direct "deelbaar" is (share-link/knop) en wat een bonnetje precies toont: **niet gevonden**.
9. **Mobiel.** Portretlay-out, sticky bet-knop, board full-bleed: **niet gevonden** met een
   betrouwbare bron; één (niet-Stake-gerelateerde, mogelijk irrelevante) treffer suggereerde dat
   sommige Stake-achtige spellen tot voor kort vast op landscape draaiden op mobiel, maar dit kon niet
   worden bevestigd tegen een officiële of technisch onderbouwde bron en wordt daarom **niet**
   meegenomen als feit.
10. **RTP + max win.** RTP 99,0% wordt door meerdere reviewbronnen genoemd [4][17]; de
    provably-fair-analyzer noemt "House Edge ~1%" (dus RTP ~99%) als basis, met een spreiding van
    ~96-99% afhankelijk van pick-count en risiconiveau [11][18]. Max win: 1.000x de inzet bij 10/10 hits
    [4][17][19]. Kans op 10/10: ca. 1 op 8,9 miljoen [19].

---

## 2. Rainbet (rainbet.com Originals Keno)

1. **Board.** Nummerpool van 40 (1-40) volgens de provably-fair-verifier van Rainbet zelf [20][21].
   **Bronnen verschillen**: meerdere reviewsites beschrijven in plaats daarvan een grid van 80 nummers
   met 20 trekkingen [22][23] — generieke "klassieke keno"-tekst, niet onderbouwd met de eigen
   verifier-pagina van Rainbet. De verifier-pagina (die de exacte 1-40-selectie moet reproduceren om te
   werken) is hier leidend: **40 nummers, 10 getrokken**. Exacte rijen x kolommen en boardpositie
   (links/rechts/midden) op desktop: **niet gevonden**. Verhouding board vs paneel: **niet gevonden**.
2. **Bedieningspaneel.** Manual- en Auto-modus als aparte tabs; in Manual: tegels selecteren, Auto Pick,
   Clear-optie; Auto-modus met instelbare win/loss-percentages en profit/loss-limieten voor
   opeenvolgende inzetten [24][25]. Exacte volgorde van bet-amount/risk/auto-pick/clear/bet-knop op het
   scherm: **niet gevonden**.
3. **Pick-regels.** 1 tot 10 nummers kiezen, 10 getrokken (zie punt 1 voor het bronconflict over 40 vs
   80). Auto-pick gedrag: instant willekeurige selectie, geen verdere details gevonden.
4. **Pay-ladder.** Vijf risiconiveaus worden genoemd: Classic, Low Risk, Medium Risk, High Risk, Extreme
   [25][26]. In Extreme mode is minimaal 4 hits nodig voor een uitbetaling (3,28x bij 4/10), oplopend tot
   10.000x bij 10/10 [27]. Een volledige multiplier-tabel per risiconiveau/pick-count: **niet gevonden**
   in enige geraadpleegde bron. Hoe de tabel visueel getoond wordt (rij/tegel/tabel) en of hij live
   meebeweegt met het aantal picks: **niet gevonden**.
5. **Risk-tiers.** Classic / Low / Medium / High / Extreme — vijf niveaus, meer dan bij Stake (vier) en
   met een uitgesproken hoog-volatiele Extreme-laag (max 10.000x) [25][26][27]. Locatie van de keuze in
   de UI: **niet gevonden**.
6. **Reveal-choreografie.** "Live draws" worden genoemd zonder tempo/ms-detail; klik op Bet "onthult 10
   willekeurige nummers" [27][28]. Kleurcodering hit/miss/drawn-niet-gekozen, gem/diamond-motief,
   win/settle-scherm, verlies-animatie: **niet gevonden** in enige bron.
7. **Kleurtaal/register.** **Niet gevonden** specifiek voor de Keno-pagina; het enige gevonden
   kleurenpalet betreft de algemene Rainbet-huisstijl (roze/lichtroze/donkerblauw: #ba0963, #dc9cc4,
   #10216e [29]) en kan niet als Keno-schermkleur worden bevestigd.
8. **Fairness + delen.** Provably fair systeem: client seed (door speler aanpasbaar), server seed
   (eerst gehasht getoond, na seed-rotatie onthuld), nonce; verificatie via Bets-pagina → bet-ID →
   "Provably Fair"-link onderaan, of via de aparte pagina rainbet.com/provably-fair/keno [21][30].
   Algoritme: HMAC-SHA512 → uint32-stream → gedeeltelijke Fisher-Yates zonder teruglegging op [1,40] →
   laatste 10 = getrokken ballen [20]. Of een ronde direct deelbaar is en wat een bonnetje toont: **niet
   gevonden**.
9. **Mobiel.** Layout/portretgedrag, sticky bet-knop: **niet gevonden**.
10. **RTP + max win.** RTP-cijfers spreiden sterk tussen bronnen: 95-98% volgens één reviewbron [24], met
    de kanttekening dat Rainbet's Originals in het algemeen géén RTP-percentage in de UI tonen — als
    enige van de negen Originals zonder RTP-weergave terwijl elke third-party slot dat wel doet [31].
    Dit is een **transparantie-kanttekening**, geen bevestigd cijfer. Max win: 1.000x in de reguliere
    tiers, oplopend tot 10.000x in Extreme mode bij 10/10 [26][27].

---

## 3. Roobet (roobet.com Originals Keno)

1. **Board.** 40 nummers, verdeeld "in blokken" [32]. Exacte rijen x kolommen en boardpositie: **niet
   gevonden**.
2. **Bedieningspaneel.** **Niet gevonden** in detail (geen bron beschrijft de volgorde van controls).
3. **Pick-regels.** 1-10 nummers kiezen, 10 nummers getrokken per ronde [32].
4. **Pay-ladder.** Win-kansen worden per risiconiveau getoond ("win chance revealed for each hit and
   risk level"), maar de bron noteert expliciet dat de speler de vertaalslag naar een multiplier zelf
   moet maken — dus geen kant-en-klare multiplier-tabel in de UI, althans niet gevonden [32]. Hoe
   0x-treden eruitzien: **niet gevonden**.
5. **Risk-tiers.** Vier niveaus: Classic, Low, Medium, High. Bij Low is minimaal 3 hits nodig voor een
   uitbetaling, bij High minimaal 5; alle niveaus behalve Classic hebben een max win van 1.000x. De
   trefkansen per aantal hits zijn onafhankelijk van het risiconiveau (bijv. 0/10 hits ≈ 3,54% kans,
   10/10 ≈ 0,00000012%) — het risiconiveau herverdeelt dus alleen de uitbetaling, niet de trekking, wat
   consistent is met hoe Stake en Rainbet risk-tiers hanteren [32].
6. **Reveal-choreografie.** **Niet gevonden** — de geraadpleegde bron meldt expliciet geen animatie-,
   kleur- of reveal-details [32].
7. **Kleurtaal/register.** Algemeen (niet Keno-specifiek) wordt Roobet omschreven als "grote tegels,
   uitgesproken beeldtaal, niets weggestopt in hoeken" zonder dat het chaotisch aanvoelt [33] —
   een sfeeraanduiding, geen kleurcode.
8. **Fairness + delen.** **Niet gevonden** specifiek voor Keno.
9. **Mobiel.** Werkt volgens reviews net zo goed op mobiel als desktop; geen native app, browserversie
   past zich aan zonder visuele fouten; op mobiel zit een vast menu onderaan het scherm voor
   hoofdnavigatie (niet Keno-specifiek) [33][34].
10. **RTP + max win.** RTP: **niet gevonden** ("no information available" volgens de geraadpleegde
    bron) [32]. Max win: $3.000.000 (dit is een bedrag in dollars, geen x-multiplier — vermoedelijk het
    platformbrede winlimiet, niet per se 1.000x/10.000x zoals bij de andere casino's) [32].

---

## 4. BC.Game (Originals Keno)

1. **Board.** 1-10 spots kiesbaar; exacte grid-afmeting (rijen x kolommen, 40 of 80 nummers) en
   boardpositie: **niet gevonden** — geen geraadpleegde bron specificeert de nummerpool-grootte voor
   BC.Game expliciet.
2. **Bedieningspaneel.** De client toont een live-voorbeeld van het verwachte rendement per aantal
   picks ("previews potential returns for your pick count") [35]. Verdere volgorde van controls: **niet
   gevonden**.
3. **Pick-regels.** 1-10 spots; minder picks = stabieler rendement, meer picks = hogere multipliers met
   langere droge periodes [35]. Aantal getrokken nummers: **niet gevonden**.
4. **Pay-ladder.** "Duidelijke paytables" worden genoemd zonder verdere specificatie van de
   weergavevorm [35].
5. **Risk-tiers.** Low, Classic, Medium, High [36][35].
6. **Reveal-choreografie.** **Niet gevonden.**
7. **Kleurtaal/register.** **Niet gevonden.**
8. **Fairness + delen.** Provably fair via client/server seed + nonce, controleerbaar in een
   "Fairness"-paneel [35].
9. **Mobiel.** **Niet gevonden** specifiek voor Keno.
10. **RTP + max win.** RTP-cijfers lopen uiteen tussen bronnen: 99% volgens één bron [36], een spreiding
    van 96-99% volgens een andere die zelf aanraadt het actuele in-game cijfer te checken [35]. Max win:
    **niet gevonden**.

*Ter info (niet in de vergelijkingstabel omdat minder volledig te documenteren dan de vier bovenstaande):*
**Gamdom** Keno: 40-cellen bord, 10 getrokken nummers, 1-10 spots (handmatig of "Random"), vier
risiconiveaus (Classic/Low/Medium/High), max multiplier tot 5.000x bij 10/10 op High risk, RTP door één
bron gesteld op 100% [37][38]. **Shuffle** Keno: onderdeel van de "Originals"-lijn, wordt beschreven als
simpel "pick, draw, payout"-format zonder lange regelset; Shuffle Originals als geheel claimen een
RTP-range van 97,30-99,48%, maar geen Keno-specifiek cijfer gevonden; verdere UI-details **niet
gevonden** [39][40].

---

## Vergelijkingstabel

| | **Stake** | **Rainbet** | **Roobet** | **BC.Game** |
|---|---|---|---|---|
| **Board** | 40 nrs, 8x5 grid [1][2] | 40 nrs (pool bevestigd via verifier) [20]; grid-vorm niet gevonden | 40 nrs "in blokken"; grid-vorm niet gevonden [32] | Grid-vorm en pool-grootte niet gevonden |
| **Boardpositie / paneel-verhouding** | Niet gevonden met precisie (algemeen Stake-patroon: paneel naast board) | Niet gevonden | Niet gevonden | Niet gevonden |
| **Picks** | 1-10 van 40, 10 getrokken (bronnen verschillen: sommige reviews noemen 80/20) [4][5][6] | 1-10 van 40, 10 getrokken (bronnen verschillen: sommige reviews noemen 80/20) [20][21] | 1-10 van 40, 10 getrokken [32] | 1-10 spots; pool/trekking niet gevonden |
| **Risk-tiers** | Classic / Low / Medium / High (4) [1][3] | Classic / Low / Medium / High / Extreme (5) [25][26] | Classic / Low / Medium / High (4) [32] | Low / Classic / Medium / High (4) [36] |
| **Ladder-weergave** | Tabel onder board; voorbeeld 5-pick Classic: 0x-0,25x-1,4x-4,1x-16,5x-36x [11]; verandert met risk + picks | Extreme: min. 4 hits voor payout (3,28x), tot 10.000x bij 10/10 [27]; volledige tabel niet gevonden | Win-kans per hit/risk getoond, geen kant-en-klare multiplier-tabel gevonden [32] | "Duidelijke paytables" genoemd, vorm niet gevonden |
| **Reveal** | Tegels lichten op; tempo/ms niet gevonden; hit = groen diamant-icoon [13][14] | "Live draws"; verder niet gevonden | Niet gevonden (bron meldt expliciet geen animatiedetail) [32] | Niet gevonden |
| **Hit-kleur / motief** | Groen diamant-icoon met cijfer [13][14] | Niet gevonden | Niet gevonden | Niet gevonden |
| **Mobiel** | Niet gevonden met een betrouwbare bron | Niet gevonden | Werkt op mobiel web, geen native app, vast onderaan-menu (algemeen, niet Keno-specifiek) [33][34] | Niet gevonden |
| **RTP** | ~99,0% (spreiding 96-99% per risk/picks) [4][11][17] | Niet in UI getoond (transparantie-kanttekening) [31]; één bron noemt 95-98% [24] | Niet gevonden [32] | Bronnen verschillen: 96-99% [35][36] |
| **Max win** | 1.000x [4][17][19] | 1.000x regulier, 10.000x in Extreme mode [26][27] | $3.000.000 (dollarbedrag, geen x-multiplier) [32] | Niet gevonden |

**Volledigheid van de tabel volgens het verificatiecriterium:** elke cel is gevuld met een feit + bron
óf expliciet "niet gevonden"; Stake en Rainbet zijn qua bronaantal het meest volledig gedocumenteerd van
de vier, al blijft ook daar de precieze reveal-choreografie (ms-tempo) en de mobiele layout onbevestigd.

---

## Opvallende overeenkomst tussen de casino's

Het "klassieke keno" beeld (80 nummers, 20 getrokken) dat in generieke reviewartikelen overheerst, blijkt
bij nadere verificatie via de eigen provably-fair-tools van de platforms NIET te kloppen voor de
Originals-versies van Stake en Rainbet: beide draaien op **40 nummers / 10 getrokken / 1-10 picks**, en
Roobet en Gamdom bevestigen ditzelfde 40/10-format met een onafhankelijke bron per casino [4][5][6][20]
[32][37]. Dit 40/10-format lijkt de facto de crypto-casino-standaard voor "Originals Keno" te zijn (te
onderscheiden van klassiek lottery-keno), vermoedelijk omdat meerdere platforms eenzelfde soort
in-house-enginepatroon delen. Swoob Keno's eigen keuze voor 40/10/10 (vastgelegd in
`swoob-keno/HANDOFF.md` als "Stake canon", Jev-confidence 0,93) sluit dus aan bij wat hier onafhankelijk
is teruggevonden — dat is geen toeval, maar wel voor het eerst extern bevestigd in dit onderzoek.

---

## Wat Swoob Keno nu anders doet

Huidige Swoob Keno-layout (uit `swoob-keno/framework/arcade.css` en `js/game.js`, gecontroleerd
2026-09-17): board 5 kolommen x 8 rijen (40 cellen) gecentreerd in het midden van het scherm,
pillen-vormige controls direct onder het board, een geldstrip onderaan (sticky, met safe-area-inset),
de pay-ladder als horizontale strip/rijenlijst onder het board, precies één classic-tabel (nog geen
risk-tiers), reveal van 340 ms per bal (10 ballen = 3,4 s totaal, met een landings-tween van 320 ms
binnen die stap), en de winplaat verschijnt onder het board.

Tegenover wat hierboven is teruggevonden:

- **Nummerformat:** Swoob Keno's 40/10/10 is niet een afwijking maar precies het format dat Stake en
  Rainbet ook draaien (zie hierboven) — geen aanpassing nodig, wel een sterk argument om dit als
  "industriestandaard" te documenteren i.p.v. als eigen keuze te verantwoorden.
- **Risk-tiers:** alle vier vergelijkbare casino's (Stake, Roobet, BC.Game: 4 niveaus; Rainbet: 5, met
  een Extreme-laag tot 10.000x) hebben meerdere risiconiveaus die dezelfde trekking herverdelen naar een
  andere multiplier-tabel. Swoob Keno heeft dit nog niet (staat als open punt 5 in het eigen HANDOFF).
  Dit is een concreet gat t.o.v. de markt, geen smaakkwestie: spelers van deze platforms verwachten een
  risk-dropdown vlak boven de bet-knop.
- **Ladder-weergave:** bij Stake verandert de tabel zichtbaar mee met het gekozen risiconiveau en
  pick-aantal (bevestigd concreet cijfervoorbeeld [11]); Swoob Keno's enkele classic-tabel is dus
  functioneel een subset van wat de markt toont, niet een ander soort weergave (horizontale strip onder
  het board is niet ongebruikelijk — geen enkele bron weersprak dit patroon, al kon het voor geen van de
  vier casino's als "bevestigd zo" worden vastgesteld door een gebrek aan precieze schermbeschrijvingen).
- **Reveal-tempo:** geen van de onderzochte casino's publiceert een ms-tempo voor de bal-reveal, dus er
  is geen benchmark om Swoob Keno's 340 ms/bal tegen af te zetten — dit blijft een eigen ontwerpkeuze
  zonder extern ijkpunt. Wel bevestigd: Stake toont een expliciet hit-icoon (groene diamant) per tegel
  bij een treffer, wat concreter is dan wat in Swoob Keno's huidige build is gedocumenteerd (geen
  hit-icoon genoemd in het HANDOFF, enkel een pay-table met woorden i.p.v. notatie na jesse's fix).
- **Fairness-locatie:** Stake plaatst de fairness-instellingen achter Settings → Fairness (los van het
  spel zelf), Rainbet achter de Bets-pagina per ronde. Swoob Keno's eigen aanpak (receipt met
  `?verify=`-link die direct de trekking + het geld herleidt, per HANDOFF) is transparanter per ronde dan
  beide referenties, die de speler eerst naar een apart scherm sturen.
- **Transparantie-gat bij Rainbet:** het ontbreken van een zichtbaar RTP-cijfer bij Rainbet Originals
  (in tegenstelling tot elke third-party slot op hetzelfde platform [31]) is een expliciete zwakte die
  Swoob Keno NIET moet overnemen — Swoob Keno's HANDOFF vermeldt al een exact RTP-bereik (96,17-96,55%
  per pick-aantal), wat sterker is dan wat drie van de vier onderzochte casino's laten zien.

---

## Bronnen

1. [Keno Stake Originals Game Review - StakeCasinoBet](https://stakecasino.bet/en/stake-keno-slot-review/) — StakeCasinoBet, ongedateerd (geraadpleegd 2026-09-17)
2. Idem [1] — grid, kleurenschema, achtergrond
3. [Stake Keno Review: How to Play Guide & Strategies for Keno](https://www.jaxon.gg/gambling/stake-com/keno/) — Jaxon.gg (via zoekresultaat-snippet; directe pagina gaf HTTP 410)
4. [Stake Keno Analyzer & Seed Checker](https://stakeanalyzer.live/seed-checker/keno) — Stake Analyzer, geraadpleegd 2026-09-17
5. [github.com/rakestake/provably-fair-verifier](https://github.com/rakestake/provably-fair-verifier) — open-source verifier, beschrijft Stake Keno als Fisher-Yates-shuffle van 40 nummers
6. [Stake Keno Verifier – Provably Fair Checker](https://spindex.net/provably-fair/stake/keno) — Spindex (via zoekresultaat-snippet)
7. [Stake.us Keno Review 2026](https://www.thespike.gg/reviews/stake-us/keno) — TheSpike.gg — noemt 80 nummers/20 getrokken (afwijkend, zie methodologische kanttekening)
8. [Stake Keno July 2026: How to Play & Boost Your Odds](https://www.sportsgrid.com/social-casinos/stake-us-keno) — SportsGrid — noemt 80/20
9. [Stake Keno Game Guide](https://ballislife.com/betting/reviews/stake-us/keno/) — Ballislife — noemt 80/20 voor Stake.us
10. [github.com/rakestake/provably-fair-verifier](https://github.com/rakestake/provably-fair-verifier) — noemt hetzelfde format voor Stake, Shuffle, BC.Game, Rollbit, Roobet, Rainbet, Duel
11. [Stake Keno Calculator | Payout Table, Multipliers & Odds Chart](https://stakeanalyzer.live/payouts/keno) — Stake Analyzer, 5-pick Classic tabel
12. [How to Win in Stake.com Keno: Tips and Strategies](https://medium.com/@teamme/how-to-win-in-stake-com-keno-tips-and-strategies-for-success-a6fb93c144ff) — Medium/Crypto Earnings Network
13. Zoekresultaat-samenvatting op basis van [3] en aanverwante reviewpagina's — groene diamant als hit-indicator (vergelijkbaar met Stake Mines-motief)
14. [Stake Keno Review: How to Play Guide & Strategies for Keno](https://www.jaxon.gg/gambling/stake-com/keno/) — Jaxon.gg
15. [Provable Fairness | Stake Help Center](https://help.stake.us/en/articles/7891166-provable-fairness) — Stake Help Center
16. Zoekresultaat-samenvatting over Settings → Fairness-navigatie (meerdere reviewbronnen consistent)
17. [Stake Originals Guide 2025 | RTP, Max Wins & Exclusive Bonus](https://casinogamesonnet.com/?news=stake-originals%3A-exclusive-in-house-games-at-stake-casino) — CasinoGamesOnNet
18. [Stake Keno Calculator](https://stakeanalyzer.live/payouts/keno) — Stake Analyzer, RTP-range
19. [Stake Keno India: Rules, Payout Table, RTP, Odds & Risk](https://stakelink.in/stake-keno-india/) — StakeLink.in, kans op 10/10
20. [Rainbet Keno verifier — paste seeds, get instant verdict](https://trackersino.com/verify/rainbet-keno) — Trackersino, algoritme + pool-grootte
21. [Keno - Provably Fair](https://rainbet.com/provably-fair/keno) — Rainbet officieel (link gevonden via zoekresultaat; directe fetch gaf HTTP 403)
22. [Rainbet Casino Canada: Games, BOOST20 Code and Player Info](https://rainbettcasino.ca/) — noemt 80 nummers/20 getrokken (afwijkend, zie methodologische kanttekening)
23. [Play Rainbet Keno Pokie with Free Spins at Rainbet Casino](https://rain-bet.net/rainbet-keno/) — noemt eveneens 80-nummer-grid
24. [Rainbet Originals: Our 5 Favorite Rainbet Original Games](https://win.gg/reviews/rainbet/originals/) — Win.gg
25. [Play Keno Online for Real Money at Rainbet](https://rainbet.com/casino/originals/keno) — Rainbet officieel (via zoekresultaat-snippet; directe fetch gaf HTTP 403)
26. Zoekresultaat-samenvatting op basis van [24][25] — vijf risiconiveaus
27. [Rainbet Keno Update: Win up to 10,000x in the New Extreme Mode](https://www.crashgamblingsites.io/en/news/rainbet-keno-mode-extreme-20260518-0001/) — CrashGamblingSites, 2026-05-18
28. Idem [27]
29. [Rainbet casino design web palette](https://colorswall.com/palette/244867) — ColorsWall (algemene huisstijl, niet Keno-scherm-specifiek)
30. [Provably Fair for Rainbet Originals](https://rainbet.com/provably-fair) — Rainbet officieel (via zoekresultaat-snippet)
31. Zoekresultaat-samenvatting — geen van de negen Rainbet Originals toont een RTP-percentage, in tegenstelling tot elke third-party slot op het platform
32. [Roobet Keno Review](https://mesmeric.games/game/roobet-keno-review/) — Mesmeric Games, ongedateerd
33. [Roobet Review 2026: Features, Rewards, & Availability](https://www.bitdegree.org/crypto/roobet-review) — BitDegree
34. [Roobet Casino Review: Honest Insights](https://bitcasinosrank.com/casino/roobet/) — BitCasinosRank
35. [Keno by BC.Game ᐈ Review & How to Win?](https://betting.bc.game/guidebook/slots-reviews/keno/) — BC.Game officiële guidebook
36. [BC.Game Keno Slot Review 2025](https://slotsia.com/en/games/slots/bcgame-keno) — Slotsia
37. Zoekresultaat-samenvatting o.b.v. meerdere Gamdom-reviewbronnen — 40-cellen bord, 10 getrokken, vier risiconiveaus, max 5.000x
38. [Gamdom Review 2026: Trusted Rating, 100% RTP on Originals](https://www.btcgosu.com/bitcoin-casinos/gamdom/) — BTCGOSU
39. [Play Keno | Shuffle - VIP Crypto Casino](https://shuffle.com/games/originals/keno) — Shuffle officieel (via zoekresultaat-snippet)
40. Zoekresultaat-samenvatting o.b.v. Shuffle-reviewbronnen — RTP-range Originals 97,30-99,48%

**Interne bron (geen web-URL):** `swoob-keno/HANDOFF.md` en `swoob-keno/framework/arcade.css` /
`js/game.js` (gecontroleerd 2026-09-17) — huidige Swoob Keno-layout en het "Stake canon"-besluit.

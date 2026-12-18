# Tripo-brief: boot, kist en kanon voor Swoob Keno

Doel: 3D-modellen in Tripo maken die precies in de d14-haven passen. Daarna render ik ze op de camerahoek van het spel en zet ik ze in de game.

Alle referenties staan in `ref/`. Zet wat je exporteert in `out/`.

---

## 1. Hoe het eruit moet zien

Kijk eerst naar `ref/d14-full.jpg`. Dit is de goedgekeurde richting.

| Referentie | Wat het is |
|---|---|
| `ref/d14-boat-a.png`, `-b.png`, `-c.png` | Het spelersbootje op een vlot. Dit is de boot die je maakt. |
| `ref/d14-chest-beach.png` | De schatkist op het strand. Dit is de kist die je maakt. |
| `ref/d14-cannon-left.png`, `-right.png` | Het kanon op de toren. Dit is het kanon dat je maakt. |
| `ref/d14-galleon.png` | Groot schip. Alleen nodig als we later boot-tiers willen. Optioneel. |
| `ref/game-now-*.png` | Wat er nu in het spel zit. Laat zien hoe klein ze op de tegel staan. |
| `ref/game-raft-tile.png` | Eén vlot-tegel (352×320 px). Hier staan boot en kist op. |
| `ref/_contact.png` | Alle d14-uitsneden naast elkaar op één blad. |

**Stijl die overal gelijk moet zijn**
- Gestileerde cartoon-3D, zoals een mobiel piratenspel.
- Dikke, ronde vormen. Zachte randen. Geen scherpe realistische details.
- Warm, verzadigd hout: middenbruin, met lichtere planknaden.
- Metaal: brons (kanonloop), zilver/staal (kistbanden).
- Handgeschilderde textuur, geen fotorealisme.

---

## 2. Instellingen in Tripo

- Gebruik **Image to 3D** met de d14-uitsnede als input. Dat geeft de beste match met de stijl.
- Lukt dat niet goed, gebruik dan **Text to 3D** met de prompt hieronder, en zet de uitsnede erbij als stijlreferentie als Tripo dat toestaat.
- Stijl: kies **Cartoon** of **Stylized** als die optie er is.
- Textuur: aan, hoogste kwaliteit.
- Geen grondplaat, geen water, geen vlot, geen omgeving. Alleen het object.
- Exporteer als **GLB**.
- Maak per object 2 tot 4 varianten en kies de beste. Credits kun je in de Tripo-interface zien.

**Negatief (gebruik als Tripo een negatief veld heeft, of zet het in de prompt als "no …")**

```
photorealistic, realistic wood grain, PBR metal scratches, text, letters, numbers, logo, watermark, base plate, ground, water, raft, island, people, crew, extra flags, broken parts, low-poly faceted, blurry texture
```

---

## 3. De boot (spelersbootje)

**Input-beeld:** `ref/d14-boat-a.png` (of `-c.png`, die heeft het duidelijkste zeil)

**Prompt**

```
small cartoon pirate sloop, stylized mobile game asset, chunky rounded wooden hull in warm mid-brown with lighter plank lines and a row of small gun ports, one short mast with a square black sail showing a white skull and crossbones, small black pennant on top, compact and cute proportions, about as tall as it is long, hand-painted texture, soft rounded edges, isolated object, no water, no base
```

**Moet kloppen**
- Past in een vierkante tegel: ongeveer even hoog als lang (nu 432×488 px).
- Zwart zeil met witte doodskop, goed leesbaar van bovenaf.
- Geen bemanning, geen tekst op de romp.

**Bestandsnaam:** `out/boat.glb`

---

## 4. De kist

**Input-beeld:** `ref/d14-chest-beach.png`

Maak twee versies met dezelfde stijl:

**4a. Kist dicht**

```
cartoon pirate treasure chest, closed lid, stylized mobile game asset, warm brown wooden body and rounded lid, thick silver steel bands and corner caps, small round silver lock plate on the front, chunky rounded proportions, hand-painted texture, isolated object, no base
```

**4b. Kist open met goud**

```
cartoon pirate treasure chest, lid wide open, overflowing with shiny gold coins, a few coins spilling over the front edge, stylized mobile game asset, warm brown wooden body, thick silver steel bands and corner caps, round silver lock plate, chunky rounded proportions, hand-painted texture, isolated object, no base
```

**Moet kloppen**
- Zelfde kist in beide versies: zelfde vorm, kleur en banden.
- Past op één tegel (nu 352×352 px). Het open deksel mag niet veel hoger zijn dan de kist zelf.
- Goud glanst, maar is geen gele vlek: je moet losse munten zien.
- Heeft Tripo een optie om onderdelen apart te maken (parts / segmentation)? Maak dan het **deksel een apart onderdeel**. Dan kan ik het deksel zelf laten openklappen en heb je 4b niet nodig.

**Bestandsnamen:** `out/chest-closed.glb`, `out/chest-open.glb`

---

## 5. Het kanon

**Input-beeld:** `ref/d14-cannon-left.png`

**Prompt**

```
cartoon pirate cannon, stylized mobile game asset, long rounded bronze barrel with two raised rings and a ball knob at the back, sitting on a chunky wooden gun carriage in warm brown with four small wooden wheels and dark metal bolts, hand-painted texture, soft rounded edges, isolated object, no base, no fire, no smoke
```

**Moet kloppen**
- Loop in **brons**, niet grijs en niet zwart. Kijk naar de kleur in de d14-uitsnede.
- Onderstel met vier wielen, zoals in d14.
- Geen vuur en geen rook in het model. Die maakt de rig.
- Heeft Tripo parts / segmentation? Maak dan **loop en onderstel apart**. Dan kan de loop los terugslaan.

**Bestandsnaam:** `out/cannon.glb`

---

## 6. Optioneel: boot-tiers

Alleen als je later drie bootgroottes wilt. Gebruik `ref/d14-galleon.png` voor het grootste schip, en houd dezelfde stijl en kleuren als de boot uit stap 3.

**Bestandsnamen:** `out/boat-tier1.glb`, `out/boat-tier2.glb`, `out/boat-tier3.glb`

---

## 7. Als je klaar bent

1. Zet de GLB-bestanden in `out/` met de namen hierboven.
2. Zeg het in de chat.

Daarna doe ik dit:
- De modellen renderen op de camerahoek van het spel: van schuin boven, licht van rechtsboven, zoals d14.
- Ze uitsnijden op de maten die het spel gebruikt: boot 432×488, kist 352×352, kanon passend op de toren.
- Artotty controleert of ze bij de haven passen.
- Codotty en rigotty bouwen ze in: de kist met openklappend deksel, het kanon met een losse loop voor de terugslag.
- Verotty en de rest van de controles draaien opnieuw voordat je het in het spel ziet.

**Checklist voor jezelf**
- [ ] `out/boat.glb`
- [ ] `out/chest-closed.glb`
- [ ] `out/chest-open.glb` (of kist met apart deksel)
- [ ] `out/cannon.glb` (liefst loop en onderstel apart)
- [ ] Optioneel: `out/boat-tier1/2/3.glb`

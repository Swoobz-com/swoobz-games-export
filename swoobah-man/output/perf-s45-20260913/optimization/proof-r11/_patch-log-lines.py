import io
p = 'output/perf-s45-20260913/optimization/BUILD-LOG-R11.md'
s = io.open(p, encoding='utf-8', newline='').read()
fix = [
    ('`js/xlplay.js:2043-2081`', '`js/xlplay.js:2047-2072`'),
    ('`s41DispScratch` (`:2074`) and `s41DispRimScratch` (`:2078`)', '`s41DispScratch` (`:2066`) and `s41DispRimScratch` (`:2070`)'),
    ('**`s41DispStrip` (`:2466`) builds a record BY CALLING IT**', '**`s41DispStrip` (`:2483`) builds a record BY CALLING IT**'),
    ('`s41DispDrawCopy` (`:2487`)', '`s41DispDrawCopy` (`:2504`)'),
    ('`js/xlplay.js:1313-1321` + `:2477`', '`js/xlplay.js:1313-1321` + `:2493`'),
    ('`js/xlplay.js:2151-2170` (the rejection handler), `:2148` (`rec.dispDecodeDead` refuses to queue a\ndead sheet), `:2504-2517`',
     '`js/xlplay.js:2152-2166` (the rejection handler), `:2136` (`rec.dispDecodeDead` refuses to queue a\ndead sheet), `:2345-2353`'),
    ('`s41DispWantRimDecode` (`:2524`), `s41DispLandRim` (`:2531`)', '`s41DispWantRimDecode` (`:2541`), `s41DispLandRim` (`:2548`)'),
    ('the blit picks it at `:2660-2672`; `s41LavaRim` (`:2695`)', 'the blit picks it at `:2653-2670`; `s41LavaRim` (`:2712`)'),
    ('`s41DispBlitW` (`:1927`) no longer asks', '`s41DispBlitW` (`:2021`) no longer asks'),
    ('What round 11 ships instead (`:2648-2658`)', 'What round 11 ships instead (`:2633-2643`)'),
    ('branch at `:2663`', 'branch at `:2658`'),
    ('`js/xlplay.js:1553-1573` ("WHICH DRAWS RESAMPLE,\nEXACTLY"', '`js/xlplay.js:1548-1567` ("WHICH DRAWS RESAMPLE,\nEXACTLY"'),
    ('plus `:1440-1447` (the phone is\nout of the CACHE, not out of the display PATH) and `:1927-1941`',
     'plus `:1440-1447` (the phone is\nout of the CACHE, not out of the display PATH) and `:2007-2020`'),
    ('`js/xlplay.js:2246` — `s41DispDemandLeft += 1`', '`js/xlplay.js:2233` — `s41DispDemandLeft += 1`'),
    ('(`js/xlplay.js:1663-1671`)', '(`js/xlplay.js:1642-1643`, over the note at `:1636-1641`)'),
]
missing = []
for a, b in fix:
    if a in s:
        s = s.replace(a, b)
    else:
        missing.append(a[:70])
io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('fixed', len(fix) - len(missing), 'missing:', missing)

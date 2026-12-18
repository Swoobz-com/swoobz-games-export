import io
p = 'tools/s45/_probe-dispagree.mjs'
s = io.open(p, encoding='utf-8', newline='').read()

anchor = "    const last = keys['cam3750-f89'] || keys[Object.keys(keys).pop()];"
assert s.count(anchor) == 1

allcells = """    /* ---- S45 ROUND 11: THE ALL-CELLS PASS (verify-r10 blocker 1) ---------------------------
     * Every cell of every record in the warm cache, through the product's own kernel. s41 only:
     * s38 holds no records at all, which the keys above already prove. */
    let cells = null;
    if (cast === 's41') {
      const sheets = await page.evaluate(() => {
        const sh = window.SwoobahCastS41.__sheets(), out = [];
        for (const fig in sh) for (const clip in sh[fig]) for (const skin in sh[fig][clip]) {
          const rec = sh[fig][clip][skin];
          if (!rec || !rec.img || !rec.disp) continue;
          if (rec.disp.some((d) => d && d.img)) out.push([fig, clip, skin]);
        }
        return out;
      });
      cells = { sheets: sheets.length, records: 0, cells: 0, rimCells: 0, ge2: 0, rimGe2: 0, refGe2: 0,
                maxRecVsKer: 0, maxRecVsRef: 0, maxRimRecVsKer: 0, worst: [], perSheet: [] };
      for (const s3 of sheets) {
        const r = await page.evaluate((fig, clip, skin) => {
          const P = window.SwoobahXLPlay, rec = window.SwoobahCastS41.__sheets()[fig][clip][skin];
          const fresh = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
            const g = c.getContext('2d', { willReadFrequently: true });
            g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; return g; };
          const read = (cv, w, h) => cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
          const diff = (a, b) => { let px = 0, mx = 0;
            for (let i = 0; i < a.length; i += 4) { let d = 0;
              for (let c = 0; c < 4; c++) { const v = Math.abs(a[i + c] - b[i + c]); if (v > d) d = v; }
              if (d) { px += 1; if (d > mx) mx = d; } }
            return [px, mx]; };
          const out = { fig, clip, skin, frames: rec.frames, records: 0, cells: 0, rimCells: 0,
                        ge2: 0, rimGe2: 0, refGe2: 0, maxRecVsKer: 0, maxRecVsRef: 0, maxRimRecVsKer: 0, worst: [] };
          for (const d of rec.disp) {
            if (!d || !d.img) continue;
            out.records += 1;
            const cw = d.cellW, ch = d.cellH;
            for (let i = 0; i < rec.frames; i++) {
              const gA = fresh(cw, ch); gA.drawImage(d.img, i * cw, 0, cw, ch, 0, 0, cw, ch);
              const A = gA.getImageData(0, 0, cw, ch).data;
              const K = read(P.__s41DispScratch(rec, i, cw, ch), cw, ch);
              const gR = fresh(cw, ch); gR.drawImage(rec.img, i * rec.cell[0], 0, rec.cell[0], rec.cell[1], 0, 0, cw, ch);
              const R = gR.getImageData(0, 0, cw, ch).data;
              const ak = diff(A, K), ar = diff(A, R);
              out.cells += 1;
              if (ak[1] > out.maxRecVsKer) out.maxRecVsKer = ak[1];
              if (ar[1] > out.maxRecVsRef) out.maxRecVsRef = ar[1];
              if (ak[1] >= 2) out.ge2 += 1;
              if (ar[1] >= 2) out.refGe2 += 1;
              if ((ak[1] >= 2 || ar[1] >= 2) && out.worst.length < 6)
                out.worst.push({ key: d.key, frame: i, recVsKer: ak, recVsRef: ar });
              if (d.rim && d.rimW === cw && d.rimH === ch && rec.rim) {
                const gB = fresh(cw, ch); gB.drawImage(d.rim, i * cw, 0, cw, ch, 0, 0, cw, ch);
                const B2 = gB.getImageData(0, 0, cw, ch).data;
                const K2 = read(P.__s41DispRimScratch(rec, i, cw, ch), cw, ch);
                const bk = diff(B2, K2);
                out.rimCells += 1;
                if (bk[1] > out.maxRimRecVsKer) out.maxRimRecVsKer = bk[1];
                if (bk[1] >= 2) { out.rimGe2 += 1;
                  if (out.worst.length < 8) out.worst.push({ key: d.key, frame: i, rimRecVsKer: bk }); }
              }
            }
          }
          return out;
        }, s3[0], s3[1], s3[2]);
        cells.perSheet.push(r);
        cells.records += r.records; cells.cells += r.cells; cells.rimCells += r.rimCells;
        cells.ge2 += r.ge2; cells.rimGe2 += r.rimGe2; cells.refGe2 += r.refGe2;
        if (r.maxRecVsKer > cells.maxRecVsKer) cells.maxRecVsKer = r.maxRecVsKer;
        if (r.maxRecVsRef > cells.maxRecVsRef) cells.maxRecVsRef = r.maxRecVsRef;
        if (r.maxRimRecVsKer > cells.maxRimRecVsKer) cells.maxRimRecVsKer = r.maxRimRecVsKer;
        for (const w of r.worst) if (cells.worst.length < 40) cells.worst.push({ fig: r.fig, clip: r.clip, skin: r.skin, w });
      }
      console.log('all-cells:', cells.cells, 'body cells +', cells.rimCells, 'rim cells over', cells.records,
        'records / ' + cells.sheets + ' sheets | maxRecVsKer', cells.maxRecVsKer, 'maxRecVsRef', cells.maxRecVsRef,
        'maxRimRecVsKer', cells.maxRimRecVsKer, '| cells >= 2 LSB:', cells.ge2, 'body,', cells.rimGe2, 'rim,', cells.refGe2, 'vs reference');
      if (!cells.cells) report.failures.push('s41 all-cells: no record cells were walked - the pass is vacuous');
      if (cells.maxRecVsKer > LSB_MAX) report.failures.push('s41 all-cells: record vs kernel max |delta| ' + cells.maxRecVsKer + ' on ' + cells.ge2 + ' of ' + cells.cells + ' cells (must be <= ' + LSB_MAX + ')');
      if (cells.maxRecVsRef > LSB_MAX) report.failures.push('s41 all-cells: record vs ONE clean reference resample max |delta| ' + cells.maxRecVsRef + ' on ' + cells.refGe2 + ' of ' + cells.cells + ' cells (must be <= ' + LSB_MAX + ')');
      if (cells.maxRimRecVsKer > LSB_MAX) report.failures.push('s41 all-cells: RIM record vs rim kernel max |delta| ' + cells.maxRimRecVsKer + ' on ' + cells.rimGe2 + ' of ' + cells.rimCells + ' rim cells (must be <= ' + LSB_MAX + ')');
      if (!cells.rimCells && !CONTROL) report.failures.push('s41 all-cells: no RIM record cells were walked - the rim half of the law is vacuous');
    }
"""
s = s.replace(anchor, allcells + anchor)

old = "    report.casts[cast] = { keys, census, errs, recordKeys };"
assert s.count(old) == 1
s = s.replace(old, "    report.casts[cast] = { keys, census, errs, recordKeys, cells };")

old = "        if (!CONTROL && !(census.demandSync > 0)) report.failures.push('s41 census: demandSync 0 — no demanded build ran, so its bounds were not exercised');"
assert s.count(old) == 1
s = s.replace(old, old + """
        /* round 11: the counters the new code is made of, so they are gated and not decoration */
        if (census.decodeDead > 0) report.failures.push('s41 census: decodeDead ' + census.decodeDead + ' - a sheet used up every decode retry on a clean run');
        if (!CONTROL && !(census.scratchBlits > 0)) report.failures.push('s41 census: scratchBlits 0 - the DIRECT arm never went through the kernel, so the agreement test is vacuous');
        if (census.building !== 0) report.failures.push('s41 census: building ' + census.building + ' between paints - a build claim was stranded');""")

old = "            decodeRejected: c.decodeRejected, scratchBlits: c.scratchBlits, keysCap: c.keysCap,"
assert s.count(old) == 1
s = s.replace(old, """            decodeRejected: c.decodeRejected, decodeRetried: c.decodeRetried, decodeDead: c.decodeDead,
            scratchBlits: c.scratchBlits, rimScratchBlits: c.rimScratchBlits, copyCells: c.copyCells,
            rimRecords: c.rimRecords, rimUnproved: c.rimUnproved, rimDeferred: c.rimDeferred,
            rimQueued: c.rimQueued, rimBakeMsMax: c.rimBakeMsMax, evictBy: c.evictBy, keysCap: c.keysCap,
            building: c.building,""")

io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('all-cells pass added')

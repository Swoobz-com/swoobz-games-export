from pathlib import Path
p=Path(r'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/tools/s45/_probe-dispagree.mjs')
s=p.read_text(encoding='utf-8')
old="""      apply(
        "    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);",
        "    var s45LateMutant = /s41DispLateFillOne/.test((new Error()).stack || '');\n    g2.drawImage(img, sx + (s45LateMutant ? 1 : 0), 0, sw, sh, 0, 0, cw, ch);",
        kind + '-late-fill');
"""
new="""      apply(
        "    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);",
        "    var s45LateMutant = /s41DispLateFillOne/.test((new Error()).stack || '');\n    g2.drawImage(img, sx + (s45LateMutant ? 1 : 0), 0, sw, sh, 0, 0, cw, ch);",
        kind + '-late-fill');
      apply(
        "        s41DispFillAll();",
        "        /* nomask PRODUCT control: preserve sparse strips so the broken mask read blits an unfilled cell */",
        kind + '-sparse-record');
"""
assert old in s
s=s.replace(old,new)
old="""              /* round 12: only a FILLED cell is ever drawn from, so only a filled cell is a raster */
              if (d.cells && !d.cells[i]) { out.skipped += 1; continue; }
              const gA = fresh(cw, ch); gA.drawImage(d.img, i * cw, 0, cw, ch, 0, 0, cw, ch);
"""
new="""              /* Normally only a filled cell is a raster. The nomask PRODUCT mutant increments its
               * own counter and deliberately reports an unfilled cell ready; only then the gate reads
               * that blank product cell instead of skipping it. This is product state, not a harness flag. */
              const productNomask = (window.__s45NomaskReads || 0) > 0;
              if (d.cells && !d.cells[i] && !productNomask) { out.skipped += 1; continue; }
              const gA = fresh(cw, ch); gA.drawImage(d.img, i * cw, 0, cw, ch, 0, 0, cw, ch);
"""
assert old in s
s=s.replace(old,new)
p.write_text(s,encoding='utf-8',newline='\n')

from pathlib import Path

p = Path(r"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/tools/s45/_probe-dispagree.mjs")
s = p.read_text(encoding="utf-8")
anchor = "const md5 = (b) => createHash('md5').update(b).digest('hex');\n"
insert = r'''

/* Round 17 H1/R2/R6: controls mutate the served product source from this harness. The shipped
 * js/xlplay.js has no URL switch or gate-only assignment. `nomask` moves ONE product kernel line
 * only when the call is a retained-record or late-bitmap fill; the same unmutated kernel call made
 * by the comparator remains the reference, so full records, late bitmaps and the forced-phone rim
 * all prove that the PRODUCT raster moved. */
function mutantSource(kinds) {
  let src = readFileSync(resolve(GAME, 'js', 'xlplay.js'), 'utf8');
  const apply = (from, to, label) => {
    if (!src.includes(from)) throw new Error(`mutant ${label}: anchor not found`);
    src = src.replace(from, to);
  };
  for (const kind of kinds.filter(Boolean)) {
    if (kind === 'nomask') apply(
      "    g2.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);",
      "    var s45FillMutant = /s41DispCellFill|s41DispLateFillOne/.test((new Error()).stack || '');\n    g2.drawImage(img, sx + (s45FillMutant ? 1 : 0), 0, sw, sh, 0, 0, cw, ch);",
      kind);
    else if (kind === 'strip') apply(
      "      k = s41DispKernel(slot, img, i * rec.cell[0], rec.cell[0], rec.cell[1], d.cellW, d.cellH);\n      if (prove === 1) { s41DispCellProofs += 1; ok = s41DispProvedCell(k, 0, d.cellW, d.cellH); if (ok) s41DispInkProved(rec, slot); }",
      "      k = null;",
      kind);
    else if (kind === 'demandstick') apply(
      "      s41DispInDemandBuild = false;",
      "      /* harness mutant: deliberately strand the product demand-build flag */",
      kind);
    else if (kind === 'forcewant') apply(
      "    return rec.scale > 1 && cw <= rec.cell[0] * S41_DISP_MAX_RATIO;",
      "    return rec.scale > 1;",
      kind);
    else throw new Error(`unknown served-product mutant ${kind}`);
  }
  return src;
}
async function installMutant(page, kinds) {
  const active = kinds.filter(Boolean);
  if (!active.length) return null;
  const src = mutantSource(active);
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    if (new URL(req.url()).pathname === '/js/xlplay.js') {
      req.respond({ status: 200, contentType: 'application/javascript', body: src }).catch(() => {});
    } else req.continue().catch(() => {});
  });
  return md5(Buffer.from(src));
}
'''
assert anchor in s
s = s.replace(anchor, anchor + insert, 1)
old = """    const page = (await browser.pages())[0];
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const query = CONTROL === 'shotsync' ? '&shotsync=on'
      : CONTROL === 'demandstick' ? '&demandstick=on'
      : CONTROL === 'strip' ? '&dispstrip=on'
      : CONTROL === 'nomask' ? '&dispnomask=on' : '';
"""
new = """    const page = (await browser.pages())[0];
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    launch.mutantMd5 = await installMutant(page, ['demandstick', 'strip', 'nomask'].includes(CONTROL) ? [CONTROL] : []);
    const query = (CONTROL === 'shotsync' || CONTROL === 'demandstick') ? '&shotsync=on' : '';
"""
assert old in s
s = s.replace(old, new, 1)
s = s.replace("    if (cast === 's41' && CONTROL !== 'nomask') {", "    if (cast === 's41') {", 1)
s = s.replace("      const r = await page.evaluate(async (st, camMs, controlRounding, controlNoMask) => {", "      const r = await page.evaluate(async (st, camMs, controlRounding) => {", 1)
s = s.replace("          if (!controlNoMask && P.__s41DispWarm) P.__s41DispWarm(true);", "          if (P.__s41DispWarm) P.__s41DispWarm(true);", 1)
s = s.replace("          if (!c || (c.building === 0 && c.queued === 0 && (controlNoMask || (c.fillQueued || 0) === 0))) break;", "          if (!c || (c.building === 0 && c.queued === 0 && (c.fillQueued || 0) === 0)) break;", 1)
s = s.replace("      }, trace[f], cam, CONTROL === 'rounding', CONTROL === 'nomask');", "      }, trace[f], cam, CONTROL === 'rounding');", 1)
s = s.replace("      if (CONTROL !== 'nomask') await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');", "      await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');", 1)
s = s.replace("        const r = await page.evaluate((fig, clip, skin, controlNoMask) => {", "        const r = await page.evaluate((fig, clip, skin) => {", 1)
s = s.replace("              if (!controlNoMask && d.cells && !d.cells[i]) { out.skipped += 1; continue; }", "              if (d.cells && !d.cells[i]) { out.skipped += 1; continue; }", 1)
s = s.replace("        }, s3[0], s3[1], s3[2], CONTROL === 'nomask');", "        }, s3[0], s3[1], s3[2]);", 1)
old = "            const A=g.getImageData(0,0,w,h).data;if(controlNoMask&&out.cells===0)A[0]=A[0]<=253?A[0]+2:A[0]-2;\n"
assert old in s
s = s.replace(old, "            const A=g.getImageData(0,0,w,h).data;\n", 1)
s = s.replace("      late = await page.evaluate((controlNoMask) => {", "      late = await page.evaluate(() => {", 1)
s = s.replace("      }, CONTROL === 'nomask');", "      });", 1)
old = """    const page = (await browser.pages())[0];
    const perrs = []; page.on('pageerror', (e) => perrs.push(e.message));
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
"""
new = """    const page = (await browser.pages())[0];
    const perrs = []; page.on('pageerror', (e) => perrs.push(e.message));
    phoneLaunch.mutantMd5 = await installMutant(page, CONTROL === 'nomask' ? ['forcewant', 'nomask'] : ['forcewant']);
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
"""
assert old in s
s = s.replace(old, new, 1)
old = """    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await sleep(800);
    await page.evaluate('(function(){ if (window.pinDrift) window.pinDrift(0); window.requestAnimationFrame = function(){ return 0; }; })()');
"""
new = """    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await sleep(800);
    await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
    await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c&&c.building===0&&c.queued===0&&(c.fillQueued||0)===0;})()', { timeout: 120000 });
    await page.evaluate('(function(){ if (window.pinDrift) window.pinDrift(0); window.requestAnimationFrame = function(){ return 0; }; })()');
"""
assert old in s
s = s.replace(old, new, 1)
old = "        if (${CONTROL === 'nomask'} && out.cells.length === 0) A[0] = A[0] <= 253 ? A[0] + 2 : A[0] - 2;\n"
assert old in s
s = s.replace(old, "", 1)
old = """      return out;
    })()`);
    const worst = phone.cells.reduce((m, c) => Math.max(m, c.max), 0);
"""
new = """      out.rim = { keys: 0, cells: 0, differing: 0, max: 0, worst: [] };
      for (var fig in sheets) for (var clip in sheets[fig]) for (var skin in sheets[fig][clip]) {
        var rr = sheets[fig][clip][skin], list = rr && rr.disp;
        for (var z = 0; list && z < list.length; z++) {
          var d = list[z]; if (!d || !d.rim || !d.rimCells) continue; out.rim.keys += 1;
          for (var f = 0; f < rr.frames; f++) { if (!d.rimCells[f]) continue;
            var rc = document.createElement('canvas'); rc.width = d.rimW; rc.height = d.rimH;
            var rg = rc.getContext('2d', { willReadFrequently: true });
            rg.drawImage(d.rim, f * d.rimW, 0, d.rimW, d.rimH, 0, 0, d.rimW, d.rimH);
            var RA = rg.getImageData(0, 0, d.rimW, d.rimH).data;
            var RK = P.__s41DispRimScratch(rr, f, d.rimW, d.rimH).getContext('2d', { willReadFrequently: true }).getImageData(0, 0, d.rimW, d.rimH).data;
            var rpx = 0, rmax = 0; for (var qi = 0; qi < RA.length; qi += 4) { var rd = 0;
              for (var ch = 0; ch < 4; ch++) { var rv = Math.abs(RA[qi + ch] - RK[qi + ch]); if (rv > rd) rd = rv; }
              if (rd) { rpx += 1; if (rd > rmax) rmax = rd; } }
            out.rim.cells += 1; if (rmax) out.rim.differing += 1; if (rmax > out.rim.max) out.rim.max = rmax;
            if (rmax && out.rim.worst.length < 8) out.rim.worst.push({ fig: fig, clip: clip, skin: skin, frame: f, px: rpx, max: rmax });
          }
        }
      }
      return out;
    })()`);
    const worst = phone.cells.reduce((m, c) => Math.max(m, c.max), 0);
"""
assert old in s
s = s.replace(old, new, 1)
a = s.index("    /* The phone rim is uncacheable by construction:")
b = s.index("    if (phone.records > 0)", a)
newblock = """    console.log('phone resident rim arm:', phone.rim.keys, 'key(s),', phone.rim.cells, 'filled cells,', phone.rim.differing, 'differing, max', phone.rim.max);
    if (!phone.rim.keys || !phone.rim.cells) report.failures.push('phone rim arm: no resident rim key/cell was compared - the forced-cacheable arm is vacuous');
    if (CONTROL !== 'nomask' && phone.rim.max > LSB_MAX) report.failures.push('phone rim arm: resident rim bitmap vs product scratch max |delta| ' + phone.rim.max + ' (must be <= ' + LSB_MAX + ')');
    if (CONTROL === 'nomask' && phone.rim.differing < 1) report.failures.push('nomask control did not move any resident phone rim cell through the product fill path');
"""
s = s[:a] + newblock + s[b:]
old = "    report.phone = { dpr: phone.dpr, bodyEvidenceLsbMax: PHONE_LSB_MAX, bodyEvidenceWorst: worst, rimUncacheableOneToOne, records: phone.records, cells: phone.cells, errs: perrs };\n"
new = "    report.phone = { dpr: phone.dpr, bodyEvidenceLsbMax: PHONE_LSB_MAX, bodyEvidenceWorst: worst, rim: phone.rim, records: phone.records, cells: phone.cells, errs: perrs };\n"
assert old in s
s = s.replace(old, new, 1)
old = "      if (rimUncacheableOneToOne) report.failures.push('nomask control did not make the phone rim property RED');\n"
assert old in s
s = s.replace(old, "      if (!phone.rim || phone.rim.differing < 1) report.failures.push('nomask control did not make the forced-phone resident rim comparison RED');\n", 1)
p.write_text(s, encoding="utf-8", newline="\n")

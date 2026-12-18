// A2 / A3 / A5 geometry: FIRE vs BET centre, FIRE over board cells, desktop FIRE vs money strip; chart at 10 picks (9/10-hit columns on screen, glyphs inside their cell); tag / share heights; autoplay chip gaps.
import { launch, open, sleep, press, pick, out, shot, R, rnd } from './vlib.mjs';
const vps = process.argv.slice(2); const all = {}; const b = await launch();
const inside = (g, c, pad = 0) => g.l >= c.l - pad && g.r <= c.r + pad && g.t >= c.t - pad && g.b <= c.b + pad;
try {
  for (const vp of vps) {
    const errs = []; const page = await open(b, vp, '', { errors: errs }); const res = { vp, errors: errs };
    const vw = page.viewport().width, vh = page.viewport().height;
    // A2 (0 picks and 10 picks give the same deck; measure after 10 picks below). FIRE coverage of cells: hit-test 9 points per cell.
    await pick(page, [1, 4, 9, 12, 17, 22, 27, 33, 36, 40]); await sleep(700);
    const fire = await R(page, '#v2Fire'), bet = await R(page, '#v2Bet'), strip = await R(page, '#v2Strip'), auto = await R(page, '#v2Auto'), turbo = await R(page, '#v2Turbo');
    res.a2 = { fire, bet, strip, betUnderFire_dx: rnd(bet.cx - fire.cx), fireCx_vs_vw2: rnd(fire.cx - vw / 2), fireBottom_vs_stripTop: strip ? rnd(strip.t - fire.b) : null, autoGapToBet: rnd(bet.l - auto.r), turboGapToBet: rnd(turbo.l - bet.r) };
    res.a2.fireCoversCells = await page.evaluate(() => { const out = []; const f = document.getElementById('v2Fire'); for (const c of document.querySelectorAll('#board .cell')) { const r = c.getBoundingClientRect(); let n = 0; for (const fx of [.1, .5, .9]) for (const fy of [.1, .5, .9]) { const e = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy); if (e && (e === f || f.contains(e))) n++; } if (n) out.push({ n: c.dataset.n, pts: n }); } return out; });
    res.a2.anyOverBoard = await page.evaluate(() => { const out = []; for (const c of document.querySelectorAll('#board .cell')) { const r = c.getBoundingClientRect(); let who = new Set(); for (const fx of [.1, .5, .9]) for (const fy of [.1, .5, .9]) { const e = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy); if (e && !(e === c || c.contains(e))) who.add(e.id || e.className.toString().slice(0, 20) || e.tagName); } if (who.size) out.push({ n: c.dataset.n, who: [...who].join(',') }); } return out; });
    // A3 chart at 10 picks: every non-zero cell inside the chart box AND the viewport; the em/b glyph boxes inside their cell's content box; the reached cell too.
    res.a3 = await page.evaluate(() => {
      const ch = document.getElementById('v2Chart'), cells = document.getElementById('v2Cells'); const cr = ch.getBoundingClientRect(), sr = cells.getBoundingClientRect();
      const vis = e => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getBoundingClientRect().width > 0; };
      const rows = [...cells.querySelectorAll('.v2-cell')].map(c => { const r = c.getBoundingClientRect(); const em = c.querySelector('em'), bb = c.querySelector('b'); const g = n => { if (!n) return null; const q = n.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom, text: n.textContent.trim(), font: getComputedStyle(n).fontSize }; };
        const sc = c.scrollWidth > c.clientWidth + 0.5 || c.scrollHeight > c.clientHeight + 0.5;
        return { em: g(em), b: g(bb), cell: { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }, shown: vis(c), zero: c.classList.contains('lkn-zero'), reach: c.classList.contains('lkn-reach'), overflow: sc, inScroller: r.left >= sr.left - 0.5 && r.right <= sr.right + 0.5 && r.top >= sr.top - 0.5 && r.bottom <= sr.bottom + 0.5, inViewport: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight }; });
      const shown = rows.filter(r => r.shown);
      const glyphCut = shown.filter(r => [r.em, r.b].some(g => g && (g.l < r.cell.l + 1 || g.r > r.cell.r - 1 || g.t < r.cell.t || g.b > r.cell.b)));
      return { dataRows: ch.dataset.rows || '1', cols: cells.style.getPropertyValue('--cols'), scrollerOverflowX: cells.scrollWidth - cells.clientWidth, scrollerOverflowY: cells.scrollHeight - cells.clientHeight, chart: { l: cr.left, t: cr.top, r: cr.right, b: cr.bottom },
        shownCount: shown.length, labels: shown.map(r => (r.em ? r.em.text : '?') + '=' + (r.b ? r.b.text : '?') + (r.reach ? '*' : '')), has9: shown.some(r => r.em && /^9\b/.test(r.em.text)), has10: shown.some(r => r.em && /^10\b/.test(r.em.text)),
        allInScroller: shown.every(r => r.inScroller), allInViewport: shown.every(r => r.inViewport), offScroller: shown.filter(r => !r.inScroller).map(r => r.em && r.em.text), glyphCut: glyphCut.map(r => ({ em: r.em, b: r.b, cell: r.cell })), minCellW: Math.min(...shown.map(r => r.cell.w)), minCellH: Math.min(...shown.map(r => r.cell.h)), fonts: [...new Set(shown.map(r => (r.b ? r.b.font : '') + '/' + (r.em ? r.em.font : '')))] };
    });
    await shot(page, 'a3-chart10-' + vp + '.png');
    // A5 tap targets: the two tags, then #share inside the Fair sheet, then the autoplay chips' gaps
    const safe = await R(page, '#lknSafe'), seal = await R(page, '#lknSeal'), board = await R(page, '#board');
    res.a5 = { lknSafe_h: rnd(safe.h), lknSeal_h: rnd(seal.h), tagBottom_vs_boardTop: rnd(board.t - Math.max(safe.b, seal.b)) };
    await press(page, '#lknSeal'); await sleep(600);
    res.a5.fairOpen = await page.evaluate(() => document.getElementById('dFair').classList.contains('open'));
    const share = await R(page, '#share'); res.a5.share_h = share ? rnd(share.h) : null; res.a5.share_w = share ? rnd(share.w) : null;
    await page.evaluate(() => document.querySelector('#dFair .close').click()); await sleep(500);
    await press(page, '#v2Auto'); await sleep(600);
    res.a5.autoOpen = await page.evaluate(() => !document.getElementById('autoConfig').hidden);
    res.a5.chips = await page.evaluate(() => { const out = []; for (const g of document.querySelectorAll('.auto-config .lkn-chips-r')) { const cs = [...g.querySelectorAll('.lkn-chip')].map(c => c.getBoundingClientRect()); let minGap = 999; for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { const a = cs[i], c = cs[j]; const dx = Math.max(a.left, c.left) - Math.min(a.right, c.right), dy = Math.max(a.top, c.top) - Math.min(a.bottom, c.bottom); const gap = (dx >= 0 && dy < 0) ? dx : (dy >= 0 && dx < 0) ? dy : Math.max(dx, dy); if (gap < minGap) minGap = gap; } out.push({ n: cs.length, minGap: Math.round(minGap * 10) / 10, minH: Math.round(Math.min(...cs.map(c => c.height)) * 10) / 10 }); } return out; });
    await page.evaluate(() => document.getElementById('lknAutoClose').click()); await sleep(300);
    console.log(vp, JSON.stringify({ a2: { dx: res.a2.betUnderFire_dx, fireCells: res.a2.fireCoversCells.length, over: res.a2.anyOverBoard, stripGap: res.a2.fireBottom_vs_stripTop }, a3: { rows: res.a3.dataRows, has9: res.a3.has9, has10: res.a3.has10, inScr: res.a3.allInScroller, inVp: res.a3.allInViewport, cut: res.a3.glyphCut.length, ovX: res.a3.scrollerOverflowX, labels: res.a3.labels }, a5: res.a5 }));
    all[vp] = res; await page.close();
  }
} finally { await b.close(); }
await out('a2a3a5-geo.json', all);

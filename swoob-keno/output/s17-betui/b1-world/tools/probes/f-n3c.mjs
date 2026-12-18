// verotty N3c re-verify probe: F1 autoplay card, F2 chart at 10 picks, F4 pay table, F5 checkbox, N1/N3 eye notes. Own code.
import { launch, open, press, pick, R, out, shot, sleep, rnd } from './vlib.mjs';
const vps = process.argv.slice(2); const all = {}; const b = await launch();
const RR = `const rr = e => { const q = e.getBoundingClientRect(); return { l: Math.round(q.left * 10) / 10, t: Math.round(q.top * 10) / 10, r: Math.round(q.right * 10) / 10, b: Math.round(q.bottom * 10) / 10, w: Math.round(q.width * 10) / 10, h: Math.round(q.height * 10) / 10 }; };
const txt = e => { const rg = document.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect(); return { l: Math.round(t.left * 10) / 10, t: Math.round(t.top * 10) / 10, r: Math.round(t.right * 10) / 10, b: Math.round(t.bottom * 10) / 10 }; };
const W = innerWidth, H = innerHeight; const inView = q => q.t >= -0.5 && q.b <= H + 0.5 && q.l >= -0.5 && q.r <= W + 0.5; const inBox = (q, B) => q.t >= B.t - 0.5 && q.b <= B.b + 0.5 && q.l >= B.l - 0.5 && q.r <= B.r + 0.5;
const who = h => h ? (h.id || h.className.toString().slice(0, 24)) : null;`;
const F1 = new Function(RR + `
const card = document.querySelector('.auto-config'), body = card.querySelector('.lkn-autobody'), fire = document.getElementById('v2Fire'), more = card.querySelector('.lkn-automore'), title = document.getElementById('lknAutoT'), hint = document.getElementById('lknAutoHint');
const cr = rr(card), br = rr(body), fr = rr(fire);
const hitSelf = (e, q) => { const h = document.elementFromPoint((q.l + q.r) / 2, (q.t + q.b) / 2); return { ok: !!h && (h === e || e.contains(h) || (e.tagName === 'INPUT' && h === e.closest('label'))), who: who(h) }; };
const inBody = q => q.t >= br.t - 0.5 && q.b <= br.b + 0.5;
const groups = [...card.querySelectorAll('.lkn-chips')].map(g => ({ title: g.querySelector('.lkn-chips-t').textContent.trim(), chips: [...g.querySelectorAll('.lkn-chip')].map(c => { const q = rr(c); const h = hitSelf(c, q); return { t: c.textContent.trim(), q, inView: inView(q), inBody: inBody(q), hit: h.ok, who: h.who, checked: c.getAttribute('aria-checked') }; }) }));
const cb = document.getElementById('autoStopBalance'), cbq = cb && rr(cb), cbh = cb && hitSelf(cb, cbq), lab = cb && cb.closest('label'), labq = lab && rr(lab);
const close = rr(document.getElementById('lknAutoClose')), go = rr(document.getElementById('lknAutoGo'));
const mcs = getComputedStyle(more), mq = rr(more), tb = txt(title), ht = txt(hint);
let covFire = 0; for (let x = 0.15; x <= 0.86; x += 0.35) for (let y = 0.15; y <= 0.86; y += 0.35) { const h = document.elementFromPoint(fr.l + fr.w * x, fr.t + fr.h * y); if (h && card.contains(h)) covFire++; }
return { W, H, card: cr, body: { l: br.l, t: br.t, r: br.r, b: br.b, w: br.w, h: br.h, clientH: body.clientHeight, scrollH: body.scrollHeight, scrollTop: body.scrollTop, overflowY: getComputedStyle(body).overflowY }, docScroll: document.documentElement.scrollHeight - H, fire: fr, cardBottomToFireTop: Math.round((fr.t - cr.b) * 10) / 10, cardCoversFirePts: covFire,
  more: { display: mcs.display, vis: mcs.visibility, q: mq, inView: inView(mq), text: more.textContent, dataMore: card.hasAttribute('data-more') }, groups,
  check: cb && { q: cbq, hit: cbh.ok, who: cbh.who, inView: inView(cbq), inBody: inBody(cbq), checked: cb.checked, label: labq, labelText: lab && lab.textContent.trim().slice(0, 40) },
  close, go, title: { q: rr(title), text: tb }, hint: { q: rr(hint), text: ht, txt: hint.textContent.trim().slice(0, 50), parentIsCard: hint.parentNode === card, pos: getComputedStyle(hint).position },
  hintOverlapsTitle: ht.l < tb.r && ht.r > tb.l && ht.t < tb.b && ht.b > tb.t, hintToTitleGap: Math.round((ht.l - tb.r) * 10) / 10, hintClipped: hint.scrollWidth > hint.clientWidth + 1 || hint.scrollHeight > hint.clientHeight + 1,
  z: { zone: getComputedStyle(document.querySelector('.bottom-zone')).zIndex, deck: getComputedStyle(document.getElementById('v2')).zIndex, zonePE: getComputedStyle(document.querySelector('.bottom-zone')).pointerEvents },
  tags: ['lknSafe', 'lknSeal'].map(id => { const e = document.getElementById(id); return e && getComputedStyle(e).visibility; }) };`);
const F2 = new Function(RR + `
const ch = document.getElementById('v2Chart'), cells = document.getElementById('v2Cells'), risk = document.getElementById('v2Risk'), fire = document.getElementById('v2Fire'), head = ch.querySelector('.v2-chart-head'), board = document.getElementById('board');
const chq = rr(ch), cq = rr(cells), rq = rr(risk), fq = rr(fire), nw = parseFloat(getComputedStyle(fire, "::before").width) || fq.w, fcx = (fq.l + fq.r) / 2, fcy = (fq.t + fq.b) / 2, paint = { l: fcx - nw / 2, t: fcy - nw / 2, r: fcx + nw / 2, b: fcy + nw / 2, nw };
const hitOf = (c, q) => { const h = document.elementFromPoint((q.l + q.r) / 2, (q.t + q.b) / 2); return h ? ((h === c || c.contains(h)) ? "self" : who(h)) : null; };
const list = [...cells.querySelectorAll('.v2-cell')].map(c => { const q = rr(c), em = c.querySelector('em'), bb = c.querySelector('b'); const eq = em && txt(em), bq = bb && txt(bb); const zero = c.classList.contains('lkn-zero');
  return { label: em && em.textContent.trim(), val: bb && bb.textContent.trim(), zero, display: getComputedStyle(c).display, q, inView: inView(q), inScroller: inBox(q, cq), emq: eq, bq, emCut: eq ? (!inBox(eq, cq) || !inBox(eq, q)) : null, bCut: bq ? (!inBox(bq, cq) || !inBox(bq, q)) : null, hit: hitOf(c, q) }; });
const shown = list.filter(c => !c.zero && c.display !== "none");
const rows = {}; for (const c of shown) { const k = Math.round(c.q.t); (rows[k] = rows[k] || []).push(c); } const rowKeys = Object.keys(rows).map(Number).sort((a, b) => a - b);
let gap12 = null, row1ValB = null, row2LabT = null; if (rowKeys.length === 2) { row1ValB = Math.max(...rows[rowKeys[0]].map(c => c.bq.b)); row2LabT = Math.min(...rows[rowKeys[1]].map(c => c.emq.t)); gap12 = Math.round((row2LabT - row1ValB) * 10) / 10; }
const hcs = getComputedStyle(head), headTxt = head.textContent.trim().split(/\s+/).join(" ");
const bq2 = rr(board), tags = ["lknSafe", "lknSeal", "share"].map(id => { const e = document.getElementById(id); if (!e) return null; const q = rr(e); const h = document.elementFromPoint((q.l + q.r) / 2, (q.t + q.b) / 2); return { id, q, hitSelf: !!h && (h === e || e.contains(h)), who: who(h), gapToBoard: Math.round((bq2.t - q.b) * 10) / 10 }; });
const cellHit = c => { const q = rr(c); const h = document.elementFromPoint((q.l + q.r) / 2, (q.t + q.b) / 2); return { n: c.dataset.n, hitSelf: !!h && (h === c || c.contains(h)), who: who(h), t: q.t, b: q.b }; };
const bc = [...document.querySelectorAll("#board .cell")], topCells = bc.slice(0, 8).map(cellHit), bottomCells = bc.slice(-8).map(cellHit);
return { W, H, dataRows: ch.dataset.rows || "1", cols: cells.style.getPropertyValue("--cols"), chart: chq, scroller: { l: cq.l, t: cq.t, r: cq.r, b: cq.b, w: cq.w, h: cq.h, overflowX: cells.scrollWidth - cells.clientWidth, overflowY: cells.scrollHeight - cells.clientHeight }, risk: rq, fire: fq, paint, nShown: shown.length, nZeroHidden: list.filter(c => c.zero).length, zeroTexts: list.filter(c => c.zero).map(c => c.label + "=" + c.val),
  cells: shown.map(c => ({ label: c.label, val: c.val, inView: c.inView, inScroller: c.inScroller, emCut: c.emCut, bCut: c.bCut, hit: c.hit, t: c.q.t, b: c.q.b, l: c.q.l, r: c.q.r })),
  clearRiskToChart: Math.round((chq.t - rq.b) * 10) / 10, clearChartToFireEl: Math.round((fq.t - chq.b) * 10) / 10, clearChartToPaint: Math.round((paint.t - chq.b) * 10) / 10, clearBoardToRisk: Math.round((rq.t - bq2.b) * 10) / 10, board: bq2,
  rowsN: rowKeys.length, gap12, row1ValB, row2LabT, head: { vis: hcs.visibility, display: hcs.display, text: headTxt, q: rr(head) }, fireW: fq.w, paintW: nw, tags, topCells, bottomCells };`);
const payLayout = root => { const rows = [...document.querySelectorAll(root + " .paytable .row")]; return { present: !!document.querySelector(root), rows: rows.map(r => { const cs = [...r.querySelectorAll(".c")]; const lines = {}; for (const c of cs) { const k = Math.round(c.getBoundingClientRect().top); lines[k] = (lines[k] || 0) + 1; } const n = r.querySelector(".n"); const nq = n && n.getBoundingClientRect(); const fc = cs[0] && cs[0].getBoundingClientRect(); return { n: n && n.textContent.trim(), pills: cs.length, sig: Object.keys(lines).sort((a, b) => a - b).map(k => lines[k]).join("|"), nameOwnLine: nq && fc ? fc.top >= nq.bottom - 0.5 : null, pillW: fc && Math.round(fc.width), cut: cs.some(c => c.scrollWidth > c.clientWidth + 1) }; }) }; };
const sum1 = r => { const g = r.f1.groups; return { card: r.f1.card, body: r.f1.body, fireGap: r.f1.cardBottomToFireTop, coversFire: r.f1.cardCoversFirePts, docScroll: r.f1.docScroll,
  more: r.f1.more.display + "/" + r.f1.more.dataMore, chipsOk: g.map(x => x.title.slice(0, 5) + ":" + x.chips.filter(c => c.hit && c.inView && c.inBody).length + "/" + x.chips.length),
  chipsBad: g.flatMap(x => x.chips.filter(c => !(c.hit && c.inView && c.inBody)).map(c => c.t + ":" + c.who + ":" + JSON.stringify(c.q))),
  check: r.f1.check && { h: r.f1.check.q.h, w: r.f1.check.q.w, hit: r.f1.check.hit, who: r.f1.check.who, inView: r.f1.check.inView, inBody: r.f1.check.inBody },
  close: r.f1.close.h + "x" + r.f1.close.w, go: r.f1.go.h + "x" + r.f1.go.w, hint: { overlap: r.f1.hintOverlapsTitle, gap: r.f1.hintToTitleGap, clipped: r.f1.hintClipped, txt: r.f1.hint.txt, pos: r.f1.hint.pos },
  tap: r.f1tap.allChecked, cbTog: r.f1tap.cbToggled, z: r.f1.z, tags: r.f1.tags }; };
const sum2 = r => { const f2 = r.f2; return { rows: f2.dataRows, cols: f2.cols, nShown: f2.nShown, zero: f2.zeroTexts, ovX: f2.scroller.overflowX, ovY: f2.scroller.overflowY,
  bad: f2.cells.filter(c => !c.inView || !c.inScroller || c.emCut || c.bCut || c.hit !== "self").map(c => c.label + ":" + JSON.stringify(c)), labels: f2.cells.map(c => c.label + "=" + c.val),
  clrRisk: f2.clearRiskToChart, clrFireEl: f2.clearChartToFireEl, clrPaint: f2.clearChartToPaint, boardRisk: f2.clearBoardToRisk, gap12: f2.gap12, head: f2.head.vis + ":" + f2.head.text,
  fireW: f2.fireW, paintW: f2.paintW, chart: f2.chart, tags: f2.tags.map(t => t && t.id + ":" + t.hitSelf + ":" + t.gapToBoard),
  cellsHit: f2.topCells.filter(c => c.hitSelf).length + "/" + f2.topCells.length + "," + f2.bottomCells.filter(c => c.hitSelf).length + "/" + f2.bottomCells.length }; };
const sum4 = r => ({ same: r.f4same, menu: r.f4menu.rows.slice(0, 4).map(x => x.sig), rules: r.f4rules.rows.slice(0, 4).map(x => x.sig), menuW: r.f4menu.rows[1] && r.f4menu.rows[1].pillW, rulesW: r.f4rules.rows[1] && r.f4rules.rows[1].pillW,
  cut: r.f4menu.rows.some(x => x.cut) || r.f4rules.rows.some(x => x.cut), menuPresent: r.f4menu.present, rulesPresent: r.f4rules.present });
for (const vp of vps) {
  const errs = []; const page = await open(b, vp, "", { errors: errs }); const res = { vp, errors: errs }; const vw = page.viewport();
  await press(page, "#v2Auto"); await sleep(900);
  res.f1 = await page.evaluate(F1); await shot(page, "f1-autoplay-" + vp + ".png");
  const chips = await page.evaluate(() => [...document.querySelectorAll(".auto-config .lkn-chip")].map((c, i) => { const q = c.getBoundingClientRect(); return { i, t: c.textContent.trim(), cx: (q.left + q.right) / 2, cy: (q.top + q.bottom) / 2 }; }));
  const taps = [];
  for (const c of chips) { if (vw.hasTouch) await page.touchscreen.tap(c.cx, c.cy); else await page.mouse.click(c.cx, c.cy); await sleep(70); taps.push({ t: c.t, checked: await page.evaluate(i => document.querySelectorAll(".auto-config .lkn-chip")[i].getAttribute("aria-checked"), c.i) }); }
  const cb0 = await page.evaluate(() => document.getElementById("autoStopBalance").checked); const cbr = await R(page, "#autoStopBalance");
  if (vw.hasTouch) await page.touchscreen.tap(cbr.cx, cbr.cy); else await page.mouse.click(cbr.cx, cbr.cy); await sleep(150);
  const cb1 = await page.evaluate(() => document.getElementById("autoStopBalance").checked);
  res.f1tap = { taps, allChecked: taps.every(x => x.checked === "true"), cbToggled: cb0 !== cb1, cb0, cb1 };
  await shot(page, "f1-autoplay-" + vp + "-tapped.png"); res.f1after = await page.evaluate(F1);
  await page.evaluate(() => document.getElementById("lknAutoClose").click()); await sleep(400);
  await pick(page, [1, 4, 9, 12, 17, 22, 27, 33, 36, 40]); await sleep(900);
  res.f2 = await page.evaluate(F2); await shot(page, "f2-chart10-" + vp + ".png");
  await press(page, "#v2Menu"); await sleep(800); res.f4menu = await page.evaluate(payLayout, "#sideDrawer"); await shot(page, "f4-menu-" + vp + ".png");
  await page.evaluate(() => document.getElementById("lknDrawerX").click()); await sleep(400);
  await press(page, "#v2Help"); await sleep(800); res.f4rules = await page.evaluate(payLayout, "#dInfo"); await shot(page, "f4-rules-" + vp + ".png"); await page.keyboard.press("Escape"); await sleep(300);
  const sig = o => JSON.stringify(o.rows.map(r => [r.n, r.pills, r.sig, r.nameOwnLine])); res.f4same = sig(res.f4menu) === sig(res.f4rules);
  all[vp] = res; await page.close();
  console.log(vp, JSON.stringify({ f1: sum1(res), f2: sum2(res), f4: sum4(res), errs: errs.slice(0, 3) }));
}
await out("f-n3c.json", all); await b.close();

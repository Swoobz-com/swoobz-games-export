/* D3: SOUND switch hidden at first paint, 404 case, focus ring, key N, hit target, overlap (gap), layout shift, legend vs BASE.
 * Real clock, real input. node d3.mjs <part>   part: first|block|focus|hit|overlap|shift|legend  -> ../data/d3_<part>.json */
import { launch, open, realClick, save, sleep, nonFav, VPS } from './lib4d.mjs';
const part = process.argv[2]; const R = {};
const FIRST = () => {   /* before page scripts: watch #sfxbtn from the moment it exists, sample every frame until the module is in */
  const S = window.__first = { created: null, samples: [], paint: [], cls: [], loadedAt: null };
  new PerformanceObserver((l) => l.getEntries().forEach((e) => S.paint.push([e.name, Math.round(e.startTime)]))).observe({ type: 'paint', buffered: true });
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => S.cls.push({ v: +e.value.toFixed(5), t: Math.round(e.startTime), src: (e.sources || []).map((s) => (s.node && (s.node.id || s.node.className || s.node.nodeName)) || '?') }))).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}
  const mo = new MutationObserver(() => { const e = document.getElementById('sfxbtn'); if (e && !S.created) { S.created = { t: Math.round(performance.now()), hiddenAttr: e.hasAttribute('hidden'), vis: getComputedStyle(e).visibility }; mo.disconnect(); } });
  mo.observe(document, { childList: true, subtree: true });
  const tick = () => { const e = document.getElementById('sfxbtn'); if (e) { const q = getComputedStyle(e), r = e.getBoundingClientRect(); const has = !!window.SwoobahXLSfx; S.samples.push([Math.round(performance.now()), e.hidden, q.visibility, has, Math.round(r.width * 10) / 10]); if (has && !e.hidden && !S.loadedAt) S.loadedAt = Math.round(performance.now()); } if (S.samples.length < 4000 && !(S.loadedAt && S.samples.length > 30 + S.samples.findIndex((x) => x[0] >= S.loadedAt))) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};
const BOXES = () => {   /* every visible text/leaf box of the page (not canvas, not a wrapper, not the switch) with its gap to the switch */
  const sb = document.getElementById('sfxbtn'), A = sb.getBoundingClientRect();
  const gap = (a, b) => { const dx = Math.max(b.left - a.right, a.left - b.right, 0), dy = Math.max(b.top - a.bottom, a.top - b.bottom, 0); const ov = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.01 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.01; return ov ? -Math.min(Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : Math.hypot(dx, dy); };
  const vis = (e) => { const q = getComputedStyle(e); if (q.display === 'none' || q.visibility === 'hidden' || +q.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const nm = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '');
  const out = [], cont = [];
  document.querySelectorAll('body *').forEach((e) => {
    if (e === sb || sb.contains(e) || ['SCRIPT', 'STYLE', 'CANVAS'].includes(e.tagName) || !vis(e)) return;
    const q = getComputedStyle(e); const ownText = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (e.contains(sb) || (e.children.length && !ownText.length)) { if (e.id || /hud|bet|grp|pad/.test(e.className + '')) { const r = e.getBoundingClientRect(); cont.push([nm(e), Math.round(gap(A, r) * 10) / 10]); } return; }
    const rs = [];
    if (e.children.length) ownText.forEach((n) => { const g = document.createRange(); g.selectNodeContents(n); [...g.getClientRects()].forEach((r) => r.width > 0 && rs.push(r)); }); else rs.push(e.getBoundingClientRect());
    rs.forEach((r) => out.push([nm(e), Math.round(gap(A, r) * 10) / 10, (e.textContent || '').trim().slice(0, 18)]));
  });
  out.sort((x, y) => x[1] - y[1]);
  return { sw: [A.x, A.y, A.width, A.height].map((v) => Math.round(v * 100) / 100), pos: getComputedStyle(sb).position, portrait: document.body.classList.contains('is-portrait'), nearest: out.slice(0, 4), overlaps: out.filter((o) => o[1] < 0), containerGaps: cont.sort((x, y) => x[1] - y[1]).slice(0, 5), n: out.length };
};
const RECTS = () => { const o = {}; document.querySelectorAll('body *').forEach((e, i) => { if (e.id === 'sfxbtn' || ['SCRIPT', 'STYLE'].includes(e.tagName)) return; const r = e.getBoundingClientRect(); o[i + ':' + e.tagName + (e.id ? '#' + e.id : '')] = [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 100) / 100).join(','); }); return o; };
const ready = (p) => p.waitForFunction('window.SwoobahXLSfx&&!document.getElementById("sfxbtn").hidden', { timeout: 60000 });
const cells = [];
for (const env of [false, true]) for (const vp of Object.keys(VPS)) cells.push([env, vp]);

if (part === 'first') {
  for (const env of [false, true]) { const b = await launch(); const p = await b.newPage(); await p.evaluateOnNewDocument(FIRST); await p.setViewport(VPS.p390);
    p.on('console', (m) => (p.__m = p.__m || []).push([m.type(), m.text().slice(0, 100)]));
    await p.goto(`http://127.0.0.1:5494/boardxl.html${env ? '?env=new' : ''}`, { waitUntil: 'networkidle0' }); await ready(p); await sleep(400);
    const f = await p.evaluate(() => window.__first); const pre = f.samples.filter((s) => !s[3]); const post = f.samples.filter((s) => s[3]);
    R[env ? 'env' : 'def'] = { created: f.created, paint: f.paint, cls: f.cls, loadedAt: f.loadedAt, samplesBeforeModule: pre.length, samplesBeforeModuleAtOrAfterFirstPaint: pre.filter((s) => f.paint.length && s[0] >= f.paint[0][1]).length, visibleAfterFirstPaintBeforeModule: pre.filter((s) => f.paint.length && s[0] >= f.paint[0][1] && s[2] !== 'hidden').length,visibleSamplesBeforeModule: pre.filter((s) => s[2] !== 'hidden').length, hiddenAttrBefore: pre.every((s) => s[1] === true), widthWhileHidden: [...new Set(pre.map((s) => s[4]))], samplesAfter: post.length, visibleAfter: post.filter((s) => s[2] === 'visible' && s[1] === false).length, firstSamples: f.samples.slice(0, 3), msgs: nonFav((p.__m || []).map((m) => [m[0], m[1], ''])) }; await b.close(); }
} else if (part === 'block') {
  for (const env of [false, true]) for (const vp of ['d1280', 'p390']) { const b = await launch(); const p = await open(b, { env, vp, pre: '/blk', noWait: true });
    await p.waitForFunction('window.BOARD_XL_READY===true', { timeout: 60000 }); await sleep(2000);
    const s0 = await p.evaluate(() => { const e = document.getElementById('sfxbtn'); return { hidden: e.hidden, vis: getComputedStyle(e).visibility, mod: !!window.SwoobahXLSfx, w: e.getBoundingClientRect().width }; });
    await p.keyboard.press('n'); await p.mouse.click(5, 5); await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await sleep(300);
    const s1 = await p.evaluate(() => { const e = document.getElementById('sfxbtn'); return { hidden: e.hidden, vis: getComputedStyle(e).visibility, aria: e.getAttribute('aria-pressed'), focus: document.activeElement === e }; });
    R[(env ? 'env' : 'def') + '_' + vp] = { s0, s1, msgs: p.__msgs.filter((m) => !/favicon/.test(m[2])), pe: p.__errs, failed: p.__fail.filter((u) => !/favicon/.test(u)) }; await b.close(); }
} else if (part === 'focus') {
  for (const env of [false, true]) for (const vp of ['d1280', 'p390']) { const b = await launch(); const p = await open(b, { env, vp }); await ready(p);
    const cs = () => p.evaluate(() => { const e = document.getElementById('sfxbtn'), q = getComputedStyle(e); return { focused: document.activeElement === e, fv: e.matches(':focus-visible'), outline: q.outlineStyle + ' ' + q.outlineWidth + ' ' + q.outlineColor, off: q.outlineOffset, shadow: q.boxShadow }; });
    const un = await cs(); let tabs = 0, tabOrder = [];
    for (; tabs < 25; tabs++) { await p.keyboard.press('Tab'); const id = await p.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.tagName)); tabOrder.push(id); if (id === 'sfxbtn') break; }
    const fo = await cs();
    const before = await p.evaluate(() => ({ on: SwoobahXLSfx.on(), ph: SwoobahXLPlay.roundState().phase.kind }));
    await p.keyboard.press('Enter'); await sleep(250); const afterEnter = await p.evaluate(() => ({ on: SwoobahXLSfx.on(), aria: sfxbtn.getAttribute('aria-pressed'), ph: SwoobahXLPlay.roundState().phase.kind }));
    await p.keyboard.press('Space'); await sleep(400); const afterSpace = await p.evaluate(() => ({ on: SwoobahXLSfx.on(), aria: sfxbtn.getAttribute('aria-pressed'), ph: SwoobahXLPlay.roundState().phase.kind }));
    await p.keyboard.press('n'); await sleep(250); const afterN = await p.evaluate(() => ({ on: SwoobahXLSfx.on(), aria: sfxbtn.getAttribute('aria-pressed') }));
    R[(env ? 'env' : 'def') + '_' + vp] = { unfocused: un, tabsToReach: tabs + 1, tabOrder, focused: fo, before, afterEnter, afterSpace, afterN, pe: p.__errs, msgs: nonFav(p.__msgs) }; await b.close(); }
} else if (part === 'hit') {
  for (const env of [false, true]) for (const vp of Object.keys(VPS)) { const b = await launch(); const p = await open(b, { env, vp }); await ready(p); await sleep(300);
    R[(env ? 'env' : 'def') + '_' + vp] = await p.evaluate(() => { const e = document.getElementById('sfxbtn'), r = e.getBoundingClientRect(); const pts = [[.5, .5], [.1, .15], [.9, .15], [.1, .85], [.9, .85]].map(([a, c]) => { const t = document.elementFromPoint(r.x + r.width * a, r.y + r.height * c); return t === e || e.contains(t) ? 'self' : (t ? t.tagName + '#' + t.id + '.' + t.className : 'null'); });
      return { h: Math.round(r.height * 100) / 100, w: Math.round(r.width * 100) / 100, x: Math.round(r.x), y: Math.round(r.y), vw: innerWidth, vh: innerHeight, inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, hit: pts, portrait: document.body.classList.contains('is-portrait') }; }); await b.close(); }
} else if (part === 'overlap') {
  for (const [env, vp] of cells) { const b = await launch(); const p = await open(b, { env, vp }); await ready(p); await sleep(500);
    const idle = await p.evaluate(BOXES);
    await realClick(p, '#go'); await sleep(1800); const inRound = await p.evaluate(BOXES);
    let help = null; if (vp.startsWith('p')) { await p.evaluate(() => document.getElementById('helpbtn').click()); await sleep(300); help = await p.evaluate(() => { const h = document.getElementById('helpsheet'), e = document.getElementById('sfxbtn'), r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { sheetDisplay: getComputedStyle(h).display, top: t ? t.tagName + '#' + t.id : null, sheetRect: [h.getBoundingClientRect().y | 0, h.getBoundingClientRect().height | 0] }; }); }
    R[(env ? 'env' : 'def') + '_' + vp] = { idle, inRound, help }; await b.close(); }
} else if (part === 'shift') {
  for (const [env, vp] of cells) {
    { const b = await launch(); const p = await open(b, { env, vp }); await ready(p); await sleep(400);
      const shown = await p.evaluate(RECTS); await p.evaluate(() => { document.getElementById('sfxbtn').hidden = true; }); const hid = await p.evaluate(RECTS);
      await p.evaluate(() => { document.getElementById('sfxbtn').hidden = false; }); const again = await p.evaluate(RECTS);
      const diff = Object.keys(shown).filter((k) => shown[k] !== hid[k] || shown[k] !== again[k]);
      // loaded page vs the page where the module 404s (stays hidden forever)
      const c = await launch(); const q = await open(c, { env, vp, pre: '/blk', noWait: true }); await q.waitForFunction('window.BOARD_XL_READY===true', { timeout: 60000 }); await sleep(1500);
      const blk = await q.evaluate(RECTS); const diff2 = Object.keys(shown).filter((k) => shown[k] !== blk[k]);
      R[(env ? 'env' : 'def') + '_' + vp] = { n: Object.keys(shown).length, toggleMoved: diff.length, toggleDetail: diff.slice(0, 4).map((k) => [k, shown[k], hid[k]]), loadedVsBlockedMoved: diff2.length, loadedVsBlockedDetail: diff2.slice(0, 4).map((k) => [k, shown[k], blk[k]]), nBlk: Object.keys(blk).length }; await b.close(); await c.close(); }
  }
} else if (part === 'legend') {
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  for (const port of [5494, 5496]) { const b = await launch(); const p = await open(b, { port, env: false, vp: 'd1280' }); await sleep(500);
    R[port] = await p.evaluate(() => { const l = document.querySelector('.bet .legend'); return { text: l.textContent.replace(/\s+/g, ' ').trim(), inner: l.innerText.replace(/\s+/g, ' ').trim(), html: l.innerHTML.replace(/\s+/g, ' ').trim() }; }); await b.close(); }
  R.equalText = R[5494].text === R[5496].text; R.equalInner = R[5494].inner === R[5496].inner; R.equalHtml = R[5494].html === R[5496].html;
}
save(`d3_${part}.json`, R);
console.log(JSON.stringify(R).slice(0, 3000));

// AUDIO WI-7-R3 VIEWPORT GATE (qa-audio-ui section VP): what is UNDER the sound control, closed and open, on every gate viewport and phase.
//
// The measurement is an element-at-point grid (the WI-7 verifier's probe, kept): the control is hidden, and over a 5 x 5 grid of each of
// its parts (mute, chevron, panel) document.elementsFromPoint lists every hit-testable element below. Each one is classified:
//   PRESSABLE  a button / link / input / [role=button] / [tabindex] (or inside one), or cursor:pointer
//   MONEY      text whose own words carry a money value or label ($, BANK, PAYS, PAYOUT, STAKE, RTP)
//   TEXT       any other element with its own text
//   PAINT:*    a visible painted box (media, svg, background, border, shadow) that is not a full-screen backdrop
//   (backdrop / full-screen target / empty container / invisible are not findings)
// The rulings (WI-7-R3) this module judges:
//   closed  no PRESSABLE, MONEY, TEXT or PAINT under the mute or the chevron, on every gate viewport and phase;
//   open    no PRESSABLE, MONEY or TEXT under any part during `stake` and `picking` (the timed, money-committing screens); in the other
//           phases the panel is a light-dismiss popover the player opened and MAY cover content, but only where it was measured and
//           accepted (OPEN_COVER_ACCEPTED below); anywhere else a cover is a FAIL too, so a layout change cannot spread it unseen;
//   sizes   both buttons >= 44 x 44, every slider's hit box >= 44 x 44, every part inside the viewport and topmost at its centre.
// WI-7-R4: phone and tablet viewports are applied WITH TOUCH EMULATION (CDP Emulation.setDeviceMetricsOverride mobile:true +
// setTouchEmulationEnabled, live, no reload, so the walk keeps its phase): `(pointer: coarse)` then matches as on a real phone, so the
// PORTRAIT ROTATE CURTAIN (fightProvider PORTRAIT_BLOCK_QUERY) is really up on the portrait viewports, and every interaction on a touch
// viewport is a touchscreen tap. Without this the curtain never appeared and a control lowered UNDER it (V9: z-index 101 -> 50) passed.
// Each probe records whether the curtain is up; the judge requires it up on a portrait viewport and down on every other one, and the
// portrait viewports additionally run the CURTAIN check (curtainCheck): the control is the topmost element over the curtain and real taps
// on it work (mute flips and flips back, the chevron opens a panel whose sliders are on top, and closes it).
// The desktop viewports (1366x768, 1920x1080) stay mouse-driven, without touch.
export const GATE_VIEWPORTS = Object.freeze([
  { key: '844x390', w: 844, h: 390, touch: true },
  { key: '915x412', w: 915, h: 412, touch: true },
  { key: '740x360', w: 740, h: 360, touch: true },
  { key: '667x375', w: 667, h: 375, touch: true },
  { key: '640x300', w: 640, h: 300, touch: true },
  { key: '1024x768', w: 1024, h: 768, touch: true },
  { key: '1366x768', w: 1366, h: 768 },
  { key: '1920x1080', w: 1920, h: 1080 },
  { key: '390x844', w: 390, h: 844, touch: true, portrait: true },
  { key: '412x915', w: 412, h: 915, touch: true, portrait: true },
]);
export const GATE_PHASES = Object.freeze(['title', 'mode', 'campaignMap', 'charSelect', 'stake', 'picking', 'matchEnd']);
export const TIMED_PHASES = Object.freeze(['stake', 'picking']);
/** WI-7-R4: the accepted covers, PER ELEMENT. An entry accepts exactly one finding: its state (open / closed), phase, viewport, the part of
 *  the control (mute / more / panel), the finding's kind and the element it found (the probe's `tag.class.class` descriptor, `glyphs ...`
 *  for a text pass hit). Any other finding, including a NEW element in an accepted (phase, viewport) pair, fails.
 *  The rulings bound what may be listed, and judgeProbe enforces the bounds whatever this list says:
 *    open    (WI-7-R3 2) only a non-timed phase (never stake / picking), any kind;
 *    closed  (WI-7-R4 2) only ART: a PAINT:* kind (the fighter video box, a card background, a frame border), never PRESSABLE / TEXT / MONEY.
 *  Filled from the measured gate run (v7g, 70 samples): 26 OPEN covers, all in non-timed phases, all by the panel the player opened; NO
 *  closed cover at all (no art entry is needed). Every other (state, phase, viewport, part, element) is measured CLEAN and must stay so. */
const openCover = (phase, vps, part, kind, el) => vps.map((vp) => Object.freeze({ state: 'open', phase, vp, part, kind, el }));
const SHORT_PHONES = ['844x390', '915x412', '740x360', '667x375', '640x300'];
export const COVER_ACCEPTED = Object.freeze([
  // the title's tap-anywhere area (PRESS TO BEGIN) on the short phones
  ...openCover('title', SHORT_PHONES, 'panel', 'PRESSABLE', 'div.fr-overlay-content'),
  // the mode screen's lowest plaque at 915x412 (the panel's top edge reaches it on this one viewport)
  ...openCover('mode', ['915x412'], 'panel', 'PRESSABLE', 'button.fr-btn.fr-plaque'),
  // the select screen: the highlighted fighter's tile (its button and its crop), its P1 chip, and the big name plate in the lower-left corner
  ...openCover('charSelect', SHORT_PHONES, 'panel', 'PRESSABLE', 'button.fr-select-tile.fr-select-selected'),
  ...openCover('charSelect', SHORT_PHONES, 'panel', 'PRESSABLE', 'div.fr-select-crop'),
  ...openCover('charSelect', SHORT_PHONES, 'panel', 'TEXT', 'glyphs span.fr-p1-chip'),
  ...openCover('charSelect', ['844x390', '915x412', '740x360', '667x375', '1366x768'], 'panel', 'TEXT', 'glyphs div.fr-select-name'),
]);

/** In-page: the control's parts and everything under them (see the header). Pure measurement; it restores what it touches. */
export function controlProbe() {
  const rect = (r) => ({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) });
  const root = document.querySelector('.fr-audio');
  if (!root) return { present: false };
  const mute = document.querySelector('.fr-audio-mute');
  const more = document.querySelector('.fr-audio-more');
  const panel = document.querySelector('.fr-audio-panel');
  const parts = [['mute', mute], ['more', more], ['panel', panel]].filter((p) => p[1]);
  const vw = innerWidth;
  const vh = innerHeight;
  const area = (r) => Math.max(0, r.width) * Math.max(0, r.height);
  const alpha = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return 0; const p = m[1].split(',').map((s) => parseFloat(s)); return p.length > 3 ? p[3] : 1; };
  const visibleEl = (el) => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return false; } return true; };
  const desc = (el) => { const c = typeof el.className === 'string' ? el.className : (el.getAttribute && el.getAttribute('class')) || ''; return el.tagName.toLowerCase() + (c ? '.' + c.trim().split(/\s+/).slice(0, 2).join('.') : ''); };
  const ownText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
  const pressable = (el) => { const b = el.closest('button, a, input, select, textarea, [role=button], [tabindex]'); if (b && getComputedStyle(b).pointerEvents !== 'none') return true; return getComputedStyle(el).cursor === 'pointer'; };
  const paint = (el, cs) => { const t = el.tagName; if (['IMG', 'CANVAS', 'VIDEO', 'PICTURE'].includes(t)) return 'media'; if (t === 'svg' || t === 'SVG') return 'svg'; if (alpha(cs.backgroundColor) > 0.02) return 'bg'; if (cs.backgroundImage && cs.backgroundImage !== 'none') return 'bgimg'; if (parseFloat(cs.borderTopWidth) > 0 && alpha(cs.borderTopColor) > 0.02 && cs.borderTopStyle !== 'none') return 'border'; if (cs.boxShadow && cs.boxShadow !== 'none') return 'shadow'; return ''; };
  const MONEY = /\$\s?\d|\bBANK\b|\bPAYS?\b|PAYOUT|\bSTAKE\b|\bRTP\b|\d+(?:\.\d+)?x\b/i;
  const prev = root.style.visibility;
  root.style.visibility = 'hidden';
  const under = new Map();
  const fr = [0, 0.25, 0.5, 0.75, 1];
  let points = 0;
  for (const [name, p] of parts) {
    const pr = p.getBoundingClientRect();
    for (const fy of fr) for (const fx of fr) {
      const x = Math.min(vw - 1, Math.max(0, pr.left + 1 + fx * (pr.width - 2)));
      const y = Math.min(vh - 1, Math.max(0, pr.top + 1 + fy * (pr.height - 2)));
      points += 1;
      for (const el of document.elementsFromPoint(x, y)) {
        if (el === document.documentElement || el === document.body || el.id === 'root' || el.classList.contains('fr-viewport')) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none') continue;
        const big = area(el.getBoundingClientRect()) > 0.6 * vw * vh;
        const txt = ownText(el);
        const pa = paint(el, cs);
        let kind;
        if (!visibleEl(el)) kind = 'invisible';
        else if (pressable(el)) kind = big ? 'fullscreen-target' : 'PRESSABLE';
        else if (txt && MONEY.test(txt)) kind = 'MONEY';
        else if (txt) kind = 'TEXT';
        else if (pa) kind = big ? 'backdrop' : 'PAINT:' + pa;
        else kind = 'empty-container';
        const key = name + '|' + kind + '|' + desc(el);
        const rec = under.get(key) || { part: name, kind, el: desc(el), text: txt.slice(0, 30), n: 0 };
        rec.n += 1;
        under.set(key, rec);
      }
    }
  }
  // GLYPH pass: hit-testing skips `pointer-events: none`, and a painted name plate or a money label can carry it. So every visible text
  // node's own glyph boxes (Range client rects, not the element's box) are also intersected with each part: a glyph under the control is
  // TEXT / MONEY whether or not it can be hit.
  for (const [name, p] of parts) {
    const pr = p.getBoundingClientRect();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let tn = walker.nextNode(); tn; tn = walker.nextNode()) {
      const t = tn.textContent.trim();
      const el = tn.parentElement;
      if (!t || !el || root.contains(el)) continue;
      if (!visibleEl(el)) continue;
      const range = document.createRange();
      range.selectNodeContents(tn);
      // a text rect spans the font's whole content area (ascent + descent); with a tight line-height (the select name plate is 0.92) that
      // is several px of empty descent below the ink, so it is clipped VERTICALLY to the text's own element box + 2 px (never horizontally:
      // a nowrap line can overflow its box sideways)
      const er = el.getBoundingClientRect();
      const hit = [...range.getClientRects()].some((g) => {
        const top = Math.max(g.top, er.top - 2);
        const bottom = Math.min(g.bottom, er.bottom + 2);
        return g.width > 0.5 && bottom - top > 0.5 && Math.min(pr.right, g.right) - Math.max(pr.left, g.left) > 0.5 && Math.min(pr.bottom, bottom) - Math.max(pr.top, top) > 0.5;
      });
      if (!hit) continue;
      const kind = MONEY.test(t) ? 'MONEY' : 'TEXT';
      const key = name + '|' + kind + '|glyphs ' + desc(el);
      const rec = under.get(key) || { part: name, kind, el: 'glyphs ' + desc(el), text: t.slice(0, 30), n: 0 };
      rec.n += 1;
      under.set(key, rec);
    }
  }
  root.style.visibility = prev;
  const top = (el) => { const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === el || el.contains(t)); };
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= vw && r.bottom <= vh; };
  return {
    present: true,
    count: document.querySelectorAll('.fr-audio').length,
    vw,
    vh,
    phase: document.querySelector('.fr-viewport')?.getAttribute('data-phase') ?? null,
    curtain: !!document.querySelector('.fr-rotate'),
    open: !!panel,
    expanded: more?.getAttribute('aria-expanded') ?? null,
    points,
    boxes: Object.fromEntries(parts.map(([n, p]) => [n, rect(p.getBoundingClientRect())])),
    onTop: Object.fromEntries(parts.map(([n, p]) => [n, top(p)])),
    inView: parts.every(([, p]) => inView(p)),
    // WI-7-R4: a slider's hit box must be the slider's ALONE: over a 5 x 5 grid inside its box the topmost element is the input itself (a caption or
    // anything else lying in the box swallows the taps that land on it: the round-2 caption made 30 of 225 taps move nothing)
    sliders: [...document.querySelectorAll('.fr-audio-slider')].map((s) => { const r = s.getBoundingClientRect(); let owned = 0; for (const fy of fr) for (const fx of fr) if (document.elementFromPoint(r.left + 1 + fx * (r.width - 2), r.top + 1 + fy * (r.height - 2)) === s) owned += 1; return { label: s.getAttribute('aria-label'), box: rect(r), onTop: top(s), owned, ownedOf: fr.length * fr.length }; }),
    under: [...under.values()],
  };
}

const FINDING_CLOSED = (u) => u.kind === 'PRESSABLE' || u.kind === 'MONEY' || u.kind === 'TEXT' || u.kind.startsWith('PAINT:');
const FINDING_OPEN = (u) => u.kind === 'PRESSABLE' || u.kind === 'MONEY' || u.kind === 'TEXT';

/** Is `e` an allowlist entry for finding `u`? It must name the finding exactly AND sit inside the rulings' bounds (enforced here, not
 *  trusted to the list): open only in a non-timed phase; closed only a PAINT:* (art) kind. */
function entryAccepts(e, u, { vpKey, phase, open }) {
  if (!e || e.state !== (open ? 'open' : 'closed') || e.phase !== phase || e.vp !== vpKey || e.part !== u.part || e.kind !== u.kind || e.el !== u.el) return false;
  if (open) return !TIMED_PHASES.includes(phase);
  return u.kind.startsWith('PAINT:');
}

/** Judge one probe: returns the list of problems (empty = clean) and the covers that were accepted per element (reported, not failed).
 *  `accept` is the allowlist (COVER_ACCEPTED by default; a test passes its own); `portrait` says whether the rotate curtain must be up. */
export function judgeProbe(m, { vpKey, phase, open, portrait = false, accept = COVER_ACCEPTED }) {
  const bad = [];
  const accepted = [];
  if (!m || !m.present || m.count !== 1) return { bad: [`control present=${m?.present} count=${m?.count}`], accepted };
  if (open !== m.open) bad.push(`panel ${m.open ? 'open' : 'closed'}, wanted ${open ? 'open' : 'closed'}`);
  if (m.curtain !== portrait) bad.push(`rotate curtain ${m.curtain ? 'up' : 'down'}, wanted ${portrait ? 'up (a touch phone in portrait)' : 'down'}`);
  for (const n of ['mute', 'more']) {
    const b = m.boxes[n];
    if (!b || b.w < 44 || b.h < 44) bad.push(`${n} button ${b ? `${b.w}x${b.h}` : 'missing'} < 44`);
    if (!m.onTop[n]) bad.push(`${n} button covered at its centre`);
  }
  if (!m.inView) bad.push(`a part leaves the viewport ${JSON.stringify(m.boxes)}`);
  if (open) {
    if (m.sliders.length !== 3) bad.push(`${m.sliders.length} sliders, want 3`);
    for (const s of m.sliders) {
      if (s.box.w < 44 || s.box.h < 44) bad.push(`slider ${s.label} hit box ${s.box.w}x${s.box.h} < 44`);
      if (!s.onTop) bad.push(`slider ${s.label} covered at its centre`);
      if (!(s.ownedOf >= 25 && s.owned === s.ownedOf)) bad.push(`slider ${s.label} owns ${s.owned}/${s.ownedOf} of its hit box (something lies over the input and swallows taps)`);
    }
  }
  const findings = m.under.filter(open ? FINDING_OPEN : FINDING_CLOSED);
  const fmt = (u) => `${u.part}:${u.kind} ${u.el}${u.text ? ` "${u.text}"` : ''} x${u.n}`;
  const refused = [];
  for (const u of findings) {
    if (accept.some((e) => entryAccepts(e, u, { vpKey, phase, open }))) accepted.push(fmt(u));
    else refused.push(fmt(u));
  }
  if (refused.length) bad.push(`${open ? 'OPEN' : 'CLOSED'} control covers ${refused.join(' | ')}`);
  return { bad, accepted };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isOpen = (page) => page.evaluate(() => !!document.querySelector('.fr-audio-panel'));
const cdpOf = new WeakMap();
/** Apply a gate viewport through CDP, LIVE (no reload, the walk keeps its phase): metrics, mobile flag, orientation and touch emulation. */
export async function applyViewport(page, vp) {
  let cdp = cdpOf.get(page);
  if (!cdp) { cdp = await page.createCDPSession(); cdpOf.set(page, cdp); }
  const touch = !!vp.touch;
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: touch, screenOrientation: vp.portrait ? { type: 'portraitPrimary', angle: 0 } : { type: 'landscapePrimary', angle: 90 } });
  await cdp.send('Emulation.setTouchEmulationEnabled', touch ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
}
const centreOf = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; }, sel);
/** A TRUSTED press at the centre of `sel`: a touchscreen tap on a touch viewport, a mouse click otherwise. */
export async function press(page, vp, sel) {
  const b = await centreOf(page, sel);
  if (!b) return false;
  if (vp && vp.touch) await page.touchscreen.tap(b.x, b.y);
  else await page.mouse.click(b.x, b.y);
  return true;
}
/** Set the control's state with TRUSTED presses on its own chevron (a press inside the control never light-dismisses it). */
export async function setOpen(page, want, vp = null) {
  for (let i = 0; i < 3 && (await isOpen(page)) !== want; i += 1) {
    await press(page, vp, '.fr-audio-more');
    await sleep(80);
  }
  return (await isOpen(page)) === want;
}

/** WI-7-R4 CURTAIN CHECK (portrait touch viewports): with the rotate curtain up, the control is the topmost element at the centre of each
 *  button (elementFromPoint, so a curtain painted over it fails), and it TAKES real taps: mute flips aria-pressed and a second tap flips it
 *  back; the chevron opens the panel, every slider is topmost at its centre, and the chevron closes it again. Leaves the state as found. */
export async function curtainCheck(page, vp) {
  const look = () => page.evaluate(() => {
    const top = (sel) => { const el = document.querySelector(sel); if (!el) return false; const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === el || el.contains(t)); };
    return {
      curtain: !!document.querySelector('.fr-rotate'),
      coarse: matchMedia('(pointer: coarse)').matches,
      muteTop: top('.fr-audio-mute'),
      moreTop: top('.fr-audio-more'),
      pressed: document.querySelector('.fr-audio-mute')?.getAttribute('aria-pressed') ?? null,
      open: !!document.querySelector('.fr-audio-panel'),
      slidersTop: [...document.querySelectorAll('.fr-audio-slider')].map((s) => { const r = s.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === s; }),
    };
  });
  const before = await look();
  await press(page, vp, '.fr-audio-mute');
  await sleep(150);
  const afterTap = await look();
  await press(page, vp, '.fr-audio-mute');
  await sleep(150);
  const afterSecond = await look();
  await press(page, vp, '.fr-audio-more');
  await sleep(150);
  const opened = await look();
  await press(page, vp, '.fr-audio-more');
  await sleep(150);
  const closed = await look();
  const ok = before.curtain && before.coarse && before.muteTop && before.moreTop && !before.open
    && afterTap.pressed !== before.pressed && afterSecond.pressed === before.pressed
    && opened.open && opened.curtain && opened.slidersTop.length === 3 && opened.slidersTop.every(Boolean) && !closed.open;
  return { ok, before, afterTap: afterTap.pressed, afterSecond: afterSecond.pressed, opened: { open: opened.open, slidersTop: opened.slidersTop, curtain: opened.curtain }, closedAgain: !closed.open };
}

/** Measure one viewport, closed then open, and leave the control closed. Each sample records the phase it actually saw (`phaseSeen`), so
 *  the caller can discard a sample taken after the phase moved on instead of filing it under the wrong phase. */
export async function measureViewport(page, vp, { phase, shots = null, settleMs = 260 }) {
  await applyViewport(page, vp);
  await sleep(settleMs);
  const out = {};
  for (const open of [false, true]) {
    const ok = await setOpen(page, open, vp);
    const m = await page.evaluate(controlProbe);
    if (shots) await page.screenshot({ path: `${shots}/vp-${vp.key}-${phase}-${open ? 'open' : 'closed'}.png` });
    const j = judgeProbe(m, { vpKey: vp.key, phase, open, portrait: !!vp.portrait });
    if (!ok) j.bad.unshift(`could not ${open ? 'open' : 'close'} the panel with the chevron`);
    const findings = (m.under || []).filter(open ? FINDING_OPEN : FINDING_CLOSED).map((u) => ({ state: open ? 'open' : 'closed', phase, vp: vp.key, part: u.part, kind: u.kind, el: u.el, text: u.text }));
    out[open ? 'open' : 'closed'] = { ...j, phaseSeen: m.phase, curtain: m.curtain, under: m.under, findings, boxes: m.boxes, sliders: m.sliders };
  }
  await setOpen(page, false, vp);
  if (vp.portrait) {
    out.curtainCheck = await curtainCheck(page, vp);
    out.curtainCheck.phaseSeen = await page.evaluate(() => document.querySelector('.fr-viewport')?.getAttribute('data-phase') ?? null);
  }
  return out;
}

/** Walk title -> mode -> campaignMap -> charSelect -> stake -> picking -> matchEnd from a fresh title screen, measuring every gate viewport
 *  closed and open on each. Navigation happens at the base viewport with trusted clicks; the picking samples are taken inside the shot
 *  clock (a sample whose phase moved on is discarded and re-taken on the next picking). Returns the rows plus what could not be measured. */
export async function runViewportGate(page, { trustedClick, difficulty = 'WARDEN', base = { w: 1440, h: 900 }, shots = null, log = () => {}, budgetMs = 300000 }) {
  const rows = [];
  const missing = [];
  const phase = () => page.evaluate(() => document.querySelector('.fr-viewport')?.getAttribute('data-phase') ?? null);
  const atBase = async () => { await applyViewport(page, { w: base.w, h: base.h }); await sleep(250); };
  const waitPhase = async (want, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if ((await phase()) === want) return true; await sleep(100); } return false; };
  const all = async (ph) => {
    if ((await phase()) !== ph) { missing.push(`${ph}: not reached (phase ${await phase()})`); return; }
    for (const vp of GATE_VIEWPORTS) rows.push({ vp: vp.key, phase: ph, ...(await measureViewport(page, vp, { phase: ph, shots })) });
    await atBase();
  };
  await atBase();
  await all('title');
  await trustedClick(page, 'PRESS TO BEGIN', { wait: 900 });
  await waitPhase('mode');
  await all('mode');
  await trustedClick(page, 'CONQUEST MAP', { wait: 1200 });
  await waitPhase('campaignMap');
  await all('campaignMap');
  await trustedClick(page, 'BACK', { wait: 900 });
  await waitPhase('mode');
  await trustedClick(page, difficulty, { wait: 1200 });
  await waitPhase('charSelect');
  await all('charSelect');
  await trustedClick(page, 'CONFIRM', { wait: 1000 });
  await waitPhase('stake');
  await all('stake');
  // L5a AUTO-CLOSE, keyboard path: open the panel, move focus to the STAKE button WITHOUT a pointer (programmatic focus, so the outside-tap
  // light-dismiss cannot be what closes it), check it is still open (positive control), then commit with Enter: the phase changes, the panel
  // must close on that alone.
  const autoClose = {};
  {
    await setOpen(page, true);
    const focused = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((e) => /STAKE \$/.test(e.textContent || '') && !e.closest('.fr-audio'));
      if (!b) return null;
      b.focus();
      return document.activeElement === b ? b.textContent.trim() : null;
    });
    const before = { open: await isOpen(page), phase: await phase() };
    if (focused) await page.keyboard.press('Enter');
    let after = null;
    for (let i = 0; i < 40; i += 1) { await sleep(50); const ph = await phase(); if (ph !== 'stake') { await sleep(150); after = { open: await isOpen(page), phase: ph, expanded: await page.evaluate(() => document.querySelector('.fr-audio-more')?.getAttribute('aria-expanded')) }; break; } }
    autoClose.keyboardCommit = { focused, before, after };
  }
  if ((await phase()) === 'stake') await trustedClick(page, 'STAKE', { wait: 300 });
  const todo = GATE_VIEWPORTS.map((v) => v);
  const t0 = Date.now();
  let last = null;
  while (Date.now() - t0 < budgetMs) {
    const ph = await phase();
    if (ph === 'matchEnd') break;
    if (ph === 'picking' && last !== 'picking' && todo.length) {
      while (todo.length) {
        const vp = todo[0];
        const r = await measureViewport(page, vp, { phase: 'picking', shots, settleMs: 150 });
        if (r.closed.phaseSeen !== 'picking' || r.open.phaseSeen !== 'picking' || (r.curtainCheck && r.curtainCheck.phaseSeen !== 'picking')) { log(`picking sample at ${vp.key} straddled a phase change (${r.closed.phaseSeen}/${r.open.phaseSeen}); re-taken on the next picking`); break; }
        rows.push({ vp: vp.key, phase: 'picking', ...r });
        todo.shift();
      }
      await atBase();
      if ((await phase()) === 'picking') await page.keyboard.press('1');
    } else if (ph === 'picking' && last !== 'picking' && !autoClose.shotClock) {
      // L5b AUTO-CLOSE, no input at all: open the panel on a fresh picking and touch nothing. 1 s later it is still open in the same phase
      // (positive control: nothing else closes it), then the shot clock auto-picks and the phase changes: the panel must close on that.
      await setOpen(page, true);
      await sleep(1000);
      const held = { open: await isOpen(page), phase: await phase() };
      let after = null;
      const tc = Date.now();
      while (Date.now() - tc < 9000) { const p2 = await phase(); if (p2 !== 'picking') { await sleep(150); after = { open: await isOpen(page), phase: p2, expanded: await page.evaluate(() => document.querySelector('.fr-audio-more')?.getAttribute('aria-expanded')) }; break; } await sleep(50); }
      autoClose.shotClock = { held, after };
      await setOpen(page, false);
      last = 'picking';
      continue;
    } else if (ph === 'picking' && last !== 'picking') {
      await page.keyboard.press('1');
    }
    last = ph;
    await sleep(120);
  }
  for (const vp of todo) missing.push(`picking at ${vp.key}: not measured within the budget`);
  await sleep(1500);
  await all('matchEnd');
  return { rows, missing, autoClose };
}

/** POSITIVE CONTROL of the probe (a grid that cannot see is not a pass): plant a plain button and a money label under the closed control's
 *  chevron, below it in z, and require the probe to report both; then remove them. */
export async function probePositiveControl(page) {
  await page.evaluate(() => {
    const r = document.querySelector('.fr-audio-more').getBoundingClientRect();
    const host = document.createElement('div');
    host.id = '__vp_plant';
    host.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:5;display:flex;`;
    host.innerHTML = '<button type="button" style="flex:1">x</button><span style="flex:1">$5.00</span>';
    document.body.appendChild(host);
  });
  const m = await page.evaluate(controlProbe);
  await page.evaluate(() => document.getElementById('__vp_plant')?.remove());
  const kinds = m.under.filter((u) => u.part === 'more').map((u) => u.kind);
  return { kinds, pressable: kinds.includes('PRESSABLE'), money: kinds.includes('MONEY'), points: m.points };
}

/* PORTRAIT CHROME PREVIEW V3 - THUMB-SIZED CONTROLS.
 *
 *   node _preview-mobile-v3.mjs
 *
 * Descends from _preview-mobile-v2.mjs: same throwaway-tab injection harness, same
 * in-process pid-derived-port server, same keyed basalt panel + keyed pad, same
 * `topbet` skeleton from docs/PRODUCT-REACTIVE-SPEC.md 1.2 (identity strip 0-44px,
 * money+bet block on top, board full-bleed, ONLY the direction pad in the thumb
 * zone, letterbox never black).
 *
 * Tim, 2026-09-02: "zorg dat de buttons groot genoeg zijn voor je duimen om het te
 * besturen op de telefoon". V2's pad was 210 css px with 70x70 arms and its keys
 * were exactly on the 44px touch floor. V3 changes ONLY the control sizes and
 * captures TWO pad variants separately so the size can be chosen from renders:
 *
 *   pad288 - pad 288x288, arms 96x96, pad bottom 20px
 *   pad330 - pad 330x330, arms 110x110, pad bottom 12px
 *
 * and in both: steppers 60x60, PLAY 60 high and full panel width (>=150), bet
 * amount 22px. The money row is untouched. PLAY moves to its own line because
 * 60 + 60 + 150 + gaps already exceeds the panel's inner width on a 393px phone,
 * so keeping it on the stepper row would have to shrink something below 60.
 *
 * The panel is 9-sliced (border-image, the same slices the v2 desktop skin used)
 * instead of stretched, so the stone rim keeps its own thickness while the panel
 * grows in height and the content still lands in the flat recess.
 *
 * Per device+variant it writes: bet-entry, playing, and a TARGET MAP (every hit
 * rect outlined + labelled with its CSS size, plus the two 0.72*vw thumb arcs),
 * then runs a real page.touchscreen.tap() on every target and records which
 * element actually received it.
 *
 * Not a gate and not a build. It writes only under output/mobile-v3/ and starts
 * its own in-process server on a pid-derived port, killed in the finally.
 */

import puppeteer from 'puppeteer-core';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/mobile-v3/';
const PORT = 20000 + (process.pid % 20000);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};

/* the v2 keyed assets, reused unchanged */
const PANEL = '/output/mobile-v2/panel-web.png';
const PAD = '/output/mobile-v2/pad-web.png';
const PLATE = '/characterpacman/board-plate-XL.png';
const GEIST = '/output/font/geist.woff2';

const FONT = `
  @font-face { font-family: 'Geist'; src: url('${GEIST}') format('woff2');
               font-weight: 100 900; font-style: normal; font-display: block; }
  html, body, header, footer, .hud, .bet, button, #mk {
    font-family: 'Geist', ui-sans-serif, system-ui, sans-serif !important; }
`;

const BACKDROP = `
  body::before { content: ''; position: fixed; inset: -24px; z-index: 0;
                 background: url('${PLATE}') center / cover no-repeat;
                 filter: blur(6px); pointer-events: none; }
  body::after  { content: ''; position: fixed; inset: 0; z-index: 0;
                 background: rgba(8,7,11,.55); pointer-events: none; }
  .wrap { position: relative; z-index: 1; }
`;

const LAYOUT = `
  #stage { padding: 0 !important; display: block !important; flex: 0 0 auto !important; }
  .wrap, body { display: block !important; }
  canvas { border-radius: 0 !important; box-shadow: none !important; width: 100vw !important; height: auto !important; margin: 0 !important; display: block !important; }
  header { padding: 10px 12px !important; }
  header .sub, header .stats { display: none !important; }
  footer { position: fixed !important; left: 0; right: 0; bottom: 0; z-index: 40;
           background: linear-gradient(180deg, rgba(11,10,14,0) 0%, rgba(11,10,14,.86) 38%, rgba(11,10,14,.97) 100%) !important;
           border: 0 !important; padding: 0 !important; }
  footer > * { display: none !important; }
`;

/* ── the V3 skin. Only the CONTROL sizes changed from v2. ─────────────────── */
function skin(v) {
  const W = v.size, A = v.arm, MID = (W - A) / 2, FAR = W - A;
  return `
  header { height: 44px !important; align-items: center !important; gap: 8px !important;
           padding: 10px !important; white-space: nowrap; overflow: hidden;
           border-bottom: 0 !important; }
  header b { font-size: 11px; }
  header .tag { font-size: 9px; }
  header .count { font-size: 8px; letter-spacing: .05em; }

  #mk { position: fixed; inset: 0; z-index: 60; pointer-events: none;
        font: 500 12px/1.2 'Geist', ui-sans-serif, system-ui, sans-serif; color: #d8d6e0; }

  /* 9-SLICE, not stretch. The panel has to grow ~85 css px taller to hold 60px
   * keys; background-size:100% 100% would have grown the stone rim with it and
   * either eaten the recess or forced ~55px of padding. border-image keeps the
   * rim at its own thickness at any panel height. Slices are panel-web.png px
   * (1200x520) and are the v2 desktop numbers: T 19.2% R 12.5% B 18.3% L 10%. */
  #mk-top { position: absolute; left: 0; right: 0; top: 44px; pointer-events: auto;
            border-width: 28px 30px 26px 28px; border-style: solid; border-color: transparent;
            border-image: url('${PANEL}') 100 150 95 120 fill stretch;
            padding: 10px 14px; }

  #mk-money { display: flex; margin-bottom: 14px; }
  #mk-money div { flex: 1 1 0; display: flex; flex-direction: column; gap: 2px; }
  #mk-money div:nth-child(1) { align-items: flex-start; }
  #mk-money div:nth-child(2) { align-items: center; }
  #mk-money div:nth-child(3) { align-items: flex-end; }
  #mk-money b { font-size: 9px; letter-spacing: .12em; color: #8b93a7; font-weight: 500; }
  #mk-money span { font-size: 15px; color: #ffd166; font-variant-numeric: tabular-nums; }

  #mk-bet { display: flex; align-items: center; gap: 10px; }
  #mk-play { margin-top: 10px; }
  #mk-bet .st, #mk-play .go {
      background-image: url('${PANEL}'); background-size: cover;
      background-position: center; background-repeat: no-repeat;
      border-radius: 14px; display: grid; place-items: center; }
  /* THUMB SIZE: 60x60, not v2's 44x44 floor. */
  #mk-bet .st { width: 60px; height: 60px; font-size: 26px; color: #d8d6e0;
                border: 1px solid rgba(255,255,255,.10);
                box-shadow: inset 0 1px 0 rgba(255,255,255,.06); }
  #mk-bet .amt { flex: 1 1 auto; text-align: center; font-size: 22px; color: #ffd166;
                 font-variant-numeric: tabular-nums; }
  /* PLAY on its own line: 60 + 60 + 150 + gaps > the 305px inner width of a
   * 393px phone, so sharing the stepper row would have to shrink one of them. */
  #mk-play .go { width: 100%; min-width: 150px; height: 60px; font-size: 15px;
                 letter-spacing: .14em; font-weight: 600; color: #ffd166;
                 border: 1px solid rgba(255,209,102,.55);
                 box-shadow: inset 0 1px 0 rgba(255,209,102,.14); }

  /* the pad IS the keyed image; the image scales with the pad box. */
  #mk-pad { position: absolute; left: 50%; transform: translateX(-50%); bottom: ${v.bottom}px;
            width: ${W}px; height: ${W}px; pointer-events: auto;
            background: url('${PAD}') center / 100% 100% no-repeat; }
  #mk-pad .arm { position: absolute; width: ${A}px; height: ${A}px; pointer-events: auto;
                 background: none; border: 0; color: transparent; }
  #mk-pad .up{left:${MID}px;top:0} #mk-pad .dn{left:${MID}px;top:${FAR}px}
  #mk-pad .lf{left:0;top:${MID}px} #mk-pad .rt{left:${FAR}px;top:${MID}px}

  #mk-hint { position: absolute; left: 0; right: 0; bottom: ${v.bottom + W + 12}px;
             text-align: center; font-size: 11px; letter-spacing: .1em;
             color: rgba(216,214,224,.45); }
`;
}

const MK_HTML = `
  <div id="mk-top">
    <div id="mk-money">
      <div><b>BALANCE</b><span id="mk-bal">0.00</span></div>
      <div><b>METER</b><span id="mk-meter">0.000x</span></div>
      <div><b>WORTH</b><span id="mk-worth">0.00</span></div>
    </div>
    <div id="mk-bet">
      <div class="st" id="mk-down" data-t="minus">&#8722;</div>
      <div class="amt" id="mk-amt">10.00</div>
      <div class="st" id="mk-up" data-t="plus">+</div>
    </div>
    <div id="mk-play"><div class="go" id="mk-go" data-t="play">PLAY</div></div>
  </div>
  <div id="mk-hint">SWIPE TO TURN</div>
  <div id="mk-pad">
    <div class="arm up" data-t="up"></div><div class="arm lf" data-t="left"></div>
    <div class="arm rt" data-t="right"></div><div class="arm dn" data-t="down"></div>
  </div>`;

const SYNC = `
  window.__mkSync = function () {
    var P = window.SwoobahXLPlay, X = window.SwoobahXL;
    var h = P.hud(), st = P.roundState();
    var q = function (id) { return document.getElementById(id); };
    q('mk-bal').textContent = P.formatUnits(h.balanceLamports);
    q('mk-meter').textContent = X.formatMultiplier(h.multiplierBps);
    q('mk-meter').style.color = h.whole ? '#ffd166' : '#5a6070';
    q('mk-worth').textContent = P.formatUnits(h.valueLamports);
    q('mk-amt').textContent = P.formatUnits(st.wagerLamports);
    var betting = st.phase.kind === 'bet-entry' || st.phase.kind === 'settled';
    q('mk-go').textContent = st.phase.kind === 'settled' ? 'NEW ROUND' : 'PLAY';
    ['mk-go', 'mk-up', 'mk-down'].forEach(function (id) {
      q(id).style.opacity = betting ? '1' : '.35';
    });
  };
`;

/* the tap probe: a capture-phase listener on the document so nothing can swallow
 * the event before it is recorded, plus elementFromPoint as an independent read. */
const PROBE = `
  window.__tapLog = [];
  var rec = function (type, tgt, x, y) {
    var owner = tgt && tgt.closest ? tgt.closest('[data-t]') : null;
    window.__tapLog.push({ type: type, x: x, y: y,
      tag: tgt ? tgt.tagName : null, id: (tgt && tgt.id) || '',
      owner: owner ? owner.getAttribute('data-t') : null });
  };
  document.addEventListener('pointerdown', function (e) {
    rec('pointerdown', e.target, e.clientX, e.clientY); }, true);
  document.addEventListener('touchstart', function (e) {
    var t = e.changedTouches && e.changedTouches[0];
    rec('touchstart', e.target, t ? t.clientX : -1, t ? t.clientY : -1); }, true);
`;

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const file = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!file.startsWith(ROOT)) { res.writeHead(403).end('forbidden'); return; }
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
  }
});

const DEVICES = [
  { key: 'pixel7', width: 412, height: 915, dsf: 2.625 },
  { key: 'iphone14pro', width: 393, height: 852, dsf: 3 },
];
const VARIANTS = [
  { key: 'pad288', size: 288, arm: 96, bottom: 20 },
  { key: 'pad330', size: 330, arm: 110, bottom: 12 },
];

const notes = [];
const entries = [];

async function run(browser, dev, v) {
  const css = FONT + BACKDROP + LAYOUT + skin(v);
  const tag = `${dev.key}-${v.key}`;
  let measured = null;

  for (const state of ['bet-entry', 'playing']) {
    const p = await browser.newPage();
    await p.setViewport({
      width: dev.width, height: dev.height, deviceScaleFactor: dev.dsf,
      isMobile: true, hasTouch: true,
    });
    await p.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
    await p.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 700));

    await p.evaluate(`(function () {
      var s = document.createElement('style');
      s.textContent = ${JSON.stringify(css)};
      document.head.appendChild(s);
      var d = document.createElement('div');
      d.id = 'mk';
      d.innerHTML = ${JSON.stringify(MK_HTML)};
      document.body.appendChild(d);
      ${SYNC}
      ${PROBE}
      window.__mkSync();
      window.dispatchEvent(new Event('resize'));
    })()`);

    /* v2's finding, carried unchanged: js/boardxl.js:341 fills the WHOLE canvas
     * with BEZEL '#0b0a0e', so a canvas box that is not the plate's 2752x1536
     * aspect grows a black bar no page background can reach. Give the canvas the
     * plate's exact aspect, then centre it in the free band between the panel and
     * the swipe hint. The hint moves with the pad, so the band is variant-aware. */
    await p.evaluate(`(function () {
      var c = document.getElementById('screen');
      var dpr = window.devicePixelRatio || 1;
      var W = Math.round(window.innerWidth * dpr);
      c.width = W;
      c.height = Math.round(W * 1536 / 2752);
      var boardH = window.innerWidth * 1536 / 2752;
      var panelB = document.getElementById('mk-top').getBoundingClientRect().bottom;
      var hintT = window.innerHeight - ${v.bottom + v.size + 12} - 14;
      var flowT = document.getElementById('stage').getBoundingClientRect().top;
      var y = panelB + 12 + Math.max(0, (hintT - (panelB + 12) - boardH) / 2);
      var s = document.createElement('style');
      s.textContent = '#stage { margin-top: ' + Math.max(0, Math.round(y - flowT)) + 'px; }';
      document.head.appendChild(s);
      window.SwoobahXLPlay.repaint();
    })()`);

    await p.evaluate('document.fonts && document.fonts.ready').catch(() => {});
    await new Promise((r) => setTimeout(r, 600));

    if (state === 'playing') {
      const r = await p.evaluate(`(async function () {
        var P = window.SwoobahXLPlay;
        var st0 = P.roundState();
        var pre = { phase0: st0.phase.kind };
        try {
          P.__setManual(true);
          var ok = await P.startRound();
          P.repaint();
          if (window.__mkSync) window.__mkSync();
          pre.ok = ok !== false; pre.phase = P.roundState().phase.kind; pre.err = null;
        } catch (e) { pre.ok = false; pre.phase = null; pre.err = String(e && e.stack || e); }
        return pre;
      })()`);
      if (!r.ok || r.phase === 'bet-entry' || r.phase === 'settled' || !r.phase) {
        notes.push(`${tag}: startRound did not commit -> ${JSON.stringify(r)}`);
      }
      await new Promise((r2) => setTimeout(r2, 400));
    }

    const file = `${OUT}V3-${tag}-${state}.png`;
    await p.screenshot({ path: file });
    console.log(`  wrote ${file}`);

    /* geometry + the tap test run on the PLAYING page, after its capture, so
     * nothing a tap might do can reach either screenshot. */
    if (state === 'playing') {
      measured = await p.evaluate(`(function () {
        var r = function (sel) { var e = document.querySelector(sel); if (!e) return null;
          var b = e.getBoundingClientRect();
          return { l: +b.left.toFixed(1), t: +b.top.toFixed(1), r: +b.right.toFixed(1),
                   b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
        return { dsf: window.devicePixelRatio, vw: window.innerWidth, vh: window.innerHeight,
                 header: r('header'), panel: r('#mk-top'), pad: r('#mk-pad'),
                 canvas: r('canvas#screen'), hint: r('#mk-hint'),
                 targets: {
                   up: r('#mk-pad .up'), down: r('#mk-pad .dn'),
                   left: r('#mk-pad .lf'), right: r('#mk-pad .rt'),
                   minus: r('#mk-down'), plus: r('#mk-up'), play: r('#mk-go'),
                   board: r('canvas#screen') } };
      })()`);

      const order = ['up', 'down', 'left', 'right', 'minus', 'plus', 'play', 'board'];
      measured.taps = {};
      for (const name of order) {
        const box = measured.targets[name];
        if (!box) { measured.taps[name] = { pass: false, why: 'no rect' }; continue; }
        const cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
        await p.evaluate('window.__tapLog = []');
        await p.touchscreen.tap(cx, cy);
        await new Promise((r2) => setTimeout(r2, 60));
        const res = await p.evaluate(`(function () {
          var el = document.elementFromPoint(${cx}, ${cy});
          var own = el && el.closest ? el.closest('[data-t]') : null;
          return { efp_tag: el ? el.tagName : null, efp_id: (el && el.id) || '',
                   efp_owner: own ? own.getAttribute('data-t') : null,
                   log: window.__tapLog.slice() };
        })()`);
        const want = name === 'board' ? null : name;
        const gotEfp = name === 'board'
          ? (res.efp_id === 'screen' && !res.efp_owner)
          : res.efp_owner === want;
        const gotEvt = res.log.some((e) => (name === 'board'
          ? (e.id === 'screen' && !e.owner) : e.owner === want));
        measured.taps[name] = {
          pass: gotEfp && gotEvt, efp: res.efp_owner || res.efp_id || res.efp_tag,
          events: res.log.map((e) => `${e.type}:${e.owner || e.id || e.tag}`),
        };
      }
    }
    await p.close();
  }

  /* the numbers the report is made of, all derived from the measured rects. */
  const m = measured;
  const arcR = +(0.72 * m.vw).toFixed(1);
  const inArc = (box, cx) => {
    const px = (box.l + box.r) / 2, py = (box.t + box.b) / 2;
    return Math.hypot(px - cx, py - m.vh) <= arcR;
  };
  const board = m.canvas;
  const padTop = m.pad.t;
  const overlap = +(board.b - padTop).toFixed(1);
  entries.push({
    device: dev.key, variant: v.key, dsf: m.dsf, vw: m.vw, vh: m.vh, arc_r: arcR,
    playing: `V3-${tag}-playing.png`, map: `V3-${tag}-targets.png`,
    panel: m.panel, pad: m.pad, hint: m.hint,
    board: {
      top: board.t, bottom: board.b, height: +board.h.toFixed(1),
      pct_of_viewport: +(100 * board.h / m.vh).toFixed(1),
      pad_top: padTop, pad_overlap_px: overlap > 0 ? overlap : 0,
      clearance_px: overlap <= 0 ? +(-overlap).toFixed(1) : 0,
    },
    controls: ['up', 'down', 'left', 'right', 'minus', 'plus', 'play', 'board'].map((n) => {
      const b = m.targets[n];
      return {
        name: n, w: b.w, h: b.h, min: Math.min(b.w, b.h),
        floor44: Math.min(b.w, b.h) >= 44, thumb60: Math.min(b.w, b.h) >= 60,
        in_right_arc: inArc(b, m.vw), in_left_arc: inArc(b, 0),
        rect: [b.l, b.t, b.r, b.b],
        tap: m.taps[n].pass ? 'PASS' : 'FAIL', tap_detail: m.taps[n],
      };
    }),
  });
}

/* ── the target map: every hit rect outlined + labelled with its CSS size, plus
 *    the two thumb-reach arcs (r = 0.72 * viewport width). ─────────────────── */
const MAP_PY = String.raw`
import json, sys, os
from PIL import Image, ImageDraw, ImageFont

data = json.load(open(sys.argv[1], encoding='utf-8')); out = sys.argv[2]

def font(sz):
    for p in ('C:/Windows/Fonts/arialbd.ttf', 'C:/Windows/Fonts/arial.ttf'):
        if os.path.exists(p):
            try: return ImageFont.truetype(p, sz)
            except Exception: pass
    return ImageFont.load_default()

GOLD = (255, 209, 102); RED = (255, 93, 93); COOL = (150, 220, 255); WARM = (255, 170, 110)

for e in data:
    im = Image.open(out + e['playing']).convert('RGBA')
    dsf = e['dsf']; vw = e['vw']; vh = e['vh']; r = e['arc_r'] * dsf
    ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    f = font(max(16, int(11 * dsf))); fs = font(max(13, int(9 * dsf)))

    # thumb reach arcs, semi-transparent, from the two bottom corners
    for cx, fill, line, lbl in ((vw * dsf, (90, 190, 255, 46), COOL, 'RIGHT THUMB'),
                                (0.0, (255, 150, 90, 42), WARM, 'LEFT THUMB')):
        cy = vh * dsf
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=fill,
                  outline=line + (210,), width=max(3, int(dsf)))
        t = '%s r=%.0f css px' % (lbl, e['arc_r'])
        tw = d.textlength(t, font=fs)
        tx = (cx - tw - 12) if cx > 0 else 12
        d.text((tx, cy - r - 10 * dsf), t, font=fs, fill=line + (255,))

    for c in e['controls']:
        x0, y0, x1, y1 = [v * dsf for v in c['rect']]
        col = GOLD if c['name'] != 'board' else RED
        d.rectangle([x0, y0, x1, y1], outline=col + (255,), width=max(2, int(dsf)))
        lab = '%s  %gx%g' % (c['name'].upper(), round(c['w']), round(c['h']))
        tw = d.textlength(lab, font=f); th = f.size + 6
        lx = max(2.0, min(x0 + 4, im.size[0] - tw - 6))
        ly = y0 - th - 2
        if ly < 2: ly = y0 + 4
        d.rectangle([lx - 4, ly - 2, lx + tw + 4, ly + th - 2], fill=(12, 10, 16, 225))
        d.text((lx, ly), lab, font=f, fill=col + (255,))

    hdr = '%s / %s   viewport %dx%d css   dsf %.3f' % (e['device'], e['variant'], vw, vh, dsf)
    tw = d.textlength(hdr, font=f)
    d.rectangle([6, 6, 14 + tw, 14 + f.size + 6], fill=(12, 10, 16, 230))
    d.text((10, 10), hdr, font=f, fill=(216, 214, 224, 255))

    Image.alpha_composite(im, ov).convert('RGB').save(out + e['map'])
    print('wrote ' + out + e['map'])
`;

function report(entries, notes) {
  const L = [];
  L.push('# MOBILE V3 - THUMB-SIZED CONTROLS');
  L.push('');
  L.push('`node _preview-mobile-v3.mjs` injects CSS + an overlay into the live `boardxl.html` in a throwaway');
  L.push('tab on its own in-process server (port 20000 + pid % 20000, closed in the finally). No tracked file');
  L.push('was touched. V2 geometry, only control sizes changed: steppers 60x60, PLAY 60 high at full panel');
  L.push('width, bet amount 22px, two pad variants. PLAY sits on its own line because 60 + 60 + 150 + gaps');
  L.push('exceeds a 393px phone\'s 305px inner panel width. Arcs are r = 0.72 x viewport width from each');
  L.push('bottom corner; "in arc" = the rect CENTRE is inside it. Taps are real `page.touchscreen.tap()` at');
  L.push('each rect centre, confirmed by BOTH `elementFromPoint` and a capture-phase pointer listener.');
  for (const e of entries) {
    const b = e.board;
    L.push('');
    L.push(`## ${e.device} / ${e.variant}`);
    L.push(`Board ${b.top} -> ${b.bottom} = ${b.height} css px, ${b.pct_of_viewport}% of the ${e.vh}px viewport. `
      + `Pad top ${b.pad_top}; ` + (b.pad_overlap_px > 0
        ? `PAD OVERLAPS THE BOARD BY ${b.pad_overlap_px} px.`
        : `clearance ${b.clearance_px} px, no overlap.`));
    L.push('');
    L.push('| control | CSS size | >=44 | >=60 | in R arc | in L arc | tap |');
    L.push('|---|---|---|---|---|---|---|');
    for (const c of e.controls) {
      const nm = c.name === 'board' ? 'board (swipe)' : (['minus', 'plus', 'play'].includes(c.name)
        ? c.name : `pad ${c.name}`);
      L.push(`| ${nm} | ${Math.round(c.w)}x${Math.round(c.h)} | ${c.floor44 ? 'Y' : 'N'} | `
        + `${c.thumb60 ? 'Y' : 'N'} | ${c.in_right_arc ? 'Y' : 'N'} | ${c.in_left_arc ? 'Y' : 'N'} | ${c.tap} |`);
    }
  }
  if (notes.length) { L.push(''); L.push('## Notes'); for (const n of notes) L.push(`- ${n}`); }
  L.push('');
  L.push('## Files');
  L.push('`V3-{pixel7,iphone14pro}-{pad288,pad330}-{bet-entry,playing,targets}.png` (12 renders), `_targets.json`');
  L.push('(every measured rect, arc radius, board band, tap detail), `_targets.py` (the map renderer, written by');
  L.push('the run). Assets reused unchanged from `output/mobile-v2/`: `panel-web.png`, `pad-web.png`.');
  return L.join('\n') + '\n';
}

await mkdir(OUT, { recursive: true });
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
console.log(`serving ${ROOT} on 127.0.0.1:${PORT} (pid ${process.pid})`);
let browser = null;
try {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  for (const dev of DEVICES) for (const v of VARIANTS) await run(browser, dev, v);

  await writeFile(join(ROOT, OUT, '_targets.json'), JSON.stringify(entries, null, 1));
  await writeFile(join(ROOT, OUT, '_targets.py'), MAP_PY);
  try {
    const o = execFileSync('python', [join(ROOT, OUT, '_targets.py'),
      join(ROOT, OUT, '_targets.json'), OUT], { cwd: ROOT, encoding: 'utf8' });
    console.log(o);
  } catch (e) {
    notes.push('TARGET MAPS SKIPPED: ' + String(e.stderr || e.message).split('\n').slice(-3).join(' '));
    console.log(notes[notes.length - 1]);
  }

  await writeFile(join(ROOT, OUT, 'REPORT.md'), report(entries, notes));
  console.log(`wrote ${OUT}REPORT.md`);
  if (notes.length) console.log('NOTES:\n  ' + notes.join('\n  '));
} finally {
  if (browser) await browser.close().catch(() => {});
  await new Promise((r) => server.close(r));
  console.log('server closed');
}

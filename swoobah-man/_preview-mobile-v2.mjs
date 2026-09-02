/* PORTRAIT/DESKTOP CHROME PREVIEW V2 — the keyed basalt panel + pad on the REAL board.
 *
 *   node _preview-mobile-v2.mjs
 *
 * Descends from _qa-mobile-mock.mjs: same throwaway-tab injection harness, same
 * LAYOUT block, same `topbet` skeleton geometry (identity strip 0-44px, money+bet
 * from top 44px, board full-bleed, pad 210x210 at bottom 40px, dev legend hidden)
 * per docs/PRODUCT-REACTIVE-SPEC.md §1.2. It changes only the SKIN:
 *
 *   a. the money+bet block sits ON output/mobile-v2/panel-web.png (the keyed
 *      basalt plate), and the -/+/PLAY keys use the SAME image as their face, so
 *      every chrome surface is the one material (spec §4, product-reactive law 3);
 *   b. the direction pad IS output/mobile-v2/pad-web.png, arms are invisible hit
 *      targets over it;
 *   c. the letterbox is never black: a fixed pseudo-layer paints the board plate's
 *      own cavern wall behind everything, blurred, under a dark wash (spec §5);
 *   d. two states per device, bet-entry and playing, driven through the real API.
 *
 * Not a gate and not a build. It writes only under output/mobile-v2/ and starts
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
const OUT = 'output/mobile-v2/';
const PORT = 20000 + (process.pid % 20000);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};

/* ── the assets, as URLs the page can reach ─────────────────────────────── */
const PANEL = '/output/mobile-v2/panel-web.png';
const PAD = '/output/mobile-v2/pad-web.png';
const PLATE = '/characterpacman/board-plate-XL.png';
const GEIST = '/output/font/geist.woff2';

/* ── §4: type is LOCKED to Geist. boardxl.html's monospace stack is a dev
 *    artefact by the spec's own words, so the preview shows the real face. ── */
const FONT = `
  @font-face { font-family: 'Geist'; src: url('${GEIST}') format('woff2');
               font-weight: 100 900; font-style: normal; font-display: block; }
  html, body, header, footer, .hud, .bet, button, #mk {
    font-family: 'Geist', ui-sans-serif, system-ui, sans-serif !important; }
`;

/* ── (c) LETTERBOX NEVER BLACK. The plate's own cavern wall, blurred, under a
 *    dark wash, on a FIXED pseudo-layer so it reads as more world and never as a
 *    second board. body::before/::after paint above the body background and
 *    below .wrap, which is raised to z-index 1. ─────────────────────────────── */
const BACKDROP = `
  body::before { content: ''; position: fixed; inset: -24px; z-index: 0;
                 background: url('${PLATE}') center / cover no-repeat;
                 filter: blur(6px); pointer-events: none; }
  body::after  { content: ''; position: fixed; inset: 0; z-index: 0;
                 background: rgba(8,7,11,.55); pointer-events: none; }
  .wrap { position: relative; z-index: 1; }
`;

/* ── the portrait layout, taken from _qa-mobile-mock.mjs unchanged ───────── */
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

/* ── the V2 skin. Geometry is the topbet skeleton; only the material changed.
 *    The panel's own stone rim was measured on the keyed file (flat inner
 *    recess at L 10.0% R 13.1% T 19.5% B 18.4%), so the block's padding is the
 *    rim: content lands in the recess, never on the stone. ────────────────── */
const SKIN = `
  /* The identity strip is 0-44px by the spec, so it is MADE to be 44px: at the
   * dev page's desktop type sizes the wordmark, the tag and the counts wrap onto
   * three lines and slide under the money panel. One line, nowrap, 44px. */
  header { height: 44px !important; align-items: center !important; gap: 8px !important;
           padding: 10px !important; white-space: nowrap; overflow: hidden;
           border-bottom: 0 !important; }
  header b { font-size: 11px; }
  header .tag { font-size: 9px; }
  header .count { font-size: 8px; letter-spacing: .05em; }

  #mk { position: fixed; inset: 0; z-index: 60; pointer-events: none;
        font: 500 12px/1.2 'Geist', ui-sans-serif, system-ui, sans-serif; color: #d8d6e0; }

  #mk-top { position: absolute; left: 0; right: 0; top: 44px; pointer-events: auto;
            background-image: url('${PANEL}');
            background-size: 100% 100%; background-repeat: no-repeat;
            padding: 38px 46px 38px 42px; }
  /* Three EQUAL columns, not space-between: with space-between a shorter value
     (990.00 after the stake leaves) drags the METER label sideways, and a label
     that moves when the money changes is a broken skeleton, not a skin. */
  #mk-money { display: flex; margin-bottom: 14px; }
  #mk-money div { flex: 1 1 0; display: flex; flex-direction: column; gap: 2px; }
  #mk-money div:nth-child(1) { align-items: flex-start; }
  #mk-money div:nth-child(2) { align-items: center; }
  #mk-money div:nth-child(3) { align-items: flex-end; }
  #mk-money b { font-size: 9px; letter-spacing: .12em; color: #8b93a7; font-weight: 500; }
  #mk-money span { font-size: 15px; color: #ffd166; font-variant-numeric: tabular-nums; }

  #mk-bet { display: flex; align-items: center; gap: 10px; }
  /* Every key is a tile CUT FROM THE SAME STONE: the panel image again, this
     time background-size cover, so the face is the plate's own basalt and the
     rim its own bevel. No flat rgba() chrome anywhere. */
  #mk-bet .st, #mk-bet .go {
      background-image: url('${PANEL}'); background-size: cover;
      background-position: center; background-repeat: no-repeat;
      border-radius: 12px; display: grid; place-items: center; }
  #mk-bet .st { width: 44px; height: 44px; font-size: 20px; color: #d8d6e0;
                border: 1px solid rgba(255,255,255,.10);
                box-shadow: inset 0 1px 0 rgba(255,255,255,.06); }
  #mk-bet .amt { flex: 1; text-align: center; font-size: 17px; color: #ffd166;
                 font-variant-numeric: tabular-nums; }
  #mk-bet .go { height: 44px; padding: 0 22px; font-size: 13px; letter-spacing: .12em;
                font-weight: 600; color: #ffd166;
                border: 1px solid rgba(255,209,102,.55);
                box-shadow: inset 0 1px 0 rgba(255,209,102,.14); }

  /* (b) the pad IS the keyed image; the four arms stay as hit targets on top. */
  #mk-pad { position: absolute; left: 50%; transform: translateX(-50%); bottom: 40px;
            width: 210px; height: 210px; pointer-events: auto;
            background: url('${PAD}') center / 100% 100% no-repeat; }
  #mk-pad .arm { position: absolute; width: 70px; height: 70px;
                 background: none; border: 0; color: transparent; }
  #mk-pad .up{left:70px;top:0} #mk-pad .dn{left:70px;top:140px}
  #mk-pad .lf{left:0;top:70px} #mk-pad .rt{left:140px;top:70px}

  #mk-hint { position: absolute; left: 0; right: 0; bottom: 262px; text-align: center;
             font-size: 11px; letter-spacing: .1em; color: rgba(216,214,224,.45); }
`;

const MK_HTML = `
  <div id="mk-top">
    <div id="mk-money">
      <div><b>BALANCE</b><span id="mk-bal">0.00</span></div>
      <div><b>METER</b><span id="mk-meter">0.000x</span></div>
      <div><b>WORTH</b><span id="mk-worth">0.00</span></div>
    </div>
    <div id="mk-bet">
      <div class="st" id="mk-down">&#8722;</div>
      <div class="amt" id="mk-amt">10.00</div>
      <div class="st" id="mk-up">+</div>
      <div class="go" id="mk-go">PLAY</div>
    </div>
  </div>
  <div id="mk-hint">SWIPE TO TURN</div>
  <div id="mk-pad">
    <div class="arm up"></div><div class="arm lf"></div>
    <div class="arm rt"></div><div class="arm dn"></div>
  </div>`;

/* ── the desktop skin: the SAME plate, 9-sliced so the stone rim keeps its own
 *    thickness on a 1600px footer instead of being stretched into a smear, and
 *    the same tile face on the buttons. `#00f0ff` is retired here too. ────── */
const DESKTOP = `
  /* The footer is 1600 wide and ~135 tall; background-size:100% 100% would
   * stretch the plate's 10-13% stone rim into a 200px smear. A 9-slice keeps the
   * rim its own thickness at any size, so it is the SAME stone as the portrait
   * panel and the same stone as the keys. Slices are in panel-web.png pixels. */
  footer { border-top: 0 !important; padding: 10px 24px 12px !important;
           border-width: 16px 22px 16px 20px; border-style: solid; border-color: transparent;
           border-image: url('${PANEL}') 100 150 95 120 fill stretch; }
  .hud .v.volt { color: #ffd166 !important; }
  .bet button { background-image: url('${PANEL}'); background-size: cover;
                background-position: center; background-color: transparent;
                border: 1px solid rgba(255,255,255,.10); border-radius: 6px;
                padding: 7px 16px; }
  .bet button.go { border-color: rgba(255,209,102,.55) !important; color: #ffd166 !important; }
  .bet .amt { color: #ffd166; }
`;

/* ── mirror the REAL round into the overlay, so the two states differ by what
 *    the engine says and not by hand-typed strings. Display only. ─────────── */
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

/* ── the in-process server (serve.mjs's routing, our own port) ───────────── */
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
  { key: 'pixel7', width: 412, height: 915, dsf: 2.625, mobile: true },
  { key: 'iphone14pro', width: 393, height: 852, dsf: 3, mobile: true },
  { key: 'desktop', width: 1600, height: 900, dsf: 1, mobile: false },
];

const notes = [];
const regions = {};

async function shoot(browser, dev) {
  const css = dev.mobile ? (FONT + BACKDROP + LAYOUT + SKIN) : (FONT + DESKTOP);
  for (const state of ['bet-entry', 'playing']) {
    const p = await browser.newPage();
    await p.setViewport({
      width: dev.width, height: dev.height, deviceScaleFactor: dev.dsf,
      isMobile: dev.mobile, hasTouch: dev.mobile,
    });
    await p.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
    await p.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 700));

    await p.evaluate(`(function () {
      var s = document.createElement('style');
      s.textContent = ${JSON.stringify(css)};
      document.head.appendChild(s);
      ${dev.mobile ? `
      var d = document.createElement('div');
      d.id = 'mk';
      d.innerHTML = ${JSON.stringify(MK_HTML)};
      document.body.appendChild(d);
      ${SYNC}
      window.__mkSync();
      ` : ''}
      window.dispatchEvent(new Event('resize'));
    })()`);

    /* THE BLACK BAND IS PAINTED BY THE ENGINE, NOT BY CSS.
     * js/boardxl.js:341 fills the WHOLE canvas with BEZEL '#0b0a0e' and then
     * contains the plate inside it, so a canvas box that is not the plate's
     * 2752x1536 aspect grows a black bar that no page background can reach. The
     * cure that needs no engine change is to give the canvas the plate's exact
     * aspect: contain then fits edge to edge and the only letterbox left is the
     * page's, which the cavern layer paints. The board is then centred in the
     * free band between the money panel and the swipe hint. */
    if (dev.mobile) {
      await p.evaluate(`(function () {
        var c = document.getElementById('screen');
        var dpr = window.devicePixelRatio || 1;
        var W = Math.round(window.innerWidth * dpr);
        c.width = W;
        c.height = Math.round(W * 1536 / 2752);
        var boardH = window.innerWidth * 1536 / 2752;
        var panelB = document.getElementById('mk-top').getBoundingClientRect().bottom;
        var hintT = window.innerHeight - 262 - 14;
        var flowT = document.getElementById('stage').getBoundingClientRect().top;
        var y = panelB + 12 + Math.max(0, (hintT - (panelB + 12) - boardH) / 2);
        var s = document.createElement('style');
        s.textContent = '#stage { margin-top: ' + Math.max(0, Math.round(y - flowT)) + 'px; }';
        document.head.appendChild(s);
        window.SwoobahXLPlay.repaint();
      })()`);
    }
    await p.evaluate('document.fonts && document.fonts.ready').catch(() => {});
    await new Promise((r) => setTimeout(r, 600));

    if (state === 'playing') {
      const r = await p.evaluate(`(async function () {
        var P = window.SwoobahXLPlay;
        var st0 = P.roundState();
        var pre = { phase0: st0.phase.kind, bal: String(st0.balanceLamports),
                    wager: String(st0.wagerLamports), secure: window.isSecureContext,
                    subtle: !!(window.crypto && window.crypto.subtle) };
        try {
          P.__setManual(true);
          var ok = await P.startRound();
          P.repaint();
          if (window.__mkSync) window.__mkSync();
          pre.ok = ok !== false; pre.phase = P.roundState().phase.kind; pre.err = null;
        } catch (e) { pre.ok = false; pre.phase = null; pre.err = String(e && e.stack || e); }
        return pre;
      })()`);
      /* A committed round is any phase that is not the betting one. The XL round
       * opens on 'runup' (the 40 rungs to 1.00x), not on 'game' — so the check is
       * "the bet was taken", read off the phase, not a guessed phase name. */
      if (!r.ok || r.phase === 'bet-entry' || r.phase === 'settled' || !r.phase) {
        notes.push(`${dev.key}: startRound did not commit -> ${JSON.stringify(r)}; bet-entry captured only`);
        await p.close();
        continue;
      }
      await new Promise((r2) => setTimeout(r2, 400));
    }

    if (dev.mobile && state === 'bet-entry') {
      regions[dev.key] = await p.evaluate(`(function () {
        var r = function (sel) { var e = document.querySelector(sel); if (!e) return null;
          var b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
        return { dsf: window.devicePixelRatio, vw: window.innerWidth, vh: window.innerHeight,
                 header: r('header'), panel: r('#mk-top'), pad: r('#mk-pad'),
                 wordmark: r('header b'), canvas: r('canvas#screen') };
      })()`);
    }

    const file = `${OUT}V2-${dev.key}-${state}.png`;
    await p.screenshot({ path: file });
    console.log(`  wrote ${file}`);
    await p.close();
  }
}

/* ── CHECK 1 of the product-reactive skill: overlay-diff two states. Written
 *    out as a PIL script so the numbers come from the pixels. ────────────── */
const DIFF_PY = `
import json, sys
import numpy as np
from PIL import Image
import scipy.ndimage as nd

out = sys.argv[1]; reg = json.load(open(sys.argv[2]))
A = Image.open(out + 'V2-pixel7-bet-entry.png').convert('RGB')
B = Image.open(out + 'V2-pixel7-playing.png').convert('RGB')
if A.size != B.size:
    print(json.dumps({'error': 'size mismatch', 'a': A.size, 'b': B.size})); sys.exit(1)
a = np.asarray(A).astype(int); b = np.asarray(B).astype(int)
d = np.abs(a - b).max(axis=2)
mask = d > 12
mask = nd.binary_closing(mask, np.ones((5, 5)))
lab, n = nd.label(mask, structure=np.ones((3, 3)))
dsf = reg['dsf']
boxes = []
for i in range(1, n + 1):
    ys, xs = np.where(lab == i)
    if len(xs) < 60: continue
    boxes.append({'device_px': [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1],
                  'css_px': [round(xs.min()/dsf, 1), round(ys.min()/dsf, 1),
                             round((xs.max()+1)/dsf, 1), round((ys.max()+1)/dsf, 1)],
                  'changed_px': int(len(xs))})
boxes.sort(key=lambda z: -z['changed_px'])

# SKELETON MOTION: for each frozen element, brute-force the offset in [-6..6]
# that best aligns its gradient map between the two states. (0,0) == it did not move.
def shift_score(reg_box, pad=8):
    x0, y0, x1, y1 = [int(round(v * dsf)) for v in reg_box]
    x0 = max(0, x0 - pad); y0 = max(0, y0 - pad)
    x1 = min(a.shape[1], x1 + pad); y1 = min(a.shape[0], y1 + pad)
    ga = nd.gaussian_gradient_magnitude(a[y0:y1, x0:x1].mean(2), 1.5)
    gb = nd.gaussian_gradient_magnitude(b[y0:y1, x0:x1].mean(2), 1.5)
    best, bxy = None, None
    for dy in range(-6, 7):
        for dx in range(-6, 7):
            sa = ga[6:-6, 6:-6]
            sb = gb[6+dy:gb.shape[0]-6+dy, 6+dx:gb.shape[1]-6+dx]
            if sa.shape != sb.shape: continue
            s = float(np.abs(sa - sb).mean())
            if best is None or s < best: best, bxy = s, (dx, dy)
    return {'best_offset_px': list(bxy), 'residual': round(best, 3)}

sk = {}
for name in ('header', 'panel', 'pad', 'wordmark'):
    if reg.get(name): sk[name] = shift_score(reg[name])

# the picture: bet-entry dimmed, changed pixels in ember, boxes outlined
vis = (np.asarray(A).astype(float) * 0.38).astype(np.uint8).copy()
vis[mask] = np.array([255, 209, 102], dtype=np.uint8)
for bx in boxes:
    x0, y0, x1, y1 = bx['device_px']
    for t in range(2):
        vis[max(0, y0-t):y0-t+1, x0:x1] = [255, 93, 93]
        vis[y1+t:y1+t+1, x0:x1] = [255, 93, 93]
        vis[y0:y1, max(0, x0-t):x0-t+1] = [255, 93, 93]
        vis[y0:y1, x1+t:x1+t+1] = [255, 93, 93]
Image.fromarray(vis).save(out + 'DIFF-pixel7.png')

print(json.dumps({'size': list(A.size), 'dsf': dsf, 'changed_px_total': int(mask.sum()),
                  'changed_pct': round(100.0 * mask.sum() / mask.size, 3),
                  'regions': boxes, 'skeleton': sk}, indent=1))
`;

await mkdir(OUT, { recursive: true });
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
console.log(`serving ${ROOT} on 127.0.0.1:${PORT} (pid ${process.pid})`);
let browser = null;
try {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  for (const dev of DEVICES) await shoot(browser, dev);

  if (notes.length) console.log('NOTES:\n  ' + notes.join('\n  '));

  await writeFile(join(ROOT, OUT, '_regions.json'), JSON.stringify(regions.pixel7 || {}, null, 1));
  await writeFile(join(ROOT, OUT, '_diff.py'), DIFF_PY);
  try {
    const rep = execFileSync('python', [join(ROOT, OUT, '_diff.py'), OUT, join(ROOT, OUT, '_regions.json')],
      { cwd: ROOT, encoding: 'utf8' });
    await writeFile(join(ROOT, OUT, 'DIFF-pixel7.json'), rep);
    console.log(rep);
  } catch (e) {
    console.log('DIFF SKIPPED: ' + String(e.stderr || e.message).split('\n').slice(-3).join(' '));
  }
} finally {
  if (browser) await browser.close().catch(() => {});
  await new Promise((r) => server.close(r));
  console.log('server closed');
}

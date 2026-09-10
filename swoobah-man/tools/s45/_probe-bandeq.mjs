/* S45 round 2 — does "clip to a band + draw the whole sprite" equal "draw the band's SOURCE SUB-RECT
 * into the band" pixel for pixel in THIS Chrome, under the transforms the cast is drawn with?
 * (rotate by the ALIVE/lean angles, non-uniform squash scale, fractional translation, alpha < 1,
 * over an opaque textured ground, smoothing high.) The byte-identity dump only sees one idle frame;
 * this asks the primitive itself, 200 random cases, in the page's own canvas. Read-only.
 *
 *   node tools/s45/_probe-bandeq.mjs
 */
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false, args: ['--window-size=800,600', '--force-color-profile=srgb'], defaultViewport: { width: 640, height: 480, deviceScaleFactor: 1 } });
try {
  const page = (await browser.pages())[0];
  await page.goto('about:blank');
  const r = await page.evaluate(async () => {
    /* a "warm sheet": 4x4 cells of 64 px, textured, with alpha edges like a sprite */
    const BOX = 64, sheet = document.createElement('canvas'); sheet.width = sheet.height = BOX * 4;
    const sg = sheet.getContext('2d');
    let s = 12345; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
      const ox = cx * BOX, oy = cy * BOX;
      for (let k = 0; k < 40; k++) { sg.fillStyle = `rgba(${200 + (rnd() * 55) | 0},${(rnd() * 120) | 0},${(rnd() * 60) | 0},${0.4 + rnd() * 0.6})`; sg.beginPath(); sg.arc(ox + 8 + rnd() * 48, oy + 8 + rnd() * 48, 3 + rnd() * 12, 0, 6.2832); sg.fill(); }
    }
    const img = new Image(); img.src = sheet.toDataURL('image/png'); await img.decode();
    const ground = document.createElement('canvas'); ground.width = 320; ground.height = 240;
    const gg = ground.getContext('2d'); for (let k = 0; k < 400; k++) { gg.fillStyle = `rgb(${(rnd() * 90) | 0},${(rnd() * 60) | 0},${(rnd() * 70) | 0})`; gg.fillRect(rnd() * 320, rnd() * 240, 24, 24); }
    const A = document.createElement('canvas'), B = document.createElement('canvas'); A.width = B.width = 320; A.height = B.height = 240;
    const ga = A.getContext('2d', { willReadFrequently: true }), gb = B.getContext('2d', { willReadFrequently: true });
    const out = { cases: 0, casesDiffer: 0, pixelsDiffer: 0, maxDelta: 0, byKind: {} };
    for (let n = 0; n < 200; n++) {
      const kind = n % 4 === 0 ? 'axis' : n % 4 === 1 ? 'rotate' : n % 4 === 2 ? 'squash' : 'rotate+squash+flip';
      const cell = (rnd() * 16) | 0, sx = (cell % 4) * BOX, sy = ((cell / 4) | 0) * BOX;
      const w = 40 + rnd() * 80, h = w * (0.8 + rnd() * 0.4), dx = 60 + rnd() * 160, dy = 60 + rnd() * 100;
      const rot = kind.includes('rotate') ? (rnd() - 0.5) * 0.5 : 0, scx = kind.includes('squash') ? 0.9 + rnd() * 0.2 : 1, scy = kind.includes('squash') ? 0.9 + rnd() * 0.2 : 1;
      const flip = kind.includes('flip') && rnd() < 0.5;
      const horiz = rnd() < 0.5, sign = rnd() < 0.5 ? 1 : -1, nb = 3, alpha = [0.45 * 0.8, 0.45 * 0.8 * 0.45];
      for (const [g, mode] of [[ga, 'clip'], [gb, 'subrect']]) {
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        g.drawImage(ground, 0, 0);
        g.save();
        const px = dx + w / 2, py = dy + h;
        g.translate(px, py); g.rotate(rot); g.scale(scx * (flip ? -1 : 1), scy); g.translate(-px, -py);
        g.drawImage(img, sx, sy, BOX, BOX, dx, dy, w, h);
        for (let k = 0; k < 2; k++) {
          const t0 = k / nb, t1 = (k + 1) / nb;
          let bx = dx, by = dy, bw = w, bh = h;
          if (horiz) { bx = sign > 0 ? dx + w * (1 - t1) : dx + w * t0; bw = w / nb; } else { by = sign > 0 ? dy + h * (1 - t1) : dy + h * t0; bh = h / nb; }
          if (mode === 'clip') { g.save(); g.beginPath(); g.rect(bx, by, bw, bh); g.clip(); g.globalAlpha = alpha[k]; g.drawImage(img, sx, sy, BOX, BOX, dx, dy, w, h); g.restore(); }
          else { g.globalAlpha = alpha[k]; g.drawImage(img, sx + (bx - dx) / w * BOX, sy + (by - dy) / h * BOX, bw / w * BOX, bh / h * BOX, bx, by, bw, bh); g.globalAlpha = 1; }
        }
        g.restore();
      }
      const da = ga.getImageData(0, 0, 320, 240).data, db = gb.getImageData(0, 0, 320, 240).data;
      let pd = 0, md = 0;
      for (let i = 0; i < da.length; i += 4) { let d = 0; for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(da[i + c] - db[i + c])); if (d) { pd++; if (d > md) md = d; } }
      out.cases++; out.byKind[kind] = out.byKind[kind] || { cases: 0, differ: 0, pixels: 0, maxDelta: 0 };
      out.byKind[kind].cases++;
      if (pd) { out.casesDiffer++; out.pixelsDiffer += pd; out.byKind[kind].differ++; out.byKind[kind].pixels += pd; out.byKind[kind].maxDelta = Math.max(out.byKind[kind].maxDelta, md); if (md > out.maxDelta) out.maxDelta = md; }
    }
    return out;
  });
  console.log(JSON.stringify(r, null, 2));
} finally { await browser.close(); }

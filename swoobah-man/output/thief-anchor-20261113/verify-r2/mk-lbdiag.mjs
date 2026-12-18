import fs from 'fs';
const SRC = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/_qa-lavabounce.mjs';
const OUT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify-r2/lb-diag.mjs';
let s = fs.readFileSync(SRC, 'utf8');
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) throw new Error('expected 1 match, got ' + n + ' for ' + a.slice(0, 60)); s = s.replace(a, () => b); }
/* 1. the verifier's blit hook, before any page script */
rep("await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html' +",
    "await page.evaluateOnNewDocument(() => { const V = window.__V = { skipBody: false }; const od = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (img) { if (V.skipBody && arguments.length === 9 && arguments[3] === 128 && arguments[4] === 128) return; return od.apply(this, arguments); }; });\n  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html' +");
/* 2. halves with a mode */
rep("function halves(a, bare) {", "function halves(a, bare, mode, nbf) {");
rep("        const dr = a.d[i] - bare.d[i], dg = a.d[i + 1] - bare.d[i + 1], db = a.d[i + 2] - bare.d[i + 2];\n        if (dr * dr + dg * dg + db * db < 900) continue;\n        if (onFloorInk(px, py)) continue;             // S46 r2: the body only, never the floor ink",
    "        const ref = mode === 'body' ? nbf : bare;\n        const dr = a.d[i] - ref.d[i], dg = a.d[i + 1] - ref.d[i + 1], db = a.d[i + 2] - ref.d[i + 2];\n        if (dr * dr + dg * dg + db * db < 900) continue;\n        if (mode === 'ink' && onFloorInk(px, py)) continue;");
/* 3. flick loop: all three modes, with a no-body frame for each */
rep("      const hl = halves(live, bare), hm = halves(mean, bare);\n      flick.push({ t: t, inClip: inClip, mul: P.__lavaFlicker(t).mul,\n                   liveNear: hl[0], liveFar: hl[1], meanNear: hm[0], meanFar: hm[1] });",
    "      const modes = {};\n      for (const mode of ['none', 'ink', 'body']) { const hl = halves(live, bare, mode, liveNB), hm = halves(mean, bare, mode, meanNB); modes[mode] = { liveNear: hl[0], liveFar: hl[1], meanNear: hm[0], meanFar: hm[1] }; }\n      flick.push({ t: t, inClip: inClip, mul: P.__lavaFlicker(t).mul, modes: modes, liveNear: modes.ink.liveNear, liveFar: modes.ink.liveFar, meanNear: modes.ink.meanNear, meanFar: modes.ink.meanFar });");
rep("      const live = grab(nb[0], nb[1], nb[2]);\n      P.__lavaFlickerOff(true);\n      P.repaint();\n      const mean = grab(nb[0], nb[1], nb[2]);",
    "      const live = grab(nb[0], nb[1], nb[2]);\n      window.__V.skipBody = true; P.repaint(); const liveNB = grab(nb[0], nb[1], nb[2]); window.__V.skipBody = false;\n      P.__lavaFlickerOff(true);\n      P.repaint();\n      const mean = grab(nb[0], nb[1], nb[2]);\n      window.__V.skipBody = true; P.repaint(); const meanNB = grab(nb[0], nb[1], nb[2]); window.__V.skipBody = false;");
/* 4. report all three after LB5 */
rep("} catch (e) {\n  console.log('  FAIL  !! '", "  for (const mode of ['none', 'ink', 'body']) {\n    const rr = out.flick.map((f) => ({ near: dB(f.modes[mode].liveNear, f.modes[mode].meanNear), far: dB(f.modes[mode].liveFar, f.modes[mode].meanFar), px: f.modes[mode].liveNear ? f.modes[mode].liveNear[3] : 0, pxFar: f.modes[mode].liveFar ? f.modes[mode].liveFar[3] : 0 }));\n    console.log('  DIAG LB5 mask=' + mode + ' near swing ' + spread(rr.map((r) => r.near)).toFixed(3) + ' far swing ' + spread(rr.map((r) => r.far)).toFixed(3) + ' nearPx ' + rr.map((r) => r.px).join('/') + ' farPx ' + rr.map((r) => r.pxFar).join('/') + ' rows ' + rr.map((r) => r.near.toFixed(2)).join(','));\n  }\n} catch (e) {\n  console.log('  FAIL  !! '");
fs.writeFileSync(OUT, s);
console.log('lb-diag.mjs written', s.length);

const fs = require("fs");
const NL = String.fromCharCode(10);
const rep = (f, a, b) => { let s = fs.readFileSync(f, "utf8"); if (!s.includes(a)) throw new Error("anchor " + f + " :: " + a.slice(0, 50)); fs.writeFileSync(f, s.replace(a, b)); };
let p5 = fs.readFileSync("part5.txt", "utf8").split(NL);
const i1 = p5.findIndex((l) => l.startsWith("A1 off-paint fill rate"));
p5[i1] = [
"A1 off-paint fill rate ....... INVALID (1 valid pair of the 5 required). Interleaved triples, served md5 asserted, harness a1c-vero (byte-identical to the builder file):",
"     p1 (HEAD / r18 / r18-nocache, 01:22:37Z..01:25:59Z): r18 arm INVALID - maxRafGapLast10 9391.8 ms (> 250), last-10 fills 3.84 /s from a stalled window.",
"     p2 (nocache / r18 / HEAD, 01:28:10Z..): r18 last-10 fills 34.25 /s <= bound 1.25 x 35.54 = 44.42 (i GREEN); 34.25 < first-10 57.31 (ii GREEN); non-fill off-paint 0.00 /s (iii GREEN); evictions 0 with 34.25 fills /s (not a bare zero); 91 Hz, chrome.exe 9, 44.1 paints/s, gap 215 ms. GREEN.",
"     p3 (HEAD / r18 / nocache): r18 gap 759 ms and nocache gap 1694 ms - INVALID (r18 read 21.11 fills /s against first-10 39.55).",
"     HEAD rows: asserted absence (A1 fill-path attribution and product eviction census absent, 2 of 2) in all three triples.",
"     cA1 (served mutant, K = 3 off-screen draws per paint outside rAF): r18 non-fill off-paint 0.00 -> 105.88 /s against 3 x 32.95 = 98.8 expected (fills unmoved at 35.88); HEAD 131.23 /s against 3 x 44.98 = 134.9. FIRED on both trees, on the (iii) line, within 7 percent of K x paints/s (arm-average paints/s). Phone: N-A under the vacuity law (0 resident cells)."
].join(NL);
const i5 = p5.findIndex((l) => l.startsWith("A5 PNG exports"));
p5[i5] = "A5 PNG exports ............... DESKTOP GREEN, phone N-A (vacuity). r18 0.0000 toDataURL /s (01:41:26Z, 36 Hz, 43.0 paints/s), HEAD 0.0000 (01:42:48Z). cA5 (one toDataURL per paint outside rAF) FIRED on both trees: r18 4.54 /s at 4.32 paints/s, HEAD 4.12 /s at 4.11 paints/s (control arms carry gaps of 278-293 ms, the cost of the control itself). MANDATORY NOTE: HEAD also reads 0, so this clause does not separate the trees.";
const i6 = p5.findIndex((l) => l.startsWith("A6 synchronous read-back"));
p5[i6] = "A6 synchronous read-back ..... DESKTOP GREEN, phone N-A (vacuity). r18 0.0000 Mpx/s in-paint and off-paint (01:47:59Z, 36 Hz, 42.8 paints/s), HEAD 0.0000 (01:49:23Z). cA6 (100x100 getImageData per paint) FIRED on both trees: r18 0.110 Mpx/s in-paint, HEAD 0.120 (> the 0.05 line). Same HEAD-reads-zero note.";
fs.writeFileSync("part5.txt", p5.join(NL));
rep("part6.txt", "[BLOCKER 3] LAYER A cannot be scored GREEN - A1 NOT REACHED; A3 INVALID (no real eviction); A4 INVALID (cA4 never fired on r18); A5, A6 NOT REACHED (no controls, no phone); A7 INVALID (must-fail cannot fire); R1 INVALID (instrument). INVALID and NOT REACHED block exactly as RED does (brief section 2). Only A2 is GREEN (2 valid pairs + cA2rim fired). Criterion defects P1-P4 for Tim.",
"[BLOCKER 3] LAYER A cannot be scored GREEN - A1 INVALID (1 valid pair of 5; two r18 windows had 759 ms and 9.4 s rAF gaps); A3 INVALID (no real eviction); A4 INVALID (cA4 never fired on r18); A7 INVALID (must-fail cannot fire); R1 INVALID (instrument). INVALID blocks exactly as RED does (brief section 2). GREEN with fired controls: A2 (2 valid pairs, cA2 and cA2rim), A5 and A6 desktop (cA5 / cA6 on both trees); every phone clause N-A (0 resident cells). Criterion defects P1-P4 for Tim; A1 needs only box time.");
rep("VERDICT.txt", "LAYER A cannot be scored GREEN (A1 A3 A4 A5 A6 A7 R1 INVALID or NOT REACHED; only A2 has valid GREEN pairs)", "LAYER A cannot be scored GREEN (A1 A3 A4 A7 R1 INVALID; A2, A5, A6 desktop GREEN with fired controls; phone all N-A)");

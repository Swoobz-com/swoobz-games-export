/* rvpeek.mjs — LOOK BEFORE MEASURING. Writes zoomed crops of all three
 * subjects so a human (and the agent) sees the actual stones before any
 * segmenter is chosen. Votes on nothing. Reads only .bin.
 */
import { join } from 'node:path';
import { load, crop, writePng, HERE, f, quadW } from './rvlib.mjs';

const { ref, dock, oursOff, oursOn } = load();
const P = oursOff.P;
console.log(`ours ${oursOff.w}x${oursOff.h}  ROWS ${P.ROWS} COLS ${P.COLS}`);
console.log(`cellWDev row0 ${f(P.cellWDev[0], 2)}  mid ${f(P.cellWDev[P.ROWS >> 1], 2)}  last ${f(P.cellWDev[P.ROWS - 1], 2)}`);
console.log(`rowsDev  ${f(P.rowsDev[0], 1)} .. ${f(P.rowsDev[P.ROWS], 1)}`);
console.log(`colsDev  ${f(P.colsDev[0], 1)} .. ${f(P.colsDev[P.COLS], 1)}`);
console.log(`quadW(ref) y=120 ${f(quadW(120), 1)}  y=360 ${f(quadW(360), 1)}  y=620 ${f(quadW(620), 1)}`);

const W = (n, img) => { writePng(join(HERE, n), img); console.log('  wrote', n, img.w + 'x' + img.h); };

/* REFERENCE — three depths, 5x, each ~200x110 source px */
W('PEEK-REF-FAR.png',  crop(ref, 420, 120, 620, 230, 5));
W('PEEK-REF-MID.png',  crop(ref, 380, 380, 620, 500, 5));
W('PEEK-REF-NEAR.png', crop(ref, 300, 560, 560, 660, 5));
W('PEEK-REF-WIDE.png', crop(ref, 200, 400, 1100, 680, 2));

/* DOCK — same three depths */
W('PEEK-DOCK-FAR.png',  crop(dock, 420, 170, 640, 270, 5));
W('PEEK-DOCK-MID.png',  crop(dock, 380, 380, 620, 500, 5));
W('PEEK-DOCK-NEAR.png', crop(dock, 300, 560, 560, 670, 5));
W('PEEK-DOCK-WIDE.png', crop(dock, 200, 400, 1100, 680, 2));

/* OURS — dots-off, three depths, 3x (our px/cell is ~2x the reference's) */
const cx = oursOff.w >> 1;
const yAt = (r) => Math.round(P.centresDev[r]);
W('PEEK-OURS-FAR.png',  crop(oursOff, cx - 200, yAt(8) - 60, cx + 200, yAt(8) + 60, 3));
W('PEEK-OURS-MID.png',  crop(oursOff, cx - 220, yAt(25) - 70, cx + 220, yAt(25) + 70, 3));
W('PEEK-OURS-NEAR.png', crop(oursOff, cx - 250, yAt(42) - 80, cx + 250, yAt(42) + 80, 3));
W('PEEK-OURS-WIDE.png', crop(oursOff, 0, yAt(14), oursOff.w, yAt(38), 1));
W('PEEK-OURSON-MID.png', crop(oursOn, cx - 220, yAt(25) - 70, cx + 220, yAt(25) + 70, 3));

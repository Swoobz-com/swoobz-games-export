import path from "node:path";
import { pathToFileURL } from "node:url";
const S = path.dirname(new URL(import.meta.url).pathname.slice(1));
const M = await import(pathToFileURL(`${S}/rebuild/keno/js/math.js`).href);
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function draw(seed, index) { const r = mulberry(seed * 1000003 + index); const pool = Array.from({ length: M.BOARD_SIZE }, (_, i) => i); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } return pool.slice(0, M.DRAW_COUNT); }
const picks = [0, 1, 2], stake = 1000000n; const found = [];
for (let seed = 1; seed <= 3000 && found.length < 4; seed++) {
	let w = 0n, r = 0n, k25 = null, k5 = null, kUp = null;
	for (let i = 1; i <= 100; i++) { const hits = M.countHits(picks, draw(seed, i)); const pay = M.settlePayout(stake, 3, hits, "classic"); w += stake; r += pay; if (k25 === null && w - r >= 25n * stake) k25 = i; if (k5 === null && pay >= 5n * stake) k5 = i; if (kUp === null && r > w) kUp = i; }
	if (k25 !== null && k5 !== null && kUp !== null && k25 < 90 && k5 < 90) found.push({ seed, k25, k5, kUp });
}
console.log(JSON.stringify(found), "pay row 3 picks:", [0, 1, 2, 3].map((h) => String(M.multiplierBps(3, h, "classic"))).join(","));

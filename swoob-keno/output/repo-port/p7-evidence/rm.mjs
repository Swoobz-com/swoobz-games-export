// reduced motion: the wheel must not turn (OS setting), but data-spins still counts each fire
import { launch, open, pick, sleep } from "./lib.mjs";
const b = await launch();
try {
	const { p, f } = await open(b, 390, 844);
	await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
	await pick(f);
	await sleep(400);
	const out = await f.evaluate(() => new Promise((res) => {
		const fire = document.getElementById("v2Fire");
		let maxDeg = 0;
		const t0 = performance.now();
		const loop = () => { const a = getComputedStyle(fire, "::after"); const deg = a.rotate === "none" ? 0 : parseFloat(a.rotate); if (deg > maxDeg) maxDeg = deg; if (performance.now() - t0 < 1200) requestAnimationFrame(loop); else res({ maxDeg, anim: a.animationName, spins: fire.dataset.spins, mm: matchMedia("(prefers-reduced-motion: reduce)").matches }); };
		document.getElementById("play").click();
		requestAnimationFrame(loop);
	}));
	console.log(JSON.stringify(out));
} finally { await b.close(); }

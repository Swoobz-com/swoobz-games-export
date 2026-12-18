// REC installs the per-round recorder inside the keno frame: events with times, wheel rotate samples per rAF
export function REC() {
	const fire = document.getElementById("v2Fire"), html = document.documentElement;
	window.__w = { rounds: [] };
	addEventListener("swoob:ui", (e) => {
		const d = e.detail, t = performance.now();
		if (d.type === "state") return;
		if (d.type === "round-start") {
			const r = { t0: t, pace: html.dataset.kenoPace, next: html.dataset.kenoPaceNext, auto: html.hasAttribute("data-lkn-auto"), spins0: Number(fire.dataset.spins || 0), ev: [], s: [], left: document.getElementById("v2Auto").innerText };
			window.__w.rounds.push(r);
			const loop = () => { const a = getComputedStyle(fire, "::after").rotate; r.s.push([Math.round((performance.now() - r.t0) * 10) / 10, a === "none" ? 0 : Math.round(parseFloat(a) * 10) / 10]); if (performance.now() - r.t0 < 1200) requestAnimationFrame(loop); };
			requestAnimationFrame(loop);
		}
		const r = window.__w.rounds[window.__w.rounds.length - 1];
		if (r) r.ev.push([d.type, Math.round((t - r.t0) * 10) / 10]);
	});
}

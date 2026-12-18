// in-frame sampler: max overlap (px) between pennants (.lkn-flag) and the Play Safe / Fair Check tags during every round
export function PEN() {
	const html = document.documentElement;
	window.__pen = { rounds: [] };
	const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && Number(getComputedStyle(e).opacity) >= 0.05; };
	const ov = (a, b) => [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
	addEventListener("swoob:ui", (e) => {
		if (e.detail.type !== "round-start") return;
		const r = { pace: html.dataset.kenoPace, maxY: 0, maxX: 0, frames: 0, over: 0, worst: null, fs: [] }; window.__pen.rounds.push(r);
		const t0 = performance.now(); let tail = 0;
		const loop = () => {
			const tags = ["#lknSafe", "#lknSeal"].map((q) => document.querySelector(q)).filter((x) => x && vis(x));
			const flags = [...document.querySelectorAll(".lkn-flag")].filter(vis);
			r.frames++; let fy = 0;
			for (const t of tags) for (const g of flags) { const [x, y] = ov(g.getBoundingClientRect(), t.getBoundingClientRect()); if (x > 0.5 && y > 0.5) { fy = Math.max(fy, y); if (y > r.maxY) { r.maxY = y; r.maxX = x; r.worst = [g.textContent.trim(), t.id, Math.round(performance.now() - t0)]; } } }
			if (fy > 0.5) r.over++;
			r.fs.push(Math.round(fy * 10) / 10);
			if (html.dataset.roundState === "idle") tail++;
			if (tail < 30 && performance.now() - t0 < 30000) requestAnimationFrame(loop);
		};
		requestAnimationFrame(loop);
	});
}

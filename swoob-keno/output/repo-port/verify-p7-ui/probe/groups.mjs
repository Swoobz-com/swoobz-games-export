// GROUPS: pairwise overlap between named layout groups (my own list: every visible block)
export function GROUPS() {
	const G = { cells: "#board .cell", chart: "#v2Chart", risk: "#v2Risk", fire: "#v2Fire", strip: "#v2Strip", plate: "#v2Plate", pennants: ".lkn-flag", tags: "#lknSafe,#lknSeal", fireRow: "#v2Random,#v2Clear", betRow: "#v2Auto,#v2Bet,#v2Turbo", menu: "#v2Menu,#v2Help", line: "#v2Line" };
	const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && Number(getComputedStyle(e).opacity) >= 0.05; };
	const items = [];
	for (const [g, sel] of Object.entries(G)) for (const e of document.querySelectorAll(sel)) if (vis(e)) items.push({ g, r: e.getBoundingClientRect() });
	const out = {};
	for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
		const A = items[i], B = items[j]; if (A.g === B.g) continue;
		const ox = Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left), oy = Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top);
		if (ox > 0.5 && oy > 0.5) { const k = A.g + " x " + B.g; const m = out[k] || { n: 0, maxOy: 0, maxOx: 0 }; m.n++; m.maxOy = Math.max(m.maxOy, Math.round(oy * 10) / 10); m.maxOx = Math.max(m.maxOx, Math.round(ox * 10) / 10); out[k] = m; }
	}
	return out;
}

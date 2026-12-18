// AUDIT runs inside the keno iframe: every visible control / text run / cell, overlaps, clip, tap area, input font
export function AUDIT() {
	const W = innerWidth, H = innerHeight;
	const vis = (e) => { try { if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false; } catch (_) {} const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && Number(getComputedStyle(e).opacity) >= 0.05; };
	const name = (e) => (e.id ? "#" + e.id : e.tagName.toLowerCase() + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/)[0] : ""));
	const sheet = [...document.querySelectorAll("#autoConfig,#kenoBetCfg")].find((e) => !e.hidden && vis(e)) || null;
	const items = [];
	const CTL = "button,input,select,textarea,[role=button],a[href],.cell,.lkn-flag";
	const clipR = (rect, start) => { let r = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }; for (let a = start; a && a !== document.documentElement; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.overflowX === "visible" && cs.overflowY === "visible") continue; const q = a.getBoundingClientRect(); r = { left: Math.max(r.left, q.left), top: Math.max(r.top, q.top), right: Math.min(r.right, q.right), bottom: Math.min(r.bottom, q.bottom) }; } return r; };
	for (const e of document.body.querySelectorAll("*")) {
		if (!vis(e)) continue;
		let rect = null, kind = null;
		const tn = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
		if (e.matches(CTL)) { rect = e.getBoundingClientRect(); kind = "ctl"; }
		else if (tn.length) {
			const rg = document.createRange(); rg.selectNodeContents(e);
			const rs = [...rg.getClientRects()].filter((q) => q.width > 0);
			if (rs.length) { kind = "txt"; rect = { left: Math.min(...rs.map((q) => q.left)), top: Math.min(...rs.map((q) => q.top)), right: Math.max(...rs.map((q) => q.right)), bottom: Math.max(...rs.map((q) => q.bottom)) }; }
		}
		if (rect && !(rect.right <= 0 || rect.left >= W || rect.bottom <= 0 || rect.top >= H)) items.push({ e, kind, rect, vr: clipR(rect, kind === "txt" ? e : e.parentElement), n: name(e), layer: sheet && sheet.contains(e) ? "sheet" : "base" });
	}
	const ix = (a, b) => [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
	const overlaps = [];
	for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
		const A = items[i], B = items[j];
		if (A.layer !== B.layer || A.e.contains(B.e) || B.e.contains(A.e)) continue;
		if (A.vr.right - A.vr.left < 3 || A.vr.bottom - A.vr.top < 3 || B.vr.right - B.vr.left < 3 || B.vr.bottom - B.vr.top < 3) continue;
		const [ox, oy] = ix(A.vr, B.vr);
		if (ox > 1.5 && oy > 1.5) overlaps.push([A.n + "(" + A.kind + ")", B.n + "(" + B.kind + ")", Math.round(ox * 10) / 10, Math.round(oy * 10) / 10]);
	}
	const sheetCovers = [];
	if (sheet) { const S = sheet.getBoundingClientRect(); for (const it of items) if (it.layer === "base") { const [ox, oy] = ix(it.vr, S); if (ox > 1.5 && oy > 1.5) sheetCovers.push(it.n); } }
	const clipped = [];
	for (const it of items) {
		const e = it.e, cs = getComputedStyle(e), r = it.rect;
		if (r.right > W + 1 || r.left < -1) clipped.push([it.n, "outside viewport x", Math.round(r.left), Math.round(r.right)]);
		if (e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== "visible" && e.clientWidth > 0) clipped.push([it.n, "scrollW>clientW", e.scrollWidth, e.clientWidth]);
		for (let a = e.parentElement; a && a !== document.documentElement; a = a.parentElement) {
			const ac = getComputedStyle(a); if (ac.overflowX === "visible" && ac.overflowY === "visible") continue;
			const q = a.getBoundingClientRect(); if (q.width === 0) continue;
			if (r.right > q.right + 1.5 || r.left < q.left - 1.5) { clipped.push([it.n, "clipped by " + name(a), Math.round(r.left - q.left), Math.round(r.right - q.right)]); break; }
		}
	}
	const tap = (el) => { const r = el.getBoundingClientRect(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
		for (let y = Math.max(0, r.top - 12); y <= Math.min(H - 1, r.bottom + 12); y += 2) for (let x = Math.max(0, r.left - 12); x <= Math.min(W - 1, r.right + 12); x += 2) { const t = document.elementFromPoint(x, y); if (t && (t === el || el.contains(t))) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
		return x1 < x0 ? [0, 0] : [Math.round(x1 - x0 + 2), Math.round(y1 - y0 + 2)]; };
	const tapSmall = [], taps = [];
	for (const it of items) if (it.kind === "ctl" && it.e.matches("button,input,select,[role=button]")) {
		const r = it.e.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) continue;
		const t = tap(it.e); taps.push([it.n, t[0], t[1]]);
		const dis = it.e.disabled || it.e.getAttribute("aria-disabled") === "true" ? "disabled" : "live";
		if (t[0] < 44 || t[1] < 44) tapSmall.push([it.n, t[0], t[1], dis]);
	}
	const inputs = [...document.querySelectorAll("input,select,textarea")].filter(vis).map((i) => [i.id || name(i), parseFloat(getComputedStyle(i).fontSize)]);
	const se = document.scrollingElement;
	return { W, H, sheetRect: sheet ? (() => { const q = sheet.getBoundingClientRect(); return [q.left, q.top, q.width, q.height].map(Math.round); })() : null, sheet: sheet ? sheet.id : null, nItems: items.length, overlaps, sheetCovers: [...new Set(sheetCovers)], clipped, tapSmall, taps: taps.filter((t) => /v2Turbo|v2Auto|v2Dec|v2Inc|v2Fire|v2Random|v2Clear|kenoRoundsIn|kenoBetIn|lknAutoGo|lknAutoClose|autoStopBalance|button.lkn-chip|button.lkn-autoclose|button.lkn-autogo|v2Bet|v2-bet-val/.test(t[0])), inputs, docSW: se.scrollWidth, docSH: se.scrollHeight, hOver: Math.max(0, se.scrollWidth - W) };
}

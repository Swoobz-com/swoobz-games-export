() => {
	const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
	const w = document.querySelector(".keno-roundsrow");
	const f = w.querySelector(".keno-rounds");
	const cs = getComputedStyle(f);
	return {
		wrap: r(w), group: r(w.querySelector(".lkn-chips")), cap: r(w.querySelector(".lkn-chips-t")), field: r(f), pos: cs.position, top: cs.top, mt: cs.marginTop, h: cs.height, disp: cs.display,
		wpos: getComputedStyle(w).position, input: r(f.querySelector("input")), note: r(f.querySelector(".keno-note")), unit: r(f.querySelector(".keno-field-u")),
		law: r(document.getElementById("runLaw")), lawTxt: document.getElementById("runLaw").innerText, lawFont: getComputedStyle(document.getElementById("runLaw")).fontSize,
	};
}

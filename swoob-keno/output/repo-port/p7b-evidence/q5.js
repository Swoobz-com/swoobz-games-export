() => {
	const a = document.getElementById("v2Auto");
	const out = [];
	const walk = (rules, sheet) => {
		for (const r of rules) {
			if (r.cssRules && !r.selectorText) walk(r.cssRules, sheet);
			else if (r.selectorText && r.style && (r.style.borderImageSource || r.style.borderImage || r.style.color) && a.matches(r.selectorText.split(",").map((s) => s.trim()).join(",")) ) {
				out.push({ sel: r.selectorText.slice(0, 160), bi: (r.style.borderImage || r.style.borderImageSource || "").slice(0, 60), color: r.style.color, href: (sheet.href || "inline").split("/").pop() });
			}
		}
	};
	for (const s of document.styleSheets) { try { walk(s.cssRules, s); } catch {} }
	return out.slice(-14);
}

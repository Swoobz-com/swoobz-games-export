() => {
	const a = document.getElementById("v2Auto");
	const r = a.getBoundingClientRect();
	const els = document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2).slice(0, 8).map((e) => {
		const cs = getComputedStyle(e);
		return e.tagName + "#" + e.id + "." + String(e.className).slice(0, 40) + " z=" + cs.zIndex + " blend=" + cs.mixBlendMode + " filter=" + cs.filter + " op=" + cs.opacity + " bf=" + cs.backdropFilter;
	});
	const sp = [...a.querySelectorAll("*")].map((e) => e.tagName + "." + e.className + " color=" + getComputedStyle(e).color + " fill=" + getComputedStyle(e).webkitTextFillColor);
	const a2 = getComputedStyle(a, "::after");
	return { els, sp, afterContent: a2.content, afterBg: a2.backgroundColor, afterColor: a2.color, aBlend: getComputedStyle(a).mixBlendMode, aTransition: getComputedStyle(a).transition };
}

() => {
	const a = document.getElementById("v2Auto");
	const cs = getComputedStyle(a);
	const b = getComputedStyle(a, "::before");
	return { cls: a.className, attrs: [...a.attributes].map((x) => x.name + "=" + x.value), fill: cs.webkitTextFillColor, stroke: cs.webkitTextStrokeColor, color: cs.color, shadow: cs.textShadow, beforeBg: b.backgroundColor, beforeContent: b.content, htmlAttrs: [...document.documentElement.attributes].map((x) => x.name + "=" + x.value).join(" ").slice(0, 300) };
}

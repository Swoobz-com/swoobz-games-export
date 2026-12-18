() => {
	const c = document.getElementById("autoConfig");
	const body = c.querySelector(".lkn-autobody");
	const fld = body.querySelector(".keno-rounds");
	fld.style.display = "none";
	const a = { shNoField: body.scrollHeight, ch: body.clientHeight };
	fld.style.display = "";
	const cs = getComputedStyle(body);
	const kids = [...body.children].filter((e) => e.getBoundingClientRect().height > 0).map((e) => (e.className || e.tagName) + ":" + Math.round(e.getBoundingClientRect().height));
	return { ...a, gap: cs.rowGap, pad: cs.paddingTop + "/" + cs.paddingBottom, kids, lawFont: getComputedStyle(document.getElementById("runLaw")).fontSize, lawLH: getComputedStyle(document.getElementById("runLaw")).lineHeight, lawLines: document.getElementById("runLaw").textContent.length };
}

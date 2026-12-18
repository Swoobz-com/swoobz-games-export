const base = "file:///C:/Users/Erstr/swoobz-keno/app/platform/public/originals/keno/js/";
const math = await import(base + "math.js");
const { payDisclosureText, payDisclosure } = await import(base + "pay-disclosure.js");
const ke = (t) => (Number(t) / 100).toFixed(1);
for (const risk of math.RISKS) {
	const d = payDisclosure(math, risk);
	console.log("[payNote]", payDisclosureText(math, risk, risk[0].toUpperCase() + risk.slice(1)));
	console.log("[look-N chip] RTP " + ke(d.rtpMinBps) + "-" + ke(d.rtpMaxBps) + "%: paid back over many rounds");
}

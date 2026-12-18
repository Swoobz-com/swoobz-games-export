import fs from "node:fs";
process.chdir("../logs");
const specs = fs.readdirSync(".").filter((n) => /^ab-before-\d+x\d+\.json$/.test(n)).map((n) => n.replace("ab-before-", "").replace(".json", ""));
const key = (o) => (o.overlaps || []).map((x) => x[0] + " x " + x[1] + " " + x[2] + "x" + x[3]);
const ck = (o) => (o.clipped || []).filter((c) => !/#v2Live/.test(c[0])).map((c) => c.join(":"));
const rd = (n) => { try { return JSON.parse(fs.readFileSync(n)); } catch (e) { return null; } };
for (const sp of specs) {
	const A = rd("ab-before-" + sp + ".json"), B = rd("ab-after-" + sp + ".json");
	if (!B) { console.log(sp, "after missing"); continue; }
	console.log("== " + sp, "iframe before", JSON.stringify(A.iframe), "after", JSON.stringify(B.iframe), "inner", A.idle.W + "x" + A.idle.H, B.idle.W + "x" + B.idle.H);
	for (const st of ["idle", "autoOpen"]) {
		const a = A[st], b = B[st];
		console.log(" [" + st + "] before overlaps", JSON.stringify(key(a)), "| after", JSON.stringify(key(b)));
		console.log("   clipped before", JSON.stringify(ck(a)), "| after", JSON.stringify(ck(b)));
		console.log("   hOver", a.hOver, b.hOver, "sheetRect", JSON.stringify(a.sheetRect), JSON.stringify(b.sheetRect));
	}
}

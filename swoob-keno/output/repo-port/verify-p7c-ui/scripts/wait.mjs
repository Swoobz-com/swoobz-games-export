import fs from "node:fs";
const f = process.argv[2];
const ms = Number(process.argv[3] || 100000);
const t0 = Date.now();
const rd = () => fs.readFileSync(f, "utf8").replace(/\0/g, "");
const iv = setInterval(() => {
	const s = rd();
	if (/^end /m.test(s)) { console.log("finished"); process.exit(0); }
	if (Date.now() - t0 > ms) { console.log("running:", s.split("\n").filter((l) => /^---|server now/.test(l)).slice(-2).join(" | ")); process.exit(0); }
}, 2000);

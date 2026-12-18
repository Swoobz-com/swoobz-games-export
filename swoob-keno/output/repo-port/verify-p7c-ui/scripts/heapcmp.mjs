import fs from "node:fs";
const OUT = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7c-ui";
for (const n of process.argv.slice(2)) {
	const j = JSON.parse(fs.readFileSync(`${OUT}/e-${n}.json`, "utf8"));
	const h = j.heap; const rounds = j.S.ev.filter((e) => e[1] === "rearm").length;
	const first = h[0], last = h.at(-1);
	console.log(n, "rounds", rounds, "heap", h.map((x) => `${x.tag}:${x.heapMB}MB/${x.nodes}n/${x.listeners}L`).join(" "), "| nodes per round", ((last.nodes - first.nodes) / rounds).toFixed(1), "| MB per round", ((last.heapMB - first.heapMB) / rounds * 1024).toFixed(1) + "KB");
}

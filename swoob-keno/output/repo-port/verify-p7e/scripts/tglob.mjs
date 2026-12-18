// Task 6 runtime: does the shipped page expose the typed() handle or any new global? compare window own keys of the game frame: new (5511) vs prev (5512)
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const b = await launch();
const res = {};
try {
	for (const [tag, url] of [["new", "http://127.0.0.1:5511/"], ["prev", "http://127.0.0.1:5512/"]]) {
		const { p, f } = await open(b, 390, 844, { url, init: () => { try { localStorage.clear(); } catch {} } });
		await pick(f); await sleep(500);
		res[tag] = await f.evaluate(() => {
			const keys = Object.getOwnPropertyNames(window).filter((k) => !/^(on|webkit)/.test(k)).sort();
			const found = [];
			const seen = new WeakSet();
			const walk = (o, path, d) => { if (!o || (typeof o !== "object" && typeof o !== "function") || d > 3 || seen.has(o)) return; seen.add(o); let ks = []; try { ks = Object.getOwnPropertyNames(o); } catch { return; } for (const k of ks) { if (k === "typed") found.push(path + "." + k); let v; try { v = o[k]; } catch { continue; } if (k !== "window" && k !== "document" && k !== "parent" && k !== "top" && k !== "self" && k !== "frames" && k !== "opener" && k !== "frameElement") walk(v, path + "." + k, d + 1); } };
			const custom = keys.filter((k) => !(k in Object.getPrototypeOf(window)) );
			return { keys, nKeys: keys.length, typedPathsFoundInCustomGlobals: (() => { for (const k of ["kenoHost", "__lkn", "kenoConsole"]) if (window[k]) walk(window[k], "window." + k, 0); return found; })(), hasKenoConsoleGlobal: Object.keys(window).filter((k) => /console|bet|keno|lkn/i.test(k)) };
		});
		await p.close();
	}
} finally { await b.close(); }
const a = new Set(res.new.keys), c = new Set(res.prev.keys);
const out = { onlyInNew: res.new.keys.filter((k) => !c.has(k)), onlyInPrev: res.prev.keys.filter((k) => !a.has(k)), typedNew: res.new.typedPathsFoundInCustomGlobals, typedPrev: res.prev.typedPathsFoundInCustomGlobals, kenoishKeysNew: res.new.hasKenoConsoleGlobal, kenoishKeysPrev: res.prev.hasKenoConsoleGlobal, nKeys: [res.new.nKeys, res.prev.nKeys] };
console.log(JSON.stringify(out));
fs.writeFileSync(`${OUT}/task6-globals.json`, JSON.stringify(out, null, 1));

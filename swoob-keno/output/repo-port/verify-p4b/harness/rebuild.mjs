import { pathToFileURL } from "node:url";
import fs from "node:fs";
const P = "C:/Users/Erstr/swoobz-keno/app/platform";
const SRC = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree";
const OUT = process.argv[2];
const m = await import(pathToFileURL(P + "/lib/casino/keno/build-presentation.mjs").href);
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const r = m.buildKenoPresentation({ sourceDir: SRC, outDir: OUT + "/keno", docOut: OUT + "/keno-document.ts" });
console.log("files", r.files.length, "modules", r.modules.length);

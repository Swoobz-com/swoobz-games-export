// node build.mjs [base]  -> out/harness.js (candidate) or out/harness-base.js (e97b1a2fa components)
import { createRequire } from "node:module";
import path from "node:path";
const PLATFORM = "C:/Users/Erstr/swoobz-keno/app/platform";
const BASEC = path.resolve("../base/app/platform/components/casino/keno");
const useBase = process.argv[2] === "base";
const require = createRequire(PLATFORM + "/package.json");
const fromVitest = createRequire(require.resolve("vitest/package.json"));
const fromVite = createRequire(fromVitest.resolve("vite/package.json"));
const esbuild = fromVite("esbuild");
const atAlias = { name: "at-alias", setup(b) {
  b.onResolve({ filter: /^@[/]components[/]casino[/]keno[/]/ }, (args) => {
    if (!useBase) return undefined;
    return b.resolve("./" + args.path.slice("@/components/casino/keno/".length), { resolveDir: BASEC, kind: args.kind });
  });
} };
const outfile = path.resolve(useBase ? "out/harness-base.js" : "out/harness.js");
const res = await esbuild.build({
  entryPoints: [path.resolve("entry.tsx")], plugins: [atAlias],
  bundle: true, outfile, format: "esm", platform: "browser", target: "es2022",
  jsx: "automatic", minify: true, sourcemap: false, logLevel: "warning",
  nodePaths: [PLATFORM + "/node_modules"],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  metafile: true, tsconfig: PLATFORM + "/tsconfig.json",
});
const ins = Object.keys(res.metafile.inputs);
console.log(useBase ? "BASE" : "CAND", "built; inputs:", ins.length, "keno inputs:", ins.filter((k) => /casino[/]keno/.test(k)).map((k) => k.replace(/.*casino[/]keno[/]/, "")).slice(0, 12).join(","));
console.log("keno-document source dir:", ins.filter((k) => /keno-document\.ts/.test(k)));

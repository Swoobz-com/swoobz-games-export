import { createRequire } from "node:module";
import path from "node:path";
const PLATFORM = "C:/Users/Erstr/swoobz-keno/app/platform";
const require = createRequire(PLATFORM + "/package.json");
const fromVitest = createRequire(require.resolve("vitest/package.json"));
const fromVite = createRequire(fromVitest.resolve("vite/package.json"));
const esbuild = fromVite("esbuild");
const atAlias = { name: "at-alias", setup(b) {
  b.onResolve({ filter: /^@[/]/ }, (args) => b.resolve("./" + args.path.slice(2), { resolveDir: PLATFORM, kind: args.kind }));
} };
const res = await esbuild.build({
  entryPoints: [path.resolve("entry.tsx")],
  bundle: true, outfile: path.resolve("out/harness.js"), format: "esm", platform: "browser", target: "es2022",
  jsx: "automatic", minify: true, sourcemap: false, logLevel: "warning",
  nodePaths: [PLATFORM + "/node_modules"],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  metafile: true,
  tsconfig: PLATFORM + "/tsconfig.json",
});
const ins = Object.keys(res.metafile.inputs);
console.log("built; inputs:", ins.length, "next-ish:", ins.filter(k => /next[/]|server-only/.test(k)).slice(0, 5));

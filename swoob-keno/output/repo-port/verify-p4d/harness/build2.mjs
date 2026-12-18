// node build2.mjs <platformRoot> <outfile> : bundle entry.tsx against components found under <platformRoot> (tsconfig paths from there), deps from the worktree node_modules
import { createRequire } from "node:module";
import path from "node:path";
const WT = "C:/Users/Erstr/swoobz-keno/app/platform";
const [platformRoot, out] = process.argv.slice(2);
const require = createRequire(WT + "/package.json");
const fromVitest = createRequire(require.resolve("vitest/package.json"));
const fromVite = createRequire(fromVitest.resolve("vite/package.json"));
const esbuild = fromVite("esbuild");
const kenoOverride = process.argv[4];
const atAlias = { name: "at-alias", setup(b) { b.onResolve({ filter: /^@[/]components[/]casino[/]keno[/]/ }, (args) => { if (!kenoOverride) return undefined; return b.resolve("./" + args.path.slice("@/components/casino/keno/".length), { resolveDir: kenoOverride, kind: args.kind }); }); } };
const res = await esbuild.build({ plugins: [atAlias],
  entryPoints: [path.resolve("entry.tsx")], bundle: true, outfile: path.resolve(out), format: "esm", platform: "browser", target: "es2022",
  jsx: "automatic", minify: true, sourcemap: false, logLevel: "warning", nodePaths: [WT + "/node_modules"],
  define: { "process.env.NODE_ENV": JSON.stringify("production") }, metafile: true, tsconfig: platformRoot + "/tsconfig.json",
});
const ins = Object.keys(res.metafile.inputs);
const norm = (k) => path.resolve(k).split(path.sep).join("/");
console.log("built", out, "inputs", ins.length);
console.log("sources outside platformRoot:", ins.filter((k) => !/node_modules/.test(k)).map(norm).filter((k) => !k.startsWith(platformRoot)).slice(0, 10));
console.log("keno-document from:", ins.filter((k) => /keno-document/.test(k)).map(norm));

// node build.mjs <commit> -> out/h-<commit>.js ; aliases the keno components to that commit's archived tree
import { createRequire } from "node:module";
import path from "node:path";
const PLATFORM = "C:/Users/Erstr/swoobz-keno/app/platform";
const commit = process.argv[2];
const BASEC = path.resolve(`../${commit}-tree/app/platform/components/casino/keno`);
const require = createRequire(PLATFORM + "/package.json");
const fromVitest = createRequire(require.resolve("vitest/package.json"));
const fromVite = createRequire(fromVitest.resolve("vite/package.json"));
const esbuild = fromVite("esbuild");
const atAlias = { name: "at-alias", setup(b) {
  b.onResolve({ filter: /^@[/]components[/]casino[/]keno[/]/ }, (args) =>
    b.resolve("./" + args.path.slice("@/components/casino/keno/".length), { resolveDir: BASEC, kind: args.kind }));
} };
const outfile = path.resolve(`out/h-${commit}.js`);
const res = await esbuild.build({
  entryPoints: [path.resolve("entry.tsx")], plugins: [atAlias],
  bundle: true, outfile, format: "esm", platform: "browser", target: "es2022",
  jsx: "automatic", minify: true, sourcemap: false, logLevel: "warning",
  nodePaths: [PLATFORM + "/node_modules"],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  metafile: true, tsconfig: PLATFORM + "/tsconfig.json",
});
const ins = Object.keys(res.metafile.inputs).filter((k) => /keno-document\.ts/.test(k));
console.log(commit, "built; keno-document from:", ins);

/* VEROTTY R19 primary: helpers. HEAD LF archive in-repo, junction-safe removal, CPU, chrome count, log. */
import { spawnSync, execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
export const ROOT = resolve("C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man");
export const V = join(ROOT, "output/perf-s45-20260913/round19/verify/primary");
export const VLOG = join(V, "VERIFY-LOG-primary.txt");
export const HEAD_LF_MD5 = "18650781923c1e7ad875167239c99625";
export const R19_MD5 = "ade7362d8b37447756d702e7128b9265";
export const md5 = (b) => createHash("md5").update(b).digest("hex");
export const md5File = (p) => md5(readFileSync(p));
export const utc = () => new Date().toISOString().replace(/[.][0-9]+Z$/, "Z");
export function vlog(line) { const t = utc(); appendFileSync(VLOG, t + " " + line + String.fromCharCode(10)); console.log(t + " " + line); }
export const chromeCount = () => { try { return Number(execSync("powershell -NoProfile -Command \"(Get-Process chrome -ErrorAction SilentlyContinue|Measure-Object).Count\"", { encoding: "utf8" }).trim()); } catch { return -1; } };
export const cpuLoad = () => { try { return Number(execSync("powershell -NoProfile -Command \"(Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average\"", { encoding: "utf8" }).trim()); } catch { return -1; } };
export function makeHeadTree(dir) {
  if (existsSync(dir)) throw new Error("exists " + dir);
  mkdirSync(dir, { recursive: true });
  const tar = dir + ".tar";
  const g = spawnSync("git", ["-c", "core.autocrlf=false", "-c", "core.eol=lf", "archive", "--format=tar", "-o", tar, "HEAD:swoobah-man"], { cwd: resolve(ROOT, ".."), encoding: "utf8" });
  if (g.status !== 0) throw new Error("git archive failed " + g.stderr);
  const t = spawnSync("C:/Windows/System32/tar.exe", ["-xf", tar, "-C", dir], { encoding: "utf8" });
  rmSync(tar, { force: true });
  if (t.status !== 0) throw new Error("tar failed " + t.stderr);
  const bs = String.fromCharCode(92);
  const j = spawnSync("cmd.exe", ["/c", "mklink", "/J", join(dir, "node_modules").split("/").join(bs), resolve(ROOT, "..", "node_modules").split("/").join(bs)], { encoding: "utf8" });
  if (j.status !== 0) throw new Error("junction failed " + j.stdout + j.stderr);
  const m = md5File(join(dir, "js", "xlplay.js"));
  if (m !== HEAD_LF_MD5) throw new Error("HEAD md5 " + m);
  return m;
}
export function removeHeadTree(dir) {
  if (!existsSync(dir)) return;
  const bs = String.fromCharCode(92);
  const jn = join(dir, "node_modules");
  if (existsSync(jn)) spawnSync("cmd.exe", ["/c", "rmdir", jn.split("/").join(bs)], { encoding: "utf8" });
  if (existsSync(jn)) throw new Error("junction not removed " + jn);
  rmSync(dir, { recursive: true, force: true });
}

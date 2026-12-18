/* verify-r1: private working set (MiB) of a process tree (browser + descendants), one PowerShell call. */
const cp = require("child_process");
function tree(rootPid) {
  const ps = "$all = Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine; $set = @{}; $set[" + rootPid + "] = 1; $changed = $true; while ($changed) { $changed = $false; foreach ($p in $all) { if ($set.ContainsKey([int]$p.ParentProcessId) -and -not $set.ContainsKey([int]$p.ProcessId)) { $set[[int]$p.ProcessId] = 1; $changed = $true } } }; $perf = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object { $set.ContainsKey([int]$_.IDProcess) } | Select-Object IDProcess,Name,WorkingSetPrivate,WorkingSet; $perf | ConvertTo-Json -Compress";
  const o = cp.execFileSync("powershell", ["-NoProfile", "-Command", ps], { encoding: "utf8", maxBuffer: 1 << 24 });
  let j = JSON.parse(o || "[]"); if (!Array.isArray(j)) j = [j];
  const kinds = cp.execFileSync("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process -Filter \"ProcessId=" + rootPid + "\" | Select-Object -ExpandProperty ProcessId"], { encoding: "utf8" });
  return { n: j.length, privMiB: Math.round(j.reduce((s, p) => s + p.WorkingSetPrivate, 0) / 1048576 * 10) / 10, wsMiB: Math.round(j.reduce((s, p) => s + p.WorkingSet, 0) / 1048576 * 10) / 10, procs: j.map((p) => ({ pid: p.IDProcess, privMiB: Math.round(p.WorkingSetPrivate / 1048576 * 10) / 10 })).sort((a, b) => b.privMiB - a.privMiB).slice(0, 6) };
}
module.exports = { tree };

"""P5d mutation harness: apply ONE mutation, print a diff, leave restore to restore.py."""
import io, os, shutil, sys

ROOT = "C:/Users/Erstr/swoobz-keno/app/platform"
TILE = os.path.join(ROOT, "lib/casino/originals-tile-rtp.ts")
LOOK = os.path.join(ROOT, "public/originals/keno/ui-s17/look-n.js")

MUTS = {
    # ---- originals-tile-rtp.ts -------------------------------------------
    "ceil-high": (TILE,
        "\tconst high = max.num / (max.den * 10n);",
        "\tconst high = (max.num + max.den * 10n - 1n) / (max.den * 10n);"),
    "round-high": (TILE,
        "\tconst high = max.num / (max.den * 10n);",
        "\tconst high = (max.num * 2n + max.den * 10n) / (max.den * 20n);"),
    "ceil-low": (TILE,
        "\tconst low = min.num / (min.den * 10n);",
        "\tconst low = (min.num + min.den * 10n - 1n) / (min.den * 10n);"),
    "literal": (TILE,
        "\tconst { min, max } = kenoRtpBandRational();\n\tconst low = min.num / (min.den * 10n);\n\tconst high = max.num / (max.den * 10n);\n\treturn `${tenthsToPercent(low)}-${tenthsToPercent(high)}%`;",
        '\treturn "96.1-96.7%";'),
    # ---- shipped bundle: rename the chip binding (rebuild simulation) -----
    "rename": (LOOK,
        "const be=t=>`${t/100n}.${t%100n/10n}`",
        "const zQ9$x=t=>`${t/100n}.${t%100n/10n}`"),
    # ---- shipped bundle: put the float half-up formatter back -------------
    "float": (LOOK,
        "const be=t=>`${t/100n}.${t%100n/10n}`",
        "const be=t=>(Number(t)/100).toFixed(1)"),
}


def backup(path):
    b = path + ".p5dbak"
    if not os.path.exists(b):
        shutil.copyfile(path, b)
    return b


def main():
    name = sys.argv[1]
    path, old, new = MUTS[name]
    backup(path)
    s = io.open(path, encoding="utf-8", newline="").read()
    n = s.count(old)
    if n != 1:
        print("ABORT: pattern count", n, "for", name)
        sys.exit(2)
    s2 = s.replace(old, new)
    if name == "rename":
        # also rewrite the two call sites so the bundle stays valid JS
        for call in ("be(t.rtpMinBps)", "be(t.rtpMaxBps)"):
            c = s2.count(call)
            if c != 1:
                print("ABORT: call site count", c, call)
                sys.exit(2)
            s2 = s2.replace(call, call.replace("be(", "zQ9$x("))
    io.open(path, "w", encoding="utf-8", newline="").write(s2)
    print("MUTANT", name, "applied to", os.path.basename(path))
    print("  -", old[:140])
    print("  +", new[:140])


main()

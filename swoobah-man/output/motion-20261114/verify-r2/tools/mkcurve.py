# builds hv-curve.mjs: the SAME probe code as _qa-hit-visible.mjs (SETUP block, unchanged) with a strikeCurve() that samples own-ink energy at several instants after the blow
G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/_qa-hit-visible.mjs'
L = open(G, encoding='utf8').read().split('\n')
head = L[:355]            # up to and including the closing of window.__hv = {...} ... line 355 is '  };' ; keep SETUP open for the extra fn
txt = '\n'.join(L[:353])  # through the 'strike:' closing '},'  (line 352) and blank
i0 = txt.index("      P.update(DT); await pump();                 // THE FRAME AFTER hitAtMs")
i1 = txt.index("    },\n", i0)
new = open('curve-body.txt', encoding='utf8').read()
txt = txt[:i0] + new + txt[i1:]
txt += "\n    ready: async function (seed) { return await fresh(seed); },\n  };\n})();`;\n"
txt = txt.replace("const PORT = 6120 + (process.pid % 60);", "const PORT = 6120 + (process.pid % 60);\nconst TARGET = process.env.HVTARGET || '';")
open('hv-curve.head.mjs', 'w', encoding='utf8').write(txt)
print('head ok', len(txt))

from pathlib import Path
p=Path(r"C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\_qa-xl-play.mjs")
s=p.read_text(encoding="utf-8")
def rep(old,new,label):
    global s
    n=s.count(old)
    if n!=1: raise SystemExit(f"{label}: expected 1 found {n}")
    s=s.replace(old,new)
rep("import { writeFileSync } from 'node:fs';","import { writeFileSync } from 'node:fs';\nimport { createHash } from 'node:crypto';","hash import")
rep("const OUT = 'output/xlplay/';","const OUT = process.env.XLPLAY_QA_OUT || 'output/xlplay/';","output env")
anchor="""mkdirSync(OUT, { recursive: true });

console.log('');
"""
insert="""mkdirSync(OUT, { recursive: true });
const EXPECTED_MD5 = process.env.XLPLAY_EXPECT_MD5 || '';
const localMd5 = createHash('md5').update(readFileSync(PLAY_SRC)).digest('hex');
if (EXPECTED_MD5 && localMd5 !== EXPECTED_MD5) throw new Error(`xlplay md5 ${localMd5} != expected ${EXPECTED_MD5}`);
console.log(`  tree xlplay md5 ${localMd5}${EXPECTED_MD5 ? ' (asserted)' : ' (not asserted)'}`);

console.log('');
"""
rep(anchor,insert,"md5 assertion")
old="""  await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 30000 });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 30000 });   // S32: the sheets are in and lit
"""
new="""  const waitReady = async (name, expression, timeout) => {
    const forced = process.env.XLPLAY_BREAK_READY === name;
    try { await page.waitForFunction(forced ? 'false' : expression, { timeout }); }
    catch (e) {
      const state = await page.evaluate(() => ({ board:window.BOARD_XL_READY,
        play:!!window.SwoobahXLPlay, art:!!(window.SwoobahXLPlay&&window.SwoobahXLPlay.__artReady),
        artState:window.SwoobahXLPlay&&window.SwoobahXLPlay.__artReady?window.SwoobahXLPlay.__artReady():null }));
      throw new Error(`READINESS ${name} failed after ${timeout} ms; forced=${forced}; state=${JSON.stringify(state)}`);
    }
  };
  await waitReady('BOARD_XL_READY', 'window.BOARD_XL_READY===true', 30000);
  await waitReady('ART_ALL', 'window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', 30000);
"""
rep(old,new,"named readiness")
p.write_text(s,encoding="utf-8",newline="\n")
print('patched qa')

cd C:/Users/Erstr/swoobz-work/m4/verify-r4f/tools
# f4b = f4 with S2 taking a shift (gesture later by `shift` frames) and only the sweep run at the end
sed -e "s/async function S2(v, env, vp) {/async function S2(v, env, vp, shift = 0) {/" \
    -e "s/const A = await p.evaluate(LOOP, 30);/const A = await p.evaluate(LOOP, 30 + shift);/" \
    f4.mjs > f4b.mjs
# drop the three default run loops and the save, append the sweep
grep -v "^for (const \[env, vp\]" f4b.mjs | grep -v "^save('f4.json'" > f4b2.mjs
cat >> f4b2.mjs <<'EOF'
for (const shift of [4, 5, 8, 9]) for (const v of ['new', 'm1']) { const t = await S2(v, false, 'd1280', shift); R[`S2sweep_${v}_${shift}`] = t; console.log('S2sweep', v, 'shift', shift, JSON.stringify({ table: t.table, bad: t.bad, badDrop: t.badDrop, badPlay: t.badPlay, noGesturePlays: t.noGesturePlays })); }
save('f4b.json', R);
EOF
mv f4b2.mjs f4b.mjs
grep -c "shift" f4b.mjs

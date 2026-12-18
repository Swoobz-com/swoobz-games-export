cd C:/Users/Erstr/swoobz-work/m4/verify-r4f
mkdir -p tools data logs
for f in p2.js vc.js seed.js lib4d.mjs; do cp ../verify-r4d/tools/$f tools/$f; done
mv tools/lib4d.mjs tools/lib4f.mjs
cat ../r4f/tools/srv.mjs
echo ----
head -c 600 tools/seed.js

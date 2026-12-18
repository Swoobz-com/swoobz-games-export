CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"
BA="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
cd "$CA"
echo "files in CA (non-asset code types), md5 differs vs BASE or missing in BASE:"
find . -type f \( -name "*.js" -o -name "*.html" -o -name "*.css" -o -name "*.json" -o -name "*.mjs" \) -not -path "./node_modules/*" | sort | while read f; do
  if [ -f "$BA/$f" ]; then
    a=$(md5sum < "$f" | cut -c1-8); b=$(md5sum < "$BA/$f" | cut -c1-8)
    [ "$a" != "$b" ] && echo "DIFF $f CA=$a BASE=$b"
  else echo "ONLY-IN-CA $f"; fi
done
echo done
echo "total files CA:"; find . -type f | wc -l
echo "files in CA modified within the last 6 hours:"
find . -type f -mmin -360 | head -20

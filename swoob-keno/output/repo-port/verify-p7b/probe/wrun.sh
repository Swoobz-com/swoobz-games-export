for t in before:5503 after:5500; do
  for pace in normal turbo instant; do
    KURL=http://127.0.0.1:${t#*:}/ node wheel.mjs auto $pace 10 ../logs/wheel-${t%:*}-auto-$pace.json
  done
done
node sumwheel.mjs

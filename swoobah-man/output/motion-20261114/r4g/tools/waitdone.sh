cd C:/Users/Erstr/swoobz-work/m4/verify-r4f/logs
until grep -q RUN6DONE run6.log 2>/dev/null; do sleep 2; done
echo run6 finished
cat run6.log

cd C:/Users/Erstr/swoobz-work/m4/verify-r4f/logs
n=0
until grep -q RUN6DONE run6.log 2>/dev/null || [ $n -ge 280 ]; do sleep 2; n=$((n+1)); done
tail -n 12 run6.log | cut -c1-300
date

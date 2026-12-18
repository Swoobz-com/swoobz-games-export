#!/bin/bash
# poll for logs/run6.done in 1 s steps, at most $1 steps (default 110); print what exists
L=/c/Users/Erstr/swoobz-work/m4/r4f/logs
n=${1:-110}
for i in $(seq 1 $n); do [ -f $L/run6.done ] && break; sleep 1; done
date +%T; ls $L | tr '\n' ' '; echo

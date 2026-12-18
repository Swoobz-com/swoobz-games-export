#!/bin/bash
# show listeners on my ports (5491/5492) and the shared preview 5470
netstat -ano | grep -E ':(5470|5491|5492) ' | grep LISTENING
echo ports-checked

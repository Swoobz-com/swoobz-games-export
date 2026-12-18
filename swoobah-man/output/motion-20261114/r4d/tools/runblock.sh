#!/bin/bash
# r4d check 4: 5492 serves the new CA with js/xlsfx.js answering 404
cd "$(dirname "$0")"
echo "served xlsfx status $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:5492/js/xlsfx.js) page $(curl -s http://127.0.0.1:5492/boardxl.html | md5sum | cut -c1-8)"
node probe_sfx.mjs 5492 block > ../data/probe_block_5492.log 2>&1; echo "exit $?"
python show.py probe_block_5492.json

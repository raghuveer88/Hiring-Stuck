#!/usr/bin/env bash
# Drop each file into a fresh page (set up, then counted to 30 Nov), keep the page's
# words and the downloaded spreadsheet:  qa/round-2/batch.sh <tag> <browser> <port> file...
tag="$1"; browser="$2"; port="$3"; shift 3
for f in "$@"; do
  b=$(basename "$f"); n="${tag}-${b:0:40}"; n="${n// /_}"
  mkdir -p "out/qa-2/batch/$n"
  python qa/round-2/mk.py "out/qa-2/batch/$n/steps.json" '[{"do":"open"}]+SETUP+[{"do":"file","path":'"$(python -c 'import json,sys;print(json.dumps(sys.argv[1]))' "$f")"'},{"do":"wait","ms":900},{"do":"shot","name":"after-drop","full":True},TEXT("main",0,4000),TEXT("main",4000,9000)]+DATE("2026-11-30")+[TEXT("main",0,2500),{"do":"click","selector":"[data-action=check-next]"},{"do":"wait","ms":500},TEXT("main",0,3000),{"do":"click","selector":"[data-action=download-spreadsheet]"},{"do":"wait","ms":1200}]'
  node qa/qa-browse.js "out/qa-2/batch/$n/steps.json" --browser "$browser" --port "$port" --out "out/qa-2/batch/$n" > "out/qa-2/batch/$n/log.txt" 2>&1
  echo "== $b: $(grep -o 'All [0-9,]* rows accounted for' "out/qa-2/batch/$n/log.txt" | head -1) $(grep -o 'This file can.t be used yet' "out/qa-2/batch/$n/log.txt" | head -1) $(grep -o 'STEP FAILED.*' "out/qa-2/batch/$n/log.txt" | head -1) $(grep -c 'console error' "out/qa-2/batch/$n/log.txt") console errors"
done

#!/usr/bin/env bash
# One scenario from a python step expression: qa/round-2/one.sh <name> <port> '<expr>'
n="$1"; port="$2"; expr="$3"; shift 3
mkdir -p "out/qa-2/$n" && python qa/round-2/mk.py "out/qa-2/$n/steps.json" "$expr" && \
node qa/qa-browse.js "out/qa-2/$n/steps.json" --browser chrome --port "$port" --out "out/qa-2/$n" "$@" > "out/qa-2/$n/log.txt" 2>&1
grep -v '^> ' "out/qa-2/$n/log.txt" | grep -v '^"*[0-9.]*"*$' | grep -v '^"true"$\|^true$\|^false$' | cut -c1-700

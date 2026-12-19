#!/usr/bin/env bash
# Run one scenario: qa/round-2/run.sh <name> <steps.json> [browser] [port] [extra driver args...]
# Output goes to out/qa-2/<name>/ and the printed log to out/qa-2/<name>/log.txt
set -u
name="$1"; steps="$2"; browser="${3:-chrome}"; port="${4:-9701}"; shift 4 2>/dev/null || shift $#
mkdir -p "out/qa-2/$name"
node qa/qa-browse.js "$steps" --browser "$browser" --port "$port" --out "out/qa-2/$name" "$@" 2>&1 | sed 's/\\n/\n/g' | tee "out/qa-2/$name/log.txt"

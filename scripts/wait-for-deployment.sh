#!/usr/bin/env bash
# Waits until the site at $1 runs commit $2, or fails after five minutes.
set -euo pipefail

site=$1
commit=$2
deadline=$((SECONDS + 300))

while ((SECONDS < deadline)); do
  health=$(curl --silent --max-time 15 "$site/api/health" || true)
  if [[ $health == *"\"version\":\"$commit\""* ]]; then
    echo "Live: $health"
    exit 0
  fi
  sleep 10
done

echo "The site does not run $commit. Last answer: ${health:-none}" >&2
exit 1

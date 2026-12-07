#!/usr/bin/env bash
# Keep dependency throttling distinct from failures in the build itself.
set -euo pipefail

log=$(mktemp)
trap 'rm -f "$log"' EXIT

for delay in 30 90 0; do
  if ./gradlew "$@" 2>&1 | tee "$log"; then
    exit 0
  else
    gradle_status=${PIPESTATUS[0]}
  fi

  if (( gradle_status == 0 )); then
    echo 'Could not record the Gradle build output.' >&2
    exit 1
  fi

  if (( delay == 0 )) ||
    ! grep -Eiq 'https://repo\.maven\.apache\.org/.*(status code[: ]+429|429 Too Many Requests)' "$log"; then
    exit "$gradle_status"
  fi

  echo "Maven Central returned HTTP 429. Retrying Gradle in ${delay}s." >&2
  sleep "$delay"
done

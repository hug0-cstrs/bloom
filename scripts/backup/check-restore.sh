#!/usr/bin/env bash
# Checks that a restored database holds every row of the dump (D37).
# Usage: check-restore.sh <data.sql> <database url> [--show-counts]
# data.sql comes from `supabase db dump --data-only --use-copy`: one COPY block per
# table, one line per row (COPY escapes newlines), ended by "\.".
# Never prints row contents. Counts only with --show-counts (demo data in CI): the
# repository is public, so are its workflow logs.
set -euo pipefail

data_file="$1"
db_url="$2"
show_counts="${3:-}"

expected="$(awk '
  /^COPY / { table = $2; rows = 0; inside = 1; next }
  inside && /^\\\.$/ { print table, rows; inside = 0; next }
  inside { rows++ }
' "$data_file")"

if [ -z "$expected" ]; then
  echo "::error::The dump holds no table: nothing was backed up."
  exit 1
fi

failures=0
while read -r table rows; do
  restored="$(psql "$db_url" --no-psqlrc --tuples-only --no-align \
    --variable VERBOSITY=sqlstate --command "select count(*) from $table" 2> /dev/null || true)"
  if [ "$restored" = "$rows" ]; then
    if [ "$show_counts" = "--show-counts" ]; then echo "ok   $table $rows"; fi
  elif [ "$show_counts" = "--show-counts" ]; then
    echo "::error::$table: $rows rows in the dump, ${restored:-none} after the restore"
    failures=$((failures + 1))
  else
    echo "::error::$table: row count differs after the restore"
    failures=$((failures + 1))
  fi
done <<< "$expected"

if [ "$failures" -gt 0 ]; then
  exit 1
fi
echo "Restore checked: $(wc -l <<< "$expected") tables, every row is back."

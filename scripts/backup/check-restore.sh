#!/usr/bin/env bash
# Checks that a restored database holds every row of the dump (D37).
# Usage: check-restore.sh <data.sql> <database url>
# data.sql comes from `supabase db dump --data-only --use-copy`: one COPY block per
# table, one line per row (COPY escapes newlines), ended by "\.".
# Prints table names and counts only, never row contents.
set -euo pipefail

data_file="$1"
db_url="$2"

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
    --command "select count(*) from $table")"
  if [ "$restored" = "$rows" ]; then
    echo "ok   $table $rows"
  else
    echo "::error::$table: $rows rows in the dump, $restored after the restore"
    failures=$((failures + 1))
  fi
done <<< "$expected"

if [ "$failures" -gt 0 ]; then
  exit 1
fi
echo "Restore checked: $(wc -l <<< "$expected") tables, every row is back."

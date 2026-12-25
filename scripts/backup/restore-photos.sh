#!/usr/bin/env bash
# Puts the journal photos back into a Supabase project, once its database is restored (D42).
# Usage: restore-photos.sh <database url> <clone of bloom-backups> <age private key file>
# Needs STORAGE_S3_* of the target project (storage.mjs). Safe to run again.
set -euo pipefail
umask 077

here="$(cd "$(dirname "$0")" && pwd)"
db_url="$1"
backups="$2"
identity="$3"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

psql "$db_url" --no-psqlrc --quiet --tuples-only --no-align --variable ON_ERROR_STOP=1 \
  --file "$here/photo-files.sql" > "$work/wanted"

missing=0
while IFS=$'\t' read -r path name; do
  if [ ! -f "$backups/photos/$name.age" ]; then
    missing=$((missing + 1))
    continue
  fi
  age --decrypt --identity "$identity" --output "$work/$name" "$backups/photos/$name.age"
  printf '%s\t%s\n' "$path" "$work/$name" >> "$work/found"
done < "$work/wanted"

if [ -f "$work/found" ]; then
  node "$here/storage.mjs" put journal-photos < "$work/found"
fi
if [ "$missing" -gt 0 ]; then
  echo "::error::$missing files are not in this backup"
  exit 1
fi
echo "Every journal photo is back."

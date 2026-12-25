#!/usr/bin/env bash
# Adds the missing photos to the index of the backups repository (called by store.sh, inside it).
# Usage: store-photos.sh <database url> <stamp> <oldest kept stamp> <work dir>
set -euo pipefail
umask 077

here="$(cd "$(dirname "$0")" && pwd)"
db_url="$1"
stamp="$2"
oldest="$3"
work="$4"
mkdir "$work/plain"

psql "$db_url" --no-psqlrc --quiet --tuples-only --no-align --variable ON_ERROR_STOP=1 \
  --variable VERBOSITY=sqlstate --file "$here/photo-files.sql" > "$work/wanted"
git ls-files photos | sed 's|^photos/||; s|\.age$||' > "$work/stored"
if [ -n "$(git ls-files photos.tsv)" ]; then
  git cat-file blob :photos.tsv > "$work/seen"
else
  : > "$work/seen"
fi

# 1. Fetch what is missing. What could be read is kept, even if another file failed.
awk -F '\t' -v dir="$work/plain" '
  FILENAME == ARGV[1] { stored[$1]; next }
  !($2 in stored) { print $1 "\t" dir "/" $2 }
' "$work/stored" "$work/wanted" > "$work/missing"
result=0
if [ -s "$work/missing" ]; then
  node "$here/storage.mjs" get journal-photos < "$work/missing" || result=1
fi

# 2. Encrypt, then drop the plain file at once.
for plain in "$work/plain"/*; do
  [ -f "$plain" ] && [[ "$plain" != *.part ]] || continue
  name="$(basename "$plain")"
  age --recipient "$AGE_RECIPIENT" --output "$work/photo.age" "$plain"
  git update-index --add \
    --cacheinfo "100644,$(git hash-object -w --no-filters "$work/photo.age"),photos/$name.age"
  rm -f "$plain" "$work/photo.age"
done

# 3. A photo needed today is dated today. The others stay until no kept dump needs them.
awk -F '\t' -v stamp="$stamp" -v oldest="$oldest" '
  FILENAME == ARGV[1] { wanted[$2]; print $2 "\t" stamp; next }
  !($1 in wanted) && $2 >= oldest
' "$work/wanted" "$work/seen" | sort > "$work/seen.new"
git ls-files photos | awk -F '\t' '
  FILENAME == ARGV[1] { kept["photos/" $1 ".age"]; next }
  !($0 in kept)
' "$work/seen.new" - | git update-index --force-remove --stdin
git update-index --add \
  --cacheinfo "100644,$(git hash-object -w --no-filters "$work/seen.new"),photos.tsv"
exit "$result"

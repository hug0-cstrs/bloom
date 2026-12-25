#!/usr/bin/env bash
# Encrypts a dump and the journal photos, and pushes them to the backups repository (D37, D42).
# Usage: store.sh <dump dir> <restored database url> <backups git url>
# Needs AGE_RECIPIENT, and STORAGE_S3_* for the photos (storage.mjs).
#
# The repository holds one commit only, force-pushed: what leaves it leaves no history.
#   bloom-<stamp>.tar.gz.age  the last 30 dumps
#   photos/<fingerprint>.age  each photo once: a file never changes, so it is sent once
#   photos.tsv                when each photo was last needed; it goes once no kept dump needs it
# Old files are never downloaded: only the list of files is, then the new ones are added to it.
set -euo pipefail
umask 077

here="$(cd "$(dirname "$0")" && pwd)"
dump="$1"
db_url="$2"
remote="$3"
stamp="${BACKUP_STAMP:-$(date -u +%Y-%m-%dT%H%MZ)}"
keep="${BACKUP_KEEP:-30}"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

file="bloom-$stamp.tar.gz.age"
tar -czf - -C "$dump" schema.sql data.sql | age --recipient "$AGE_RECIPIENT" --output "$work/$file"

git clone --quiet --depth 1 --filter=blob:none --no-checkout "$remote" "$work/repo" 2> /dev/null \
  || { echo "::error::The backups repository cannot be read"; exit 1; }
cd "$work/repo"
if git rev-parse --quiet --verify HEAD > /dev/null; then git read-tree HEAD; fi

git update-index --add --cacheinfo "100644,$(git hash-object -w --no-filters "$work/$file"),$file"
git ls-files 'bloom-*.tar.gz.age' | sort | head -n "-$keep" \
  | git update-index --force-remove --stdin
oldest="$(git ls-files 'bloom-*.tar.gz.age' | sort | head -n 1)"
oldest="${oldest#bloom-}"
oldest="${oldest%.tar.gz.age}"

# A photo problem never keeps the database out of the backups: the run turns red after the push.
photos=ok
"$here/store-photos.sh" "$db_url" "$stamp" "$oldest" "$work" || photos=failed

commit="$(git -c user.name=bloom-backup \
  -c user.email=bloom-backup@users.noreply.github.com \
  commit-tree "$(git write-tree --missing-ok)" -m "backups up to $stamp")"
git push --quiet --force origin "$commit:refs/heads/main"
echo "Pushed $file"

if [ "$photos" = failed ]; then
  echo "::error::The database is saved, but some photos are not"
  exit 1
fi
echo "Every journal photo is in the backups"

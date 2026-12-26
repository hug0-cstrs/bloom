#!/usr/bin/env bash
# Rehearses the photo backup on the LOCAL Supabase: save, save again, lose the files, restore,
# compare, then check that a removed photo leaves the backups (D42).
# Usage: rehearse-photos.sh
# Works in its own database and under a made-up account: local data is never touched.
set -euo pipefail
umask 077

here="$(cd "$(dirname "$0")" && pwd)"
cd "$here/../.."
eval "$(pnpm exec supabase status -o env < /dev/null 2> /dev/null \
  | grep -E '^(DB_URL|STORAGE_S3_URL|S3_PROTOCOL_(ACCESS_KEY_ID|ACCESS_KEY_SECRET|REGION))=')"
[[ "$DB_URL" == *@127.0.0.1:* && "$STORAGE_S3_URL" == http://127.0.0.1:* ]] \
  || { echo "::error::This rehearsal is for the local Supabase only"; exit 1; }
export STORAGE_S3_URL STORAGE_S3_REGION="$S3_PROTOCOL_REGION"
export STORAGE_S3_KEY_ID="$S3_PROTOCOL_ACCESS_KEY_ID" STORAGE_S3_SECRET="$S3_PROTOCOL_ACCESS_KEY_SECRET"

work="$(mktemp -d)"
scratch="backup_rehearsal_$$"
db="${DB_URL%/*}/$scratch"
photo="$PWD/e2e/fixtures/photo-gps.jpg"
account="00000000-0000-4000-8000-$(printf '%012d' $$)"
first="$account/11111111-1111-4111-8111-111111111111"
second="$account/22222222-2222-4222-8222-222222222222"
# One photo of the journal, one image of Inspiration.
files() {
  printf "%s.jpg\t$1\n%s-s.jpg\t$1\n" \
    "journal-photos/$first" "journal-photos/$first" "inspirations/$second" "inspirations/$second"
}
storage() { node "$here/storage.mjs" "$1"; }
sql() { psql "$1" --no-psqlrc --quiet --variable ON_ERROR_STOP=1 --command "$2" > /dev/null; }
clean() {
  files - | storage delete 2> /dev/null || true
  sql "$DB_URL" "drop database if exists $scratch" || true
  rm -rf "$work"
}
trap clean EXIT
step() { echo "ok   $1"; }
stop() { echo "::error::Rehearsal: $1"; exit 1; }

# The list must match the real tables, not only the copies used below.
psql "$DB_URL" --no-psqlrc --quiet --variable ON_ERROR_STOP=1 \
  --file "$here/photo-files.sql" > /dev/null
sql "$DB_URL" "create database $scratch"
sql "$db" "create table public.journal_photos (id uuid primary key, user_id uuid not null)"
sql "$db" "create table public.inspirations (id uuid primary key, user_id uuid not null, quote text)"
sql "$db" "insert into public.journal_photos values ('${first#*/}', '$account')"
# A quote has no file: it must not be asked for.
sql "$db" "insert into public.inspirations values
  ('${second#*/}', '$account', null), (gen_random_uuid(), '$account', 'quote')"
files "$photo" | storage put

mkdir "$work/dump"
echo "schema" > "$work/dump/schema.sql"
echo "data" > "$work/dump/data.sql"
age-keygen -o "$work/key" 2> /dev/null
AGE_RECIPIENT="$(age-keygen -y "$work/key")"
export AGE_RECIPIENT BACKUP_KEEP=2
git init --quiet --bare --initial-branch=main "$work/remote.git"
git -C "$work/remote.git" config uploadpack.allowFilter true
save() { BACKUP_STAMP="$1" "$here/store.sh" "$work/dump" "$db" "file://$work/remote.git" > "$work/log" 2>&1; }
stored() { git -C "$work/remote.git" ls-tree -r --name-only main | grep -c '^photos/' || true; }
photo_blobs() { git -C "$work/remote.git" ls-tree -r main photos/ | sort | sha256sum; }

save 2026-01-01T0217Z || { cat "$work/log"; stop "first save"; }
[ "$(stored)" = 4 ] || stop "every photo file must be saved"
step "photos saved, encrypted"

before="$(photo_blobs)"
save 2026-01-02T0217Z || { cat "$work/log"; stop "second save"; }
[ "$(photo_blobs)" = "$before" ] || stop "a photo already saved must not be sent again"
[ "$(git -C "$work/remote.git" rev-list --count main)" = 1 ] || stop "the history must stay empty"
step "nothing sent twice, no history"

files - | storage delete
git clone --quiet "file://$work/remote.git" "$work/clone"
"$here/restore-photos.sh" "$db" "$work/clone" "$work/key" > /dev/null
files "$work/back" | awk -F '\t' '{ print $1 "\t" $2 "-" NR }' | storage get
for file in "$work"/back-*; do cmp --silent "$file" "$photo" || stop "a restored photo differs"; done
[ "$(find "$work" -maxdepth 1 -name 'back-*' | wc -l)" = 4 ] || stop "a photo did not come back"
step "photos lost, then restored identical"

sql "$db" "delete from public.inspirations where id = '${second#*/}'"
save 2026-01-03T0217Z || { cat "$work/log"; stop "third save"; }
[ "$(stored)" = 4 ] || stop "a removed photo must stay while a kept dump needs it"
save 2026-01-04T0217Z || { cat "$work/log"; stop "fourth save"; }
[ "$(stored)" = 2 ] || stop "a removed photo must leave with the last dump that needs it"
step "a removed photo leaves with the last dump that needs it"

sql "$db" "insert into public.journal_photos values
  ('33333333-3333-4333-8333-333333333333', '$account')"
if save 2026-01-05T0217Z; then stop "a missing photo must turn the run red"; fi
git -C "$work/remote.git" ls-tree --name-only main | grep -q 2026-01-05 \
  || stop "the database must be saved even if a photo is missing"
if grep -q "$account" "$work/log"; then stop "the log must not show a path"; fi
step "a missing photo is reported, the database is saved anyway"

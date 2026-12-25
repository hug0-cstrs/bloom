-- Every photo file the journal needs, with its name in the backups: a fingerprint of its path,
-- so the backups repository shows no account and no photo id (D42).
select f.path || E'\t' || encode(sha256(convert_to(f.path, 'UTF8')), 'hex')
from public.journal_photos p
cross join lateral (
  values (p.user_id || '/' || p.id || '.jpg'), (p.user_id || '/' || p.id || '-s.jpg')
) f (path);

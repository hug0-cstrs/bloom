-- Every image file Bloom needs, as <bucket>/<path>, with its name in the backups: a fingerprint,
-- so the backups repository shows no account and no image id (D42, D51).
-- Journal photos keep the fingerprint of their path alone: those already saved stay valid.
select 'journal-photos/' || f.path || E'\t' || encode(sha256(convert_to(f.path, 'UTF8')), 'hex')
from public.journal_photos p
cross join lateral (
  values (p.user_id || '/' || p.id || '.jpg'), (p.user_id || '/' || p.id || '-s.jpg')
) f (path)
union all
select f.path || E'\t' || encode(sha256(convert_to(f.path, 'UTF8')), 'hex')
from public.inspirations i
cross join lateral (
  values
    ('inspirations/' || i.user_id || '/' || i.id || '.jpg'),
    ('inspirations/' || i.user_id || '/' || i.id || '-s.jpg')
) f (path)
where i.quote is null;

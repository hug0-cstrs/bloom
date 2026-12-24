-- Photos du journal : espace privé, limites, nettoyage des fichiers sans photo.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));
insert into public.journal_entries (id, user_id, entry_date) values
  ('aaaaaaaa-3333-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', '2026-01-01'),
  ('bbbbbbbb-3333-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', '2026-01-01');

select is(
  (select row(public, file_size_limit, allowed_mime_types)::text from storage.buckets where id = 'journal-photos'),
  row(false, 2097152::bigint, array['image/jpeg'])::text, 'espace privé, JPEG de 2 Mo au plus');

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.add_file(p_name text) returns void language sql as $$
  insert into storage.objects (bucket_id, name) values ('journal-photos', p_name);
$$;
create function pg_temp.add_photo(p_entry uuid, p_id uuid default gen_random_uuid()) returns void language sql as $$
  insert into public.journal_photos (id, entry_id, width, height) values (p_id, p_entry, 1600, 1200);
$$;
grant execute on function pg_temp.as_user(text), pg_temp.add_file(text), pg_temp.add_photo(uuid, uuid) to authenticated;

-- Fichiers : chacun dans son dossier
set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select lives_ok(q, 'accepté : ' || q) from unnest(array[
  $q$select pg_temp.add_file('aaaaaaaa-0000-4000-8000-000000000001/cccccccc-0000-4000-8000-000000000001.jpg')$q$,
  $q$select pg_temp.add_file('aaaaaaaa-0000-4000-8000-000000000001/cccccccc-0000-4000-8000-000000000001-s.jpg')$q$
]) q;
select throws_ok(q, '42501', null, 'refusé : ' || q) from unnest(array[
  $q$select pg_temp.add_file('bbbbbbbb-0000-4000-8000-000000000002/cccccccc-0000-4000-8000-000000000002.jpg')$q$,
  $q$select pg_temp.add_file('aaaaaaaa-0000-4000-8000-000000000001/page.html')$q$,
  $q$select pg_temp.add_file('aaaaaaaa-0000-4000-8000-000000000001/x/cccccccc-0000-4000-8000-000000000002.jpg')$q$,
  $q$select pg_temp.add_file('cccccccc-0000-4000-8000-000000000002.jpg')$q$,
  $q$insert into storage.objects (bucket_id, name) values ('autre', 'aaaaaaaa-0000-4000-8000-000000000001/cccccccc-0000-4000-8000-000000000003.jpg')$q$
]) q;
select is((select count(*)::int from storage.objects), 2, 'Alice voit ses deux fichiers');

-- Photos : seulement sur sa propre page
select lives_ok(
  $$select pg_temp.add_photo('aaaaaaaa-3333-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001')$$,
  'photo sur sa page');
select throws_ok(
  $$select pg_temp.add_photo('bbbbbbbb-3333-4000-8000-000000000002')$$,
  '23503', null, 'photo sur la page d''un autre compte refusée');
select throws_ok(
  $$insert into public.journal_photos (id, entry_id, width, height)
    values (gen_random_uuid(), 'aaaaaaaa-3333-4000-8000-000000000001', 0, 5000)$$,
  '23514', null, 'dimensions impossibles refusées');

-- 6 par page
select pg_temp.add_photo('aaaaaaaa-3333-4000-8000-000000000001') from generate_series(1, 5);
select throws_ok(
  $$select pg_temp.add_photo('aaaaaaaa-3333-4000-8000-000000000001')$$,
  '54000', null, 'septième photo refusée');

select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from storage.objects), 0, 'Bob ne voit aucun fichier d''Alice');
select is((select count(*)::int from public.journal_photos), 0, 'Bob ne voit aucune photo d''Alice');
select lives_ok($$select pg_temp.add_photo('bbbbbbbb-3333-4000-8000-000000000002')$$, 'Bob a sa propre limite');
select throws_ok($$select public.claim_orphan_photos()$$, '42501', null, 'nettoyage réservé au serveur');

-- 1 000 par compte
reset role;
insert into public.journal_entries (user_id, entry_date)
  select 'bbbbbbbb-0000-4000-8000-000000000002', '2026-01-02' from generate_series(1, 200);
insert into public.journal_photos (id, user_id, entry_id, width, height)
  select gen_random_uuid(), e.user_id, e.id, 10, 10
  from public.journal_entries e, generate_series(1, 5)
  where e.entry_date = '2026-01-02' limit 999;
select throws_ok(
  $$insert into public.journal_photos (id, user_id, entry_id, width, height)
    values (gen_random_uuid(), 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-3333-4000-8000-000000000002', 10, 10)$$,
  '54000', null, 'la 1 001e photo est refusée');

-- Nettoyage : un fichier part un jour après avoir perdu sa photo, sauf si elle revient
select is((select count(*)::int from public.claim_orphan_photos()), 0, 'une photo en place garde ses fichiers');
delete from public.journal_entries where id = 'aaaaaaaa-3333-4000-8000-000000000001';
select is((select count(*)::int from public.claim_orphan_photos()), 0, 'page supprimée : rien ne part tout de suite');
select is((select count(*)::int from private.photo_orphans), 2, 'ses deux fichiers sont notés');
update private.photo_orphans set seen_at = now() - interval '25 hours';

insert into public.journal_entries (id, user_id, entry_date) values
  ('aaaaaaaa-3333-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', '2026-01-01');
insert into public.journal_photos (id, user_id, entry_id, width, height) values
  ('cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-3333-4000-8000-000000000001', 1600, 1200);
select is((select count(*)::int from public.claim_orphan_photos()), 0, 'suppression annulée : la photo garde ses fichiers');
select is((select count(*)::int from private.photo_orphans), 0, 'et ils ne sont plus suivis');

delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is((select count(*)::int from public.claim_orphan_photos()), 0, 'compte supprimé : notés d''abord');
update private.photo_orphans set seen_at = now() - interval '25 hours';
select is(
  (select array_agg(n order by n) from public.claim_orphan_photos() n),
  array[
    'aaaaaaaa-0000-4000-8000-000000000001/cccccccc-0000-4000-8000-000000000001-s.jpg',
    'aaaaaaaa-0000-4000-8000-000000000001/cccccccc-0000-4000-8000-000000000001.jpg'
  ], 'un jour plus tard, les fichiers sont à effacer');

select * from finish();
rollback;

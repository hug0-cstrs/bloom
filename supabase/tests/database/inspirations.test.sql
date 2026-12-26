-- Inspiration (D51) : espace privé, contenu, limite, univers, nettoyage des fichiers.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));

select is(
  (select row(public, file_size_limit, allowed_mime_types)::text from storage.buckets where id = 'inspirations'),
  row(false, 2097152::bigint, array['image/jpeg'])::text, 'espace privé, JPEG de 2 Mo au plus');

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.add_file(p_name text, p_bucket text default 'inspirations') returns void language sql as $$
  insert into storage.objects (bucket_id, name) values (p_bucket, p_name);
$$;
grant execute on function pg_temp.as_user(text), pg_temp.add_file(text, text) to authenticated;

-- Sans les univers de départ : un seul par compte, plus simple à suivre.
delete from public.universes where user_id in
  ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002');
insert into public.universes (id, user_id, name, accent, illustration) values
  ('aaaaaaaa-5555-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Dimanche', 'sky', 'routine-soir'),
  ('bbbbbbbb-5555-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', 'Lundi', 'sky', 'routine-soir');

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
  $q$select pg_temp.add_file('cccccccc-0000-4000-8000-000000000002.jpg')$q$
]) q;
select is((select count(*)::int from storage.objects), 2, 'Alice voit ses deux fichiers');

-- Une image ou une citation, jamais les deux
select lives_ok(q, 'accepté : ' || q) from unnest(array[
  $q$insert into public.inspirations (id, width, height) values ('cccccccc-0000-4000-8000-000000000001', 1600, 1200)$q$,
  $q$insert into public.inspirations (id, quote) values ('cccccccc-0000-4000-8000-000000000002', 'Fleuris là où tu es plantée.')$q$,
  $q$insert into public.inspirations (id, quote, author) values (gen_random_uuid(), 'x', 'Moi')$q$
]) q;
select throws_ok(q, '23514', null, 'refusé : ' || q) from unnest(array[
  $q$insert into public.inspirations (id) values (gen_random_uuid())$q$,
  $q$insert into public.inspirations (id, width) values (gen_random_uuid(), 10)$q$,
  $q$insert into public.inspirations (id, width, height) values (gen_random_uuid(), 10, 5000)$q$,
  $q$insert into public.inspirations (id, width, height, quote) values (gen_random_uuid(), 10, 10, 'x')$q$,
  $q$insert into public.inspirations (id, width, height, author) values (gen_random_uuid(), 10, 10, 'x')$q$,
  $q$insert into public.inspirations (id, author) values (gen_random_uuid(), 'x')$q$,
  $q$insert into public.inspirations (id, quote) values (gen_random_uuid(), '   ')$q$,
  $q$insert into public.inspirations (id, quote) values (gen_random_uuid(), repeat('a', 281))$q$,
  $q$insert into public.inspirations (id, quote, author) values (gen_random_uuid(), 'x', repeat('a', 81))$q$
]) q;

-- Dans un univers, et en couverture
select lives_ok(
  $$insert into public.universe_items (universe_id, inspiration_id)
    values ('aaaaaaaa-5555-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001')$$,
  'inspiration rangée dans un univers');
select throws_ok(
  $$insert into public.universe_items (universe_id, inspiration_id)
    values ('aaaaaaaa-5555-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001')$$,
  '23505', null, 'une seule fois par univers');
select lives_ok(
  $$insert into public.universe_items (universe_id, inspiration_id)
    values ('aaaaaaaa-5555-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001')
    on conflict (universe_id, inspiration_id) do nothing$$,
  'ranger de nouveau au même endroit ne gêne pas');
select lives_ok(
  $$select public.set_universe_items('aaaaaaaa-5555-4000-8000-000000000001', '{}', '{}')$$,
  'univers vidé de ses routines et habitudes');
select is(
  (select count(*)::int from public.universe_items where inspiration_id is not null),
  1, 'composer un univers y laisse ses inspirations');
select lives_ok(
  $$update public.universes set cover_id = 'cccccccc-0000-4000-8000-000000000001'
    where id = 'aaaaaaaa-5555-4000-8000-000000000001'$$, 'image en couverture');

-- Bob ne voit ni n'utilise rien d'Alice
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from storage.objects), 0, 'Bob ne voit aucun fichier d''Alice');
select is((select count(*)::int from public.inspirations), 0, 'Bob ne voit aucune inspiration d''Alice');
select throws_ok(
  $$update public.universes set cover_id = 'cccccccc-0000-4000-8000-000000000001'
    where id = 'bbbbbbbb-5555-4000-8000-000000000002'$$,
  '23503', null, 'couverture prise chez un autre compte refusée');
select throws_ok(
  $$insert into public.universe_items (universe_id, inspiration_id)
    values ('bbbbbbbb-5555-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000001')$$,
  '23503', null, 'inspiration d''un autre compte refusée');
select throws_ok(
  $$select public.claim_orphan_photos(10, 'inspirations')$$, '42501', null, 'nettoyage réservé au serveur');

-- 500 par compte
insert into public.inspirations (id, width, height) select gen_random_uuid(), 10, 10 from generate_series(1, 500);
select throws_ok(
  $$insert into public.inspirations (id, quote) values (gen_random_uuid(), 'x')$$,
  '54000', null, 'la 501e inspiration est refusée');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select lives_ok($$insert into public.inspirations (id, quote) values (gen_random_uuid(), 'x')$$,
  'Alice a sa propre limite');

-- Supprimée, l'image quitte ses univers, qui restent
delete from public.inspirations where id = 'cccccccc-0000-4000-8000-000000000001';
select is(
  (select row(u.cover_id, u.name, count(i.id))::text from public.universes u
   left join public.universe_items i on i.universe_id = u.id group by u.id),
  row(null::uuid, 'Dimanche', 0::bigint)::text, 'l''univers retrouve son aquarelle');

-- Nettoyage : chaque espace à part
reset role;
select pg_temp.add_file('aaaaaaaa-0000-4000-8000-000000000001/cccccccc-0000-4000-8000-000000000001.jpg', 'journal-photos');
select is((select count(*)::int from public.claim_orphan_photos(10, 'inspirations')), 0, 'rien ne part tout de suite');
select is((select count(*)::int from private.photo_orphans), 2, 'les deux fichiers de l''image sont notés');
select is((select count(*)::int from public.claim_orphan_photos()), 0, 'le journal suit les siens');
select is((select count(*)::int from private.photo_orphans), 3, 'même nom, deux espaces : deux suivis');
update private.photo_orphans set seen_at = now() - interval '25 hours' where bucket_id = 'inspirations';
select is((select count(*)::int from public.claim_orphan_photos()), 0, 'le journal ne rend pas ceux d''inspiration');
select is(
  (select array_agg(n order by n) from public.claim_orphan_photos(10, 'inspirations') n),
  array[
    'aaaaaaaa-0000-4000-8000-000000000001/cccccccc-0000-4000-8000-000000000001-s.jpg',
    'aaaaaaaa-0000-4000-8000-000000000001/cccccccc-0000-4000-8000-000000000001.jpg'
  ], 'un jour plus tard, les fichiers sont à effacer');
insert into public.inspirations (id, user_id, width, height) values
  ('cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 1600, 1200);
select is((select count(*)::int from public.claim_orphan_photos(10, 'inspirations')), 0,
  'suppression annulée : l''image garde ses fichiers');
select is((select count(*)::int from public.claim_orphan_photos(10, 'autre')), 0, 'espace inconnu : rien à effacer');

select * from finish();
rollback;

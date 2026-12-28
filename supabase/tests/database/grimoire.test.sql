-- Le grimoire (D59) : marque-pages et notes, une ligne par fiche et par compte, limites.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.as_user(text) to authenticated;

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');

select throws_ok(q, '23514', null, 'refusé : ' || q) from unnest(array[
  $q$insert into public.grimoire_favorites (page) values ('amethyste')$q$,
  $q$insert into public.grimoire_favorites (page) values ('pierres/../profil')$q$,
  $q$insert into public.grimoire_notes (page, content) values ('Pierres/amethyste', 'x')$q$,
  $q$insert into public.grimoire_notes (page, content) values ('pierres/amethyste', '  ')$q$,
  $q$insert into public.grimoire_notes (page, content) values ('pierres/amethyste', repeat('a', 2001))$q$
]) q;

insert into public.grimoire_favorites (page) values ('pierres/amethyste');
insert into public.grimoire_notes (page, content) values ('pierres/amethyste', 'Alice');
select throws_ok($$insert into public.grimoire_favorites (page) values ('pierres/amethyste')$$, '23505', null,
  'un seul marque-page par fiche');
select throws_ok($$insert into public.grimoire_notes (page, content) values ('pierres/amethyste', 'x')$$, '23505', null,
  'une seule note par fiche');

-- Bob note la même fiche sans toucher à la note d'Alice, ni la lire
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
insert into public.grimoire_notes (page, content) values ('pierres/amethyste', 'Bob')
  on conflict (user_id, page) do update set content = excluded.content;
select results_eq('select content from public.grimoire_notes', $$values ('Bob')$$, 'chacun sa note');

-- Limites par compte ; ce qui existe se modifie encore
insert into public.grimoire_favorites (page) select 'pierres/f' || n from generate_series(1, 500) n;
insert into public.grimoire_notes (page, content) select 'pierres/f' || n, 'n' from generate_series(1, 499) n;
select throws_ok(q, '54000', null, 'limite : ' || q) from unnest(array[
  $q$insert into public.grimoire_favorites (page) values ('pierres/x')$q$,
  $q$insert into public.grimoire_notes (page, content) values ('pierres/x', 'x')$q$
]) q;
select lives_ok($$insert into public.grimoire_notes (page, content) values ('pierres/f1', 'Relue')
  on conflict (user_id, page) do update set content = excluded.content$$, 'une note se modifie encore à la limite');

select throws_ok('select public.grimoire_enforce_limit()', '42501', null, 'limite non appelable');

select * from finish();
rollback;

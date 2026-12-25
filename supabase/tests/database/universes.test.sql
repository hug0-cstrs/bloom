-- Univers (M11) : univers de départ, composition, limites, et liens entre comptes.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));

create function pg_temp.as_user(p_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.as_user(uuid) to authenticated;
-- « Clean Girl: Matin Skincare | Gym Girl: Sport | … », dans l'ordre de l'écran.
create function pg_temp.worlds() returns text language sql as $$
  select string_agg(u.name || ':' || coalesce((
    select string_agg(' ' || coalesce(r.name, h.name), '' order by coalesce(r.name, h.name) collate "C")
    from public.universe_items i
    left join public.routines r on r.id = i.routine_id
    left join public.habits h on h.id = i.habit_id
    where i.universe_id = u.id), ''), ' | ' order by u.position)
  from public.universes u;
$$;
grant execute on function pg_temp.worlds() to authenticated;
create function pg_temp.universe(p_name text) returns uuid language sql as $$
  select id from public.universes where name = p_name $$;
create function pg_temp.routine(p_name text) returns uuid language sql as $$
  select id from public.routines where name = p_name $$;
create function pg_temp.habit(p_name text) returns uuid language sql as $$
  select id from public.habits where name = p_name $$;
grant execute on function pg_temp.universe(text), pg_temp.routine(text), pg_temp.habit(text) to authenticated;

-- Bob a déjà une routine du soir à lui, et pas encore d'univers.
insert into public.routines (id, user_id, name, moment) values
  ('bbbbbbbb-2222-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002', 'Rituel de Bob', 'soir');

set local role authenticated;

-- Univers de départ
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select is(public.seed_defaults(), true, 'compte vide : modèles créés');
select is(pg_temp.worlds(),
  'Clean Girl: Matin Skincare | Gym Girl: Sport | Wellness: Sunday Reset | Magie: Soir | Nature:',
  'cinq univers, avec les routines de départ');
delete from public.universes;
select public.seed_defaults();
select is((select count(*) from public.universes), 0::bigint, 'supprimés, ils ne reviennent pas');
select is((select count(*) from public.routines), 5::bigint, 'supprimer un univers garde ses routines');

select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select is(public.seed_defaults(), false, 'compte déjà rempli : pas de routines modèles');
select is(pg_temp.worlds(), 'Clean Girl: | Gym Girl: | Wellness: | Magie: Rituel de Bob | Nature:',
  'mais les univers sont là, avec sa routine du soir');

-- Composer un univers
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.universes (name, accent, illustration) values ('Dimanche', 'orchid', 'routine-soir');
select lives_ok($$select public.set_universe_items(pg_temp.universe('Dimanche'),
  array[pg_temp.routine('Soir'), pg_temp.routine('Sport'), pg_temp.routine('Soir')], array[pg_temp.habit('Lecture')])$$,
  'des routines et une habitude, même répétées');
select is(pg_temp.worlds(), 'Dimanche: Lecture Soir Sport', 'une seule fois chacune');
select public.set_universe_items(pg_temp.universe('Dimanche'), array[pg_temp.routine('Soir')], array[pg_temp.habit('Lecture'), pg_temp.habit('Sport')]);
select is(pg_temp.worlds(), 'Dimanche: Lecture Soir Sport', 'la routine Sport part, l''habitude Sport arrive');
select is((select count(*) from public.universe_items where routine_id is not null), 1::bigint, 'une seule routine');

update public.habits set archived_at = now() where name = 'Lecture';
select public.set_universe_items(pg_temp.universe('Dimanche'), '{}', '{}');
select is(pg_temp.worlds(), 'Dimanche: Lecture', 'vidé, il garde la place de l''habitude archivée');
update public.habits set archived_at = null where name = 'Lecture';
select public.set_universe_items(pg_temp.universe('Dimanche'), null, null);
select is(pg_temp.worlds(), 'Dimanche:', 'réactivée puis retirée, elle part');

select public.set_universe_items(pg_temp.universe('Dimanche'), array[pg_temp.routine('Soir')], array[pg_temp.habit('Sport')]);
delete from public.routines where name = 'Soir';
delete from public.habits where name = 'Sport';
select is(pg_temp.worlds(), 'Dimanche:', 'une routine ou une habitude supprimée quitte l''univers');

-- Rien ne passe d'un compte à l'autre
select lives_ok($$select public.set_universe_items(pg_temp.universe('Dimanche'),
  array['bbbbbbbb-2222-4000-8000-000000000002']::uuid[], '{}')$$, 'une routine de Bob est ignorée');
select is(pg_temp.worlds(), 'Dimanche:', 'et n''est pas rattachée');
select throws_ok(
  $$insert into public.universe_items (universe_id, routine_id)
    values (pg_temp.universe('Dimanche'), 'bbbbbbbb-2222-4000-8000-000000000002')$$,
  '23503', null, 'même en direct, la base refuse la routine de Bob');
create temp table alice_universe as select pg_temp.universe('Dimanche') as id;
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select throws_ok($$select public.set_universe_items((select id from alice_universe), '{}', '{}')$$, 'P0002', null,
  'Bob ne compose pas l''univers d''Alice');

-- Contenu et limites
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok(q, '23514', null, 'refusé : ' || q) from unnest(array[
  $q$insert into public.universes (name, accent, illustration) values ('  ', 'sky', 'routine-soir')$q$,
  $q$insert into public.universes (name, accent, illustration) values (repeat('a', 41), 'sky', 'routine-soir')$q$,
  $q$insert into public.universes (name, tagline, accent, illustration) values ('x', '', 'sky', 'routine-soir')$q$,
  $q$insert into public.universes (name, accent, illustration) values ('x', '#ff0000', 'routine-soir')$q$,
  $q$insert into public.universes (name, accent, illustration) values ('x', 'sky', '../secret')$q$,
  $q$insert into public.universe_items (universe_id) values (pg_temp.universe('Dimanche'))$q$,
  $q$insert into public.universe_items (universe_id, routine_id, habit_id) values (pg_temp.universe('Dimanche'), pg_temp.routine('Matin'), pg_temp.habit('Lecture'))$q$
]) q;
select lives_ok($$insert into public.universes (name, accent, illustration)
  select 'Univers ' || n, 'sky', 'routine-soir' from generate_series(1, 19) n$$, 'vingt univers');
select throws_ok($$insert into public.universes (name, accent, illustration) values ('x', 'sky', 'routine-soir')$$,
  '54000', null, 'pas de vingt et unième');

reset role;
set local role anon;
select throws_ok($$select public.set_universe_items(gen_random_uuid(), '{}', '{}')$$, '42501', null,
  'set_universe_items fermée aux visiteurs');

select * from finish();
rollback;

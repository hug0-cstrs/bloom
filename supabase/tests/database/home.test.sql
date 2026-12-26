-- La maison (D53) : contenu, repas liés à une recette, limites, étapes du Sunday Reset.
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

-- Contenus refusés
select throws_ok(q, '23514', null, 'refusé : ' || q) from unnest(array[
  $q$insert into public.recipes (id, title) values (gen_random_uuid(), '  ')$q$,
  $q$insert into public.recipes (id, title) values (gen_random_uuid(), repeat('a', 121))$q$,
  $q$insert into public.recipes (id, title, ingredients) values (gen_random_uuid(), 'x', repeat('a', 4001))$q$,
  $q$insert into public.recipes (id, title, preparation) values (gen_random_uuid(), 'x', repeat('a', 10001))$q$,
  $q$insert into public.meal_plans (plan_date, slot, title) values ('2026-03-02', 'matin', 'x')$q$,
  $q$insert into public.meal_plans (plan_date, slot, title) values ('2026-03-02', 'midi', ' ')$q$,
  $q$insert into public.shopping_items (id, label, aisle) values (gen_random_uuid(), 'x', 'jardin')$q$,
  $q$insert into public.shopping_items (id, label, aisle) values (gen_random_uuid(), '', 'autre')$q$,
  $q$insert into public.chores (id, title, every) values (gen_random_uuid(), 'x', 'jour')$q$,
  $q$insert into public.chores (id, title, every) values (gen_random_uuid(), ' ', 'mois')$q$
]) q;

-- Un repas par créneau, relié à une recette
insert into public.recipes (id, title) values
  ('aaaaaaaa-8888-4000-8000-000000000001', 'Pates'), ('aaaaaaaa-8888-4000-8000-000000000002', 'Soupe');
insert into public.meal_plans (plan_date, slot, title, recipe_id) values
  ('2026-03-02', 'midi', 'Pates', 'aaaaaaaa-8888-4000-8000-000000000001'),
  ('2026-03-02', 'soir', 'Restes', null),
  ('2026-03-03', 'soir', 'Soupe', 'aaaaaaaa-8888-4000-8000-000000000002');
select throws_ok($$insert into public.meal_plans (plan_date, slot, title) values ('2026-03-02', 'midi', 'x')$$,
  '23505', null, 'un seul repas par créneau');
update public.recipes set title = 'Pâtes au citron' where id = 'aaaaaaaa-8888-4000-8000-000000000001';
select results_eq('select title from public.meal_plans order by plan_date, slot',
  $$values ('Pâtes au citron'), ('Restes'), ('Soupe')$$, 'renommer une recette renomme ses repas, et eux seuls');
delete from public.recipes where id = 'aaaaaaaa-8888-4000-8000-000000000001';
select results_eq($$select title, recipe_id from public.meal_plans where plan_date = '2026-03-02' and slot = 'midi'$$,
  $$values ('Pâtes au citron', null::uuid)$$, 'supprimer la recette laisse le repas et son nom');

-- Bob ne relie pas une recette d'Alice et ne la remplace pas
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select throws_ok($$insert into public.meal_plans (plan_date, slot, title, recipe_id)
  values ('2026-03-02', 'midi', 'x', 'aaaaaaaa-8888-4000-8000-000000000002')$$, '23503', null, 'recette d''Alice refusée');
select throws_ok($$insert into public.recipes (id, title) values ('aaaaaaaa-8888-4000-8000-000000000002', 'x')
  on conflict (id) do update set title = excluded.title$$, '42501', null, 'recette d''Alice non remplacée');

-- Limites par compte ; ce qui existe se modifie encore
insert into public.recipes (id, title) select gen_random_uuid(), 'r' from generate_series(1, 499);
insert into public.recipes (id, title) values ('bbbbbbbb-8888-4000-8000-000000000001', 'Tarte');
insert into public.meal_plans (plan_date, slot, title)
  select '2026-01-01'::date + n, 'midi', 'm' from generate_series(1, 5000) n;
insert into public.shopping_items (id, label, aisle) select gen_random_uuid(), 'a', 'autre' from generate_series(1, 300);
insert into public.chores (id, title, every) select gen_random_uuid(), 'c', 'mois' from generate_series(1, 100);
select throws_ok(q, '54000', null, 'limite : ' || q) from unnest(array[
  $q$insert into public.recipes (id, title) values (gen_random_uuid(), 'x')$q$,
  $q$insert into public.meal_plans (plan_date, slot, title) values ('2026-01-02', 'soir', 'x')$q$,
  $q$insert into public.shopping_items (id, label, aisle) values (gen_random_uuid(), 'x', 'autre')$q$,
  $q$insert into public.chores (id, title, every) values (gen_random_uuid(), 'x', 'mois')$q$
]) q;
select lives_ok($$insert into public.recipes (id, title) values ('bbbbbbbb-8888-4000-8000-000000000001', 'Tarte fine')
  on conflict (id) do update set title = excluded.title$$, 'une recette se modifie encore à la limite');
select lives_ok($$insert into public.meal_plans (plan_date, slot, title) values ('2026-01-02', 'midi', 'Tarte')
  on conflict (user_id, plan_date, slot) do update set title = excluded.title$$, 'un repas se remplace encore à la limite');

-- Fonctions internes fermées
select throws_ok('select public.home_enforce_limit()', '42501', null, 'limite non appelable');
select throws_ok('select public.recipes_rename_meals()', '42501', null, 'renommage non appelable');

select * from finish();
rollback;

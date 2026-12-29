-- Tirage du jour (D68) : une carte par journée locale, choisie par la base, sans retour avant 7 jours.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));
-- 25 heures d'écart : jamais la même date.
update public.profiles set timezone = 'Pacific/Kiritimati' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
update public.profiles set timezone = 'Pacific/Pago_Pago' where id = 'bbbbbbbb-0000-4000-8000-000000000002';

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.as_user(text) to authenticated;
create temp table drawn (who text, card text);
grant all on drawn to authenticated;

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
insert into drawn select 'alice', public.draw_tarot_card();
select results_eq('select draw_date, card from public.tarot_draws',
  $$select (now() at time zone 'Pacific/Kiritimati')::date, card from drawn$$,
  'la carte est rangée à la date d''Alice');
select is(public.draw_tarot_card(), (select card from drawn), 'tirer encore rend la même carte');
select is((select count(*)::int from public.tarot_draws), 1, 'et n''ajoute rien');

-- Ni choisir, ni recommencer, ni tirer pour un autre jour
select throws_ok(q, '42501', null, 'refusé : ' || q) from unnest(array[
  $q$insert into public.tarot_draws (draw_date, card) values ('2027-01-01', 'tarot/soleil')$q$,
  $q$insert into public.tarot_draws (draw_date, card) values (current_date, 'tarot/soleil')
     on conflict (user_id, draw_date) do update set card = excluded.card$q$,
  $q$update public.tarot_draws set card = 'tarot/soleil'$q$,
  $q$update public.tarot_draws set draw_date = draw_date - 1$q$,
  $q$delete from public.tarot_draws$q$,
  $q$truncate public.tarot_draws$q$
]) q;

-- Bob a sa propre journée et sa propre carte
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select is_empty('select * from public.tarot_draws', 'Bob ne voit pas la carte d''Alice');
select lives_ok('select public.draw_tarot_card()', 'Bob tire sa carte');
select results_eq('select user_id, draw_date from public.tarot_draws',
  $$select 'bbbbbbbb-0000-4000-8000-000000000002'::uuid, (now() at time zone 'Pacific/Pago_Pago')::date$$,
  'à sa date à lui');

-- Sans session, ou avec un compte supprimé
select set_config('request.jwt.claims', '', true);
select throws_ok('select public.draw_tarot_card()', '42501', null, 'aucun tirage sans session');
select pg_temp.as_user('cccccccc-0000-4000-8000-000000000003');
select throws_ok('select public.draw_tarot_card()', '42501', null, 'aucun tirage sans compte');
reset role;
select ok(not has_function_privilege(r, 'public.draw_tarot_card()', 'execute'), r || ' : ne tire pas')
  from unnest(array['anon', 'service_role']) r;

-- Une carte ne revient pas dans les sept jours : 21 cartes récentes, il n'en reste qu'une.
create temp table deck as
  select 'tarot/' || slug as card, row_number() over () as n
  from unnest(array[
    'bateleur', 'papesse', 'imperatrice', 'empereur', 'pape', 'amoureux', 'chariot', 'justice',
    'hermite', 'roue-de-fortune', 'force', 'pendu', 'arcane-sans-nom', 'temperance', 'diable',
    'maison-dieu', 'etoile', 'lune', 'soleil', 'jugement', 'monde', 'mat'
  ]) slug;
create function pg_temp.today() returns date language sql as $$
  select (now() at time zone 'Pacific/Pago_Pago')::date
$$;
-- Bob a déjà tiré le Soleil il y a `p_days` jours ; les 21 autres cartes sont toutes récentes.
create function pg_temp.sun_drawn(p_days integer) returns void language sql as $$
  delete from public.tarot_draws where user_id = 'bbbbbbbb-0000-4000-8000-000000000002';
  insert into public.tarot_draws (user_id, draw_date, card)
  select 'bbbbbbbb-0000-4000-8000-000000000002',
    pg_temp.today() + case when card = 'tarot/soleil' then -p_days else n::int end, card from deck;
$$;
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select pg_temp.sun_drawn(8);
select is(public.draw_tarot_card(), 'tarot/soleil', 'huit jours plus tard, une carte peut revenir');
select pg_temp.sun_drawn(7);
select throws_ok('select public.draw_tarot_card()', 'P0002', null, 'sept jours plus tard, pas encore');

-- Le hasard : en 300 tirages, plus de quinze cartes différentes (une chance infime d'échouer).
create function pg_temp.redraw(p_times integer) returns integer language plpgsql as $$
declare v_seen text[] := '{}';
begin
  for i in 1..p_times loop
    delete from public.tarot_draws where user_id = 'bbbbbbbb-0000-4000-8000-000000000002';
    v_seen := v_seen || public.draw_tarot_card();
  end loop;
  return (select count(distinct c) from unnest(v_seen) c);
end $$;
select cmp_ok(pg_temp.redraw(300), '>', 15, 'toutes les cartes peuvent sortir');

select * from finish();
rollback;

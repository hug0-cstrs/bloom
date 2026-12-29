-- Rappels de lune : échéances (fuseaux, changements d'heure), formes, table commune en lecture seule.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- Échéances : pleines lunes du 24 décembre 2026 (01:28 UTC) et du 22 janvier 2027 (12:17 UTC) ------
select is(public.next_moon_occurrence('full', '20:00', 'Europe/Paris', '2026-12-20 12:00Z'),
  '2026-12-24 19:00Z'::timestamptz, 'pleine lune : 20 h à Paris, le jour où elle a lieu');
select is(public.next_moon_occurrence('full', '20:00', 'America/New_York', '2026-12-20 12:00Z'),
  '2026-12-24 01:00Z'::timestamptz, 'à New York, la même lune est pleine la veille');
select is(public.next_moon_occurrence('full', '20:00', 'Europe/Paris', '2026-12-24 12:00Z'),
  '2026-12-24 19:00Z'::timestamptz, 'la lune est déjà passée, le rappel du soir reste à venir');
select is(public.next_moon_occurrence('full', '00:30', 'Europe/Paris', '2026-12-20 12:00Z'),
  '2026-12-23 23:30Z'::timestamptz, 'une heure qui précède la lune compte aussi');
select is(public.next_moon_occurrence('full', '20:00', 'Europe/Paris', '2026-12-24 19:00Z'),
  '2027-01-22 19:00Z'::timestamptz, 'à l''heure pile, le rappel suivant est à la prochaine lune');
select is(public.next_moon_occurrence('new', '20:00', 'Europe/Paris', '2026-12-29 12:00Z'),
  '2027-01-07 19:00Z'::timestamptz, 'nouvelle lune du 7 janvier 2027');
-- Heure d'été : 20 h reste 20 h
select is((public.next_moon_occurrence('new', '20:00', 'Europe/Paris', '2027-03-29 12:00Z')
    at time zone 'Europe/Paris')::time, '20:00'::time, 'après le passage à l''heure d''été');
select is((public.next_moon_occurrence('full', '20:00', 'Europe/Paris', '2027-11-01 12:00Z')
    at time zone 'Europe/Paris')::time, '20:00'::time, 'après le passage à l''heure d''hiver');
-- Fuseaux extrêmes : jamais deux échéances pour une même lune, jamais une lune oubliée
select is((
  with recursive fires(n, at) as (
    select 1, public.next_moon_occurrence('full', t.h, z.tz, '2027-01-01 00:00Z')
      from (select '00:00'::time h) t, (select 'Pacific/Kiritimati' tz) z
    union all
    select n + 1, public.next_moon_occurrence('full', '00:00', 'Pacific/Kiritimati', at) from fires where n < 200
  )
  select count(*) from fires f join lateral (
    select lead(at) over (order by n) - at as gap from fires g where g.n in (f.n, f.n + 1) order by n limit 1
  ) x on true where x.gap not between interval '28 days' and interval '31 days'
), 0::bigint, 'Kiritimati, minuit : une échéance par lunaison');
select is((
  with recursive fires(n, at) as (
    select 1, public.next_moon_occurrence('new', '23:59', 'Pacific/Pago_Pago', '2027-01-01 00:00Z')
    union all
    select n + 1, public.next_moon_occurrence('new', '23:59', 'Pacific/Pago_Pago', at) from fires where n < 200
  )
  select count(*) from fires f join lateral (
    select lead(at) over (order by n) - at as gap from fires g where g.n in (f.n, f.n + 1) order by n limit 1
  ) x on true where x.gap not between interval '28 days' and interval '31 days'
), 0::bigint, 'Pago Pago, 23 h 59 : une échéance par lunaison');
select is(public.next_moon_occurrence('full', '20:00', 'Europe/Paris', '2051-01-01 00:00Z'), null,
  'après 2050 : plus rien à envoyer');

-- Table commune ---------------------------------------------------------------------
select ok(not has_table_privilege('anon', 'public.moon_events', p), 'moon_events : anon sans droit ' || p)
  from unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p;
select ok(not has_table_privilege('authenticated', 'public.moon_events', p), 'moon_events : aucun droit ' || p)
  from unnest(array['insert', 'update', 'delete', 'truncate']) p;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select ok((select count(*) from public.moon_events) > 500, 'les dates de lune se lisent');
select throws_ok($q$insert into public.moon_events values ('new', now())$q$, '42501', null, 'elles ne s''écrivent pas');
select throws_ok('delete from public.moon_events', '42501', null, 'elles ne s''effacent pas');

-- Rappels ---------------------------------------------------------------------------
insert into public.reminders (title, kind, moon_phase, time_of_day) values
  ('Pleine lune', 'lunar', 'full', '20:00'), ('Nouvelle lune', 'lunar', 'new', '20:00');
select is((select count(*) from public.reminders where next_fire_at > now()), 2::bigint, 'chaque lune a son échéance');

update public.reminders set timezone = 'America/New_York' where moon_phase = 'full';
select is((select (next_fire_at at time zone 'America/New_York')::time from public.reminders where moon_phase = 'full'),
  '20:00'::time, 'changer de fuseau recalcule l''échéance');
update public.reminders set enabled = false where moon_phase = 'full';
select is((select next_fire_at from public.reminders where moon_phase = 'full'), null, 'éteint : plus d''échéance');

select throws_ok($q$insert into public.reminders (title, kind, moon_phase, time_of_day) values ('x', 'lunar', 'full', '09:00')$q$,
  '23505', null, 'un seul rappel par phase');
select throws_ok($q$insert into public.reminders (title, kind, time_of_day) values ('x', 'lunar', '20:00')$q$,
  '23514', null, 'rappel de lune sans phase refusé');
select throws_ok($q$insert into public.reminders (title, moon_phase, time_of_day) values ('x', 'new', '20:00')$q$,
  '23514', null, 'phase sur un autre rappel refusée');
select throws_ok($q$update public.reminders set time_of_day = null where moon_phase = 'new'$q$,
  '23514', null, 'rappel de lune sans heure refusé');
select throws_ok($q$update public.reminders set moon_phase = 'quarter' where moon_phase = 'new'$q$,
  '23514', null, 'phase inconnue refusée');

set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-4000-8000-000000000002", "role": "authenticated"}';
select is((select count(*) from public.reminders), 0::bigint, 'Bob ne voit pas les rappels d''Alice');
select lives_ok($q$insert into public.reminders (title, kind, moon_phase, time_of_day) values ('Bob', 'lunar', 'new', '20:00')$q$,
  'un rappel par phase et par compte');

-- Envoi : le rappel dû est réservé, puis reprogrammé à la lune suivante
reset role;
update public.reminders set next_fire_at = now() - interval '1 minute' where title = 'Bob';
select is((select count(*) from public.claim_due_reminders() where moon_phase = 'new'), 1::bigint, 'le rappel dû est réservé');
select ok((select next_fire_at > now() from public.reminders where title = 'Bob'), 'puis reprogrammé');

select * from finish();
rollback;

-- Abonnements push : transfert sur un appareil partagé, 10 appareils au plus, suivi des échecs.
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
grant execute on function pg_temp.as_user(text) to authenticated, anon;

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');

select lives_ok($q$select public.save_push_subscription('https://push.example/phone', 'p1', 'a1', 'iPhone')$q$,
  'Alice abonne son téléphone');
select is((select count(*) from public.push_subscriptions), 1::bigint, 'Alice voit son appareil');
select lives_ok($q$select public.save_push_subscription('https://push.example/phone', 'p2', 'a2', 'iPhone')$q$,
  'réabonner le même appareil met ses clés à jour');
select is((select p256dh from public.push_subscriptions), 'p2', 'les nouvelles clés sont gardées');

-- Appareil partagé : Bob se connecte sur le téléphone d'Alice
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select lives_ok($q$select public.save_push_subscription('https://push.example/phone', 'p3', 'a3', 'iPhone')$q$,
  'Bob reprend l''appareil');
select is((select count(*) from public.push_subscriptions), 1::bigint, 'l''appareil est à Bob');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select is((select count(*) from public.push_subscriptions), 0::bigint,
  'Alice ne le voit plus : ses rappels n''iront plus chez Bob');

-- Formes refusées par les contraintes
select throws_ok($q$select public.save_push_subscription('http://push.example/x', 'p', 'a', null)$q$,
  '23514', null, 'adresse non chiffrée refusée');

-- Au plus 10 appareils : les plus anciens partent
-- Une transaction de test donne le même now() à tous : on échelonne les dates à la main.
select public.save_push_subscription('https://push.example/d' || i, 'p', 'a', null) from generate_series(1, 10) i;
reset role;
update public.push_subscriptions set created_at = now() - make_interval(mins => 100 - substr(endpoint, 23)::int)
  where endpoint like 'https://push.example/d%';
set local role authenticated;
select public.save_push_subscription('https://push.example/d11', 'p', 'a', null);
select is((select count(*) from public.push_subscriptions), 10::bigint, '10 appareils au plus');
select is((select count(*) from public.push_subscriptions where endpoint = 'https://push.example/d1'), 0::bigint,
  'le plus ancien laisse la place');

-- Sans session, et fonction serveur fermée
select throws_ok($q$select public.record_push_results('{}', '{}')$q$, '42501', null,
  'record_push_results réservée au serveur');
set local role anon;
select throws_ok($q$select public.save_push_subscription('https://push.example/anon', 'p', 'a', null)$q$,
  '42501', null, 'un visiteur ne peut pas s''abonner');

-- Bilan d'envoi (serveur)
reset role;
create temp table ids on commit drop as
  select
    (select id from public.push_subscriptions where endpoint = 'https://push.example/d2') as ok_id,
    (select id from public.push_subscriptions where endpoint = 'https://push.example/d3') as ko_id,
    (select id from public.push_subscriptions where endpoint = 'https://push.example/d4') as old_id;

select is(public.record_push_results(array[(select ok_id from ids)], array[(select ko_id from ids)]), 0,
  'un échec isolé ne retire rien');
select ok((select last_success_at is not null and failure_count = 0 from public.push_subscriptions where id = (select ok_id from ids)),
  'un succès est noté');
select is((select failure_count from public.push_subscriptions where id = (select ko_id from ids)), 1,
  'un échec est compté');

update public.push_subscriptions set failure_count = 19, created_at = now() - interval '8 days'
  where id in ((select ko_id from ids), (select old_id from ids));
update public.push_subscriptions set last_success_at = now() - interval '1 day'
  where id = (select ko_id from ids);
select is(public.record_push_results('{}', array[(select ko_id from ids), (select old_id from ids)]), 1,
  '20 échecs et 7 jours sans succès : seul l''appareil muet est retiré');
select is((select count(*) from public.push_subscriptions where id = (select old_id from ids)), 0::bigint,
  'l''appareil muet depuis 8 jours est parti');
select is((select count(*) from public.push_subscriptions where id = (select ko_id from ids)), 1::bigint,
  'celui qui a reçu hier reste');

select * from finish();
rollback;

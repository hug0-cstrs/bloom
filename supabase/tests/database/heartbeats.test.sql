-- Battement du dispatch (D37) : réservé à la clé secrète, âge lisible, nom contrôlé.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

select ok(not has_function_privilege('anon', 'public.record_heartbeat(text)', 'execute'),
  'anon ne peut pas noter de passage');
select ok(not has_function_privilege('authenticated', 'public.heartbeat_age_seconds(text)', 'execute'),
  'un compte connecté ne lit pas l''état du dispatch');

set local role service_role;
select is(public.heartbeat_age_seconds('dispatch'), null, 'aucun passage noté : âge inconnu');
select lives_ok($q$select public.record_heartbeat('dispatch')$q$, 'le dispatch note son passage');
select lives_ok($q$select public.record_heartbeat('dispatch')$q$, 'un second passage remplace le premier');
select is(public.heartbeat_age_seconds('dispatch'), 0, 'passage tout juste noté');
select throws_ok($q$select public.record_heartbeat('Nom libre !')$q$, '23514', null,
  'un nom hors du format est refusé');
reset role;

update private.heartbeats set beat_at = now() - interval '11 minutes' where name = 'dispatch';
set local role service_role;
select is(public.heartbeat_age_seconds('dispatch'), 660, 'l''âge suit le dernier passage');
reset role;

select * from finish();
rollback;

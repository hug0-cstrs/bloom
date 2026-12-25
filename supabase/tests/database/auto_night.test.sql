-- Nuit automatique : désactivée par défaut, réglée par chaque compte pour lui seul.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));

select col_not_null('public', 'profiles', 'auto_night', 'le réglage est mis ou non, jamais inconnu');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';

select is((select auto_night from public.profiles), false, 'désactivée à la création du compte');
select lives_ok('update public.profiles set auto_night = true', 'Alice active sa nuit automatique');
select is((select auto_night from public.profiles), true, 'son réglage est gardé');

reset role;
select is(
  (select auto_night from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000002'),
  false, 'celui de Bob ne change pas');

set local role anon;
select throws_ok('select auto_night from public.profiles', '42501', null,
  'rien n''est lisible sans compte');

select * from finish();
rollback;

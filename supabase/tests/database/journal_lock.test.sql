-- Verrou du journal : désactivé par défaut, réglé par chaque compte pour lui seul.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));

select col_not_null('public', 'profiles', 'journal_lock', 'le verrou est mis ou non, jamais inconnu');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';

select is((select journal_lock from public.profiles), false, 'désactivé à la création du compte');
select lives_ok('update public.profiles set journal_lock = true', 'Alice met son verrou');
select is((select journal_lock from public.profiles), true, 'son réglage est gardé');

reset role;
select is(
  (select journal_lock from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000002'),
  false, 'celui de Bob ne change pas');

select * from finish();
rollback;

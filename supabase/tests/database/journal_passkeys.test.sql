-- Appareils qui ouvrent le journal : chacun les siens, une clé ne se modifie pas.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));

select ok((select relrowsecurity from pg_class where oid = 'public.journal_passkeys'::regclass), 'RLS active');
select ok(not has_table_privilege('anon', 'public.journal_passkeys', 'select'), 'rien pour une visiteuse');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';

select lives_ok(
  $$insert into public.journal_passkeys (credential_id, public_key, device)
    values (repeat('a', 22), repeat('b', 100), 'iphone')$$, 'Alice ajoute son iPhone');
select throws_ok(
  $$insert into public.journal_passkeys (credential_id, public_key, device)
    values (repeat('a', 22), repeat('c', 100), 'iphone')$$, '23505', null, 'pas deux fois la même clé');
select throws_ok(
  $$insert into public.journal_passkeys (credential_id, public_key, device)
    values (repeat('é', 22), repeat('b', 100), 'iphone')$$, '23514', null, 'identifiant en base64url');
select throws_ok(
  $$insert into public.journal_passkeys (user_id, credential_id, public_key, device)
    values ('bbbbbbbb-0000-4000-8000-000000000002', repeat('d', 22), repeat('b', 100), 'iphone')$$,
  '42501', null, 'pas pour un autre compte');
select lives_ok('update public.journal_passkeys set counter = 5', 'le compteur avance');
select throws_ok(
  $$update public.journal_passkeys set public_key = repeat('z', 100)$$, '42501', null, 'la clé ne change pas');
select lives_ok(
  $$insert into public.journal_passkeys (credential_id, public_key, device)
    select repeat('k', 20) || n, repeat('b', 100), 'other' from generate_series(10, 18) n$$, 'jusqu''à 10 appareils');
select throws_ok(
  $$insert into public.journal_passkeys (credential_id, public_key, device)
    values (repeat('e', 22), repeat('b', 100), 'other')$$, '54000', null, 'pas 11');

set local request.jwt.claims to '{"sub": "bbbbbbbb-0000-4000-8000-000000000002", "role": "authenticated"}';
select is((select count(*)::int from public.journal_passkeys), 0, 'Bob ne voit pas ceux d''Alice');
select lives_ok(
  $$insert into public.journal_passkeys (credential_id, public_key, device)
    values (repeat('a', 22), repeat('b', 100), 'android')$$, 'un identifiant déjà pris ailleurs ne se devine pas');
select lives_ok('delete from public.journal_passkeys', 'Bob retire les siens');

reset role;
select is((select count(*)::int from public.journal_passkeys
  where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 10, 'et n''efface pas ceux d''Alice');

select * from finish();
rollback;

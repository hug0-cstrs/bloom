-- Un nouveau mot de passe oublie les appareils qui ouvraient le journal, pour ce compte seulement.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local', 'ancien',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local', 'ancien',
   jsonb_build_object('invitation_code', private.create_invitation()));
insert into public.journal_passkeys (user_id, credential_id, public_key, device)
  select id, repeat('a', 22), repeat('b', 100), 'iphone' from auth.users
  where id in ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002');

create function pg_temp.devices(p_user uuid) returns int language sql as
  'select count(*)::int from public.journal_passkeys where user_id = p_user';

-- Une connexion met à jour la même ligne, sans changer le mot de passe.
update auth.users set last_sign_in_at = now(), encrypted_password = 'ancien'
  where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is(pg_temp.devices('aaaaaaaa-0000-4000-8000-000000000001'), 1, 'une connexion ne change rien');

update auth.users set encrypted_password = 'nouveau' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is(pg_temp.devices('aaaaaaaa-0000-4000-8000-000000000001'), 0, 'nouveau mot de passe : appareils oubliés');
select is(pg_temp.devices('bbbbbbbb-0000-4000-8000-000000000002'), 1, 'ceux de Bob restent');

select ok(
  not has_function_privilege('authenticated', 'private.forget_journal_passkeys()', 'execute'),
  'personne ne l''appelle directement');

select * from finish();
rollback;

-- Inscription sur invitation : usage unique, 30 jours, aucun contournement.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

create temp table codes (name text primary key, code text) on commit drop;
insert into codes select n, private.create_invitation(n) from unnest(array['valide', 'expire', 'saisie']) n;
update private.invitations set expires_at = now() - interval '1 second' where label = 'expire';

create function pg_temp.code(p_name text) returns text language sql as $$ select code from codes where name = p_name $$;
create function pg_temp.sign_up(p_email text, p_meta jsonb) returns void language sql as $$
  insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), p_email, p_meta);
$$;
create function pg_temp.hook(p_code text) returns jsonb language sql as $$
  select private.before_user_created(jsonb_build_object('user', jsonb_build_object(
    'user_metadata', jsonb_build_object('invitation_code', p_code))));
$$;

select matches(pg_temp.code('valide'), '^BLOOM(-[A-HJ-NP-Z2-9]{4}){3}$', 'format du code');
select is(
  (select count(*)::int from private.invitations i, codes c where i.code_hash = convert_to(c.code, 'UTF8')),
  0, 'le code en clair n''est pas conservé');
select is(
  (select expires_at - created_at from private.invitations where label = 'valide'),
  interval '30 days', 'valable 30 jours');

-- Hook
select is(pg_temp.hook(pg_temp.code('valide')), '{}'::jsonb, 'hook : code valide accepté');
select is(pg_temp.hook('BLOOM-FAUX-FAUX-FAUX') #>> '{error,http_code}', '403', 'hook : code inconnu refusé');
select is(pg_temp.hook(null) #>> '{error,http_code}', '403', 'hook : code absent refusé');
select is(pg_temp.hook(pg_temp.code('expire')), pg_temp.hook('BLOOM-FAUX-FAUX-FAUX'),
  'hook : même réponse pour un code expiré et un code inconnu');

-- Création du compte, hook contourné
select throws_ok($$select pg_temp.sign_up('a@test.local', null)$$, '42501', 'invalid_invitation_code', 'sans métadonnées');
select throws_ok($$select pg_temp.sign_up('a@test.local', '{"invitation_code": ""}')$$, '42501', 'invalid_invitation_code', 'code vide');
select throws_ok(
  $$select pg_temp.sign_up('a@test.local', jsonb_build_object('invitation_code', pg_temp.code('expire')))$$,
  '42501', 'invalid_invitation_code', 'code expiré');
select lives_ok(
  $$select pg_temp.sign_up('a@test.local', jsonb_build_object('invitation_code', pg_temp.code('valide'), 'display_name', '  Alice  '))$$,
  'code valide');
select throws_ok(
  $$select pg_temp.sign_up('b@test.local', jsonb_build_object('invitation_code', pg_temp.code('valide')))$$,
  '42501', 'invalid_invitation_code', 'code déjà utilisé');
select is(pg_temp.hook(pg_temp.code('valide')) #>> '{error,http_code}', '403', 'hook : code utilisé refusé');
select is(
  (select p.display_name from public.profiles p join private.invitations i on i.used_by = p.id where i.label = 'valide'),
  'Alice', 'profil créé, prénom nettoyé, invitation rattachée');

-- Recopie sur un téléphone, et prénom trop long
select lives_ok(
  $$select pg_temp.sign_up('c@test.local', jsonb_build_object(
      'invitation_code', ' ' || lower(replace(pg_temp.code('saisie'), '-', ' ')),
      'display_name', repeat('x', 300)))$$,
  'minuscules et espaces acceptés');
select is(
  (select char_length(p.display_name) from public.profiles p join private.invitations i on i.used_by = p.id where i.label = 'saisie'),
  50, 'prénom limité à 50 caractères');

select * from finish();
rollback;

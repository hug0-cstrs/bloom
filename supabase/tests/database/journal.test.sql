-- Journal : forme des réponses de gratitude, au plus 10 000 pages par compte.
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

create function pg_temp.add_entry(p_type text, p_answers text[]) returns void language sql as $$
  insert into public.journal_entries (entry_date, entry_type, answers) values ('2026-01-01', p_type, p_answers);
$$;

-- Réponses
select lives_ok(q, 'accepté : ' || left(q, 80)) from unnest(array[
  $q$select pg_temp.add_entry('gratitude', '{}')$q$,
  $q$select pg_temp.add_entry('gratitude', array['Le thé', '', 'Un appel'])$q$,
  $q$select pg_temp.add_entry('gratitude', array[repeat('x', 500), repeat('x', 500), repeat('x', 500)])$q$,
  $q$select pg_temp.add_entry('note', '{}')$q$
]) q;
select throws_ok(q, '23514', null, 'refusé : ' || left(q, 80)) from unnest(array[
  $q$select pg_temp.add_entry('gratitude', array['a', 'b', 'c', 'd'])$q$,
  $q$select pg_temp.add_entry('gratitude', array['a', null, 'c'])$q$,
  $q$select pg_temp.add_entry('gratitude', array['a', repeat('x', 501)])$q$,
  $q$select pg_temp.add_entry('gratitude', '[2:2]={a}'::text[])$q$,
  $q$select pg_temp.add_entry('gratitude', '{{a,b}}'::text[])$q$,
  $q$select pg_temp.add_entry('note', array['a'])$q$
]) q;
select throws_ok(
  $$update public.journal_entries set entry_type = 'note' where cardinality(answers) > 0$$,
  '23514', null, 'changer de type sans déplacer les réponses est refusé');

-- Limite
insert into public.journal_entries (entry_date)
  select '2026-01-02' from generate_series(1, 10000 - (select count(*)::int from public.journal_entries));
select is((select count(*)::int from public.journal_entries), 10000, '10 000 pages acceptées');
select throws_ok(
  $$insert into public.journal_entries (entry_date) values ('2026-01-03')$$,
  '54000', null, 'une page de plus est refusée');
select lives_ok(
  $$update public.journal_entries set content = 'Toujours modifiable' where entry_type = 'gratitude'$$,
  'à la limite, les pages restent modifiables');

select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select lives_ok(
  $$insert into public.journal_entries (entry_date) values ('2026-01-01')$$,
  'la limite d''Alice ne gêne pas Bob');

select * from finish();
rollback;

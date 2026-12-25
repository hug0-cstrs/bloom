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

-- Recherche
create function pg_temp.found(p_query text) returns text language sql as $$
  select coalesce(string_agg(extract(day from entry_date)::text, ','), '') from public.search_journal(p_query);
$$;
insert into public.journal_entries (entry_date, entry_type, title, content, answers) values
  ('2026-02-01', 'reve', 'La bibliothèque du lac', 'Une forêt, des chevaux. Très heureuse, fini.Demain matin/soir', '{}'),
  ('2026-02-02', 'note', null, 'Une journée avec ma sœur', '{}'),
  ('2026-02-03', 'gratitude', null, '', array['Un message de Zoé', '', 'Arc-en-ciel']);
select is(pg_temp.found(q), expected, 'recherche : ' || q) from (values
  ('bibliotheque', '1'), ('FORÊTS', '1'), ('heureux', '1'), ('soeur', '2'), ('zoe message', '3'),
  ('biblio', '1'), ('chevau', '1'), ('heureus', '1'), ('mes', '3'), ('arc-en-ciel', '3'),
  ('demain', '1'), ('soir', '1'), ('la bibliothèque du', '1'), ('une', '2,1'),
  ('bibliothèque sœur', ''), ('', ''), ('   ', ''), ('!!! & | :* ''', ''), ('%', '')
) as t (q, expected);
select is(pg_temp.found(null), '', 'recherche sans texte');
update public.journal_entries set title = 'Le jardin' where entry_date = '2026-02-01';
select is(pg_temp.found('jardin') || '/' || pg_temp.found('bibliotheque'), '1/', 'la recherche suit les modifications');
select is((select count(*)::int from public.search_journal('une', 1)), 1, 'nombre de résultats borné');
select lives_ok(q, 'page extrême enregistrée') from unnest(array[
  $q$insert into public.journal_entries (entry_date, content) select '2026-02-04', left(string_agg(chr(19968 + i) || chr(19968 + (i * 7) % 20000), ' '), 50000) from generate_series(1, 17000) i$q$,
  $q$insert into public.journal_entries (entry_date, content) values ('2026-02-04', repeat('é', 50000))$q$
]) q;

-- Mots-clés
create function pg_temp.add_keywords(p_day date, p_keywords text[]) returns void language sql as $$
  insert into public.journal_entries (entry_date, keywords) values (p_day, p_keywords);
$$;
create function pg_temp.tagged(p_keyword text) returns text language sql as $$
  select coalesce(string_agg(extract(day from entry_date)::text, ','), '') from public.journal_by_keyword(p_keyword);
$$;
select lives_ok(q, 'accepté : ' || left(q, 80)) from unnest(array[
  $q$select pg_temp.add_keywords('2026-03-01', array['Sommeil', 'été', 'forêt', 'Zoé', 'thé vert'])$q$,
  $q$select pg_temp.add_keywords('2026-03-02', array['Été', repeat('é', 30)])$q$,
  $q$select pg_temp.add_keywords('2026-03-03', array['ete', 'forêt'])$q$
]) q;
select throws_ok(q, '23514', null, 'refusé : ' || left(q, 80)) from unnest(array[
  $q$select pg_temp.add_keywords('2026-03-04', array['a', 'b', 'c', 'd', 'e', 'f'])$q$,
  $q$select pg_temp.add_keywords('2026-03-04', array['a', repeat('x', 31)])$q$,
  $q$select pg_temp.add_keywords('2026-03-04', array['a', ' '])$q$,
  $q$select pg_temp.add_keywords('2026-03-04', array['a', null])$q$,
  $q$select pg_temp.add_keywords('2026-03-04', '[2:2]={a}'::text[])$q$,
  $q$select pg_temp.add_keywords('2026-03-04', '{{a,b}}'::text[])$q$
]) q;
select is(pg_temp.tagged(q), expected, 'pages du mot-clé : ' || q) from (values
  ('ÉTÉ', '3,2,1'), (' forêt ', '3,1'), ('zoe', '1'), ('thé vert', '1'), ('thé', ''), ('for', ''), ('', '')
) as t (q, expected);
select is(pg_temp.tagged(null), '', 'mot-clé absent');
select is((select count(*)::int from public.journal_by_keyword('été', 1)), 1, 'nombre de pages borné');
select is(pg_temp.found('sommeil'), '1', 'la recherche trouve aussi les mots-clés');
select results_eq(
  'select keyword, pages from public.journal_keywords() limit 3',
  $$values ('ete', 3), ('forêt', 2), (repeat('é', 30), 1)$$,
  'des plus utilisés aux moins utilisés, écrits comme sur la page la plus récente');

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
select is(pg_temp.found('jardin'), '', 'Bob ne trouve pas les pages d''Alice');
select is(pg_temp.tagged('été'), '', 'ni par leurs mots-clés');
select is((select count(*)::int from public.journal_keywords()), 0, 'Bob ne voit pas les mots-clés d''Alice');

reset role;
select ok(not has_function_privilege('anon', 'public.search_journal(text, integer)', 'execute'),
  'recherche fermée sans connexion');
select ok(not has_function_privilege('anon', 'public.journal_keywords(integer)', 'execute'),
  'mots-clés fermés sans connexion');
select ok(not has_function_privilege('anon', 'public.journal_by_keyword(text, integer)', 'execute'),
  'pages d''un mot-clé fermées sans connexion');

select * from finish();
rollback;

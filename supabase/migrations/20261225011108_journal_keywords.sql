-- M8.8 · Journal : mots-clés d'une page (D43).

-- 1. Cinq mots-clés courts par page --------------------------------------------------
alter table public.journal_entries
  add column keywords text[] not null default '{}',
  add constraint journal_entries_keywords_shape check (
    -- Une seule dimension, numérotée depuis 1, comme `answers`.
    (cardinality(keywords) = 0 or (array_ndims(keywords) = 1 and array_lower(keywords, 1) = 1))
    and cardinality(keywords) <= 5
    and array_position(keywords, null) is null
    and char_length(coalesce(keywords[1], '')) <= 30
    and char_length(coalesce(keywords[2], '')) <= 30
    and char_length(coalesce(keywords[3], '')) <= 30
    and char_length(coalesce(keywords[4], '')) <= 30
    and char_length(coalesce(keywords[5], '')) <= 30
    -- Aucun mot-clé vide.
    and btrim(coalesce(keywords[1], 'x')) <> ''
    and btrim(coalesce(keywords[2], 'x')) <> ''
    and btrim(coalesce(keywords[3], 'x')) <> ''
    and btrim(coalesce(keywords[4], 'x')) <> ''
    and btrim(coalesce(keywords[5], 'x')) <> ''
  );

-- 2. La recherche les trouve aussi -----------------------------------------------------
-- Même calcul que dans la migration de la recherche (D40), avec les mots-clés à la fin.
alter table public.journal_entries
  alter column search set expression as (
    to_tsvector(
      'public.french_unaccent'::regconfig,
      translate(
        coalesce(title, '') || ' ' || content || ' ' || coalesce(answers[1], '') || ' '
          || coalesce(answers[2], '') || ' ' || coalesce(answers[3], '') || ' '
          || coalesce(keywords[1], '') || ' ' || coalesce(keywords[2], '') || ' '
          || coalesce(keywords[3], '') || ' ' || coalesce(keywords[4], '') || ' '
          || coalesce(keywords[5], ''),
        './@_-', '     '
      )
    ) || to_tsvector(
      'public.simple_unaccent'::regconfig,
      translate(
        coalesce(title, '') || ' ' || content || ' ' || coalesce(answers[1], '') || ' '
          || coalesce(answers[2], '') || ' ' || coalesce(answers[3], '') || ' '
          || coalesce(keywords[1], '') || ' ' || coalesce(keywords[2], '') || ' '
          || coalesce(keywords[3], '') || ' ' || coalesce(keywords[4], '') || ' '
          || coalesce(keywords[5], ''),
        './@_-', '     '
      )
    )
  );

-- 3. Les mots-clés du compte, des plus utilisés aux moins utilisés ----------------------
-- « Été » et « ete » n'en font qu'un, écrit comme sur la page la plus récente.
create function public.journal_keywords(p_limit integer default 100)
returns table (keyword text, pages integer)
language sql stable security invoker set search_path = '' as $$
  select (array_agg(k.word order by e.entry_date desc, e.created_at desc))[1],
    count(distinct e.id)::integer
  from public.journal_entries e
  cross join unnest(e.keywords) as k (word)
  where e.user_id = (select auth.uid())
  group by lower(extensions.unaccent(k.word))
  order by 2 desc, max(e.entry_date) desc, 1
  limit least(greatest(p_limit, 1), 100)
$$;

-- 4. Les pages d'un mot-clé --------------------------------------------------------------
-- Appelée en POST, comme la recherche : le mot-clé ne passe jamais dans une adresse.
create function public.journal_by_keyword(p_keyword text, p_limit integer default 50)
returns setof public.journal_entries
language sql stable security invoker set search_path = '' as $$
  select e.* from public.journal_entries e
  where e.user_id = (select auth.uid())
    and exists (
      select 1 from unnest(e.keywords) as k (word)
      where lower(extensions.unaccent(k.word)) = lower(extensions.unaccent(btrim(p_keyword)))
    )
  order by e.entry_date desc, e.created_at desc
  limit least(greatest(p_limit, 1), 100)
$$;

revoke execute on function public.journal_keywords(integer) from public, anon;
revoke execute on function public.journal_by_keyword(text, integer) from public, anon;
grant execute on function public.journal_keywords(integer) to authenticated;
grant execute on function public.journal_by_keyword(text, integer) to authenticated;

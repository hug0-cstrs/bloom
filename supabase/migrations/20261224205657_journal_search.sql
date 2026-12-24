-- M8.3 · Journal : recherche en français dans les titres, les textes et les réponses (D40).

-- 1. Français sans accents ---------------------------------------------------------
-- « rêve », « Rêves » et « reve » donnent la même racine.
create extension if not exists unaccent with schema extensions;

create text search configuration public.french_unaccent (copy = pg_catalog.french);
alter text search configuration public.french_unaccent
  alter mapping for hword, hword_part, word with extensions.unaccent, pg_catalog.french_stem;

-- Les mots tels qu'ils sont écrits : « chevau » trouve « chevaux », dont la racine est « cheval ».
create text search configuration public.simple_unaccent (copy = pg_catalog.simple);
alter text search configuration public.simple_unaccent
  alter mapping for hword, hword_part, word with extensions.unaccent, pg_catalog.simple;

-- 2. Mots de chaque page, tenus à jour par la base -----------------------------------
-- Un point ou une barre sans espace (« fini.Demain », « matin/soir ») sépare deux mots.
-- Calcul écrit ici, sans fonction : elle demanderait un droit de plus pour enregistrer une page.
-- Pas d'index GIN : sous RLS, `@@` n'est pas « leakproof » et Postgres ne l'utiliserait pas.
-- La recherche lit les pages du compte seulement (10 000 au plus), par leur index.
alter table public.journal_entries
  add column search tsvector not null generated always as (
    to_tsvector(
      'public.french_unaccent'::regconfig,
      translate(
        coalesce(title, '') || ' ' || content || ' ' || coalesce(answers[1], '') || ' '
          || coalesce(answers[2], '') || ' ' || coalesce(answers[3], ''),
        './@_-', '     '
      )
    ) || to_tsvector(
      'public.simple_unaccent'::regconfig,
      translate(
        coalesce(title, '') || ' ' || content || ' ' || coalesce(answers[1], '') || ' '
          || coalesce(answers[2], '') || ' ' || coalesce(answers[3], ''),
        './@_-', '     '
      )
    )
  ) stored;

-- 3. Recherche ------------------------------------------------------------------------
-- Appelée en POST : les mots cherchés ne passent jamais dans une adresse ni dans ses logs.
-- Tous les mots doivent être présents ; le dernier peut être incomplet.
create function public.search_journal(p_query text, p_limit integer default 50)
returns setof public.journal_entries
language plpgsql stable security invoker set search_path = '' as $$
declare
  words text[];
  word text;
  stem tsquery;
  wanted tsquery;
begin
  select array_agg(w.part order by w.position) into words
  from regexp_split_to_table(lower(extensions.unaccent(left(p_query, 100))), '[^[:alnum:]]+')
    with ordinality as w (part, position)
  where w.part <> '';
  if words is null then
    return;
  end if;

  for i in 1 .. cardinality(words) loop
    word := words[i];
    stem := plainto_tsquery('public.french_unaccent', word);
    if i = cardinality(words) then
      if numnode(stem) > 0 then
        -- En cours de frappe : la racine d'un mot entier, ou le début tel qu'il est écrit.
        stem := to_tsquery('public.french_unaccent', word || ':*')
          || to_tsquery('pg_catalog.simple', word || ':*');
      elsif wanted is null then
        -- « mes » seul est peut-être le début de « message ».
        stem := to_tsquery('pg_catalog.simple', word || ':*');
      end if;
    end if;
    -- Les mots vides (« le », « de ») ne sont pas dans l'index : ils ne comptent pas.
    if numnode(stem) > 0 then
      wanted := case when wanted is null then stem else wanted && stem end;
    end if;
  end loop;

  return query
    select e.* from public.journal_entries e
    where e.user_id = (select auth.uid()) and e.search @@ wanted
    order by e.entry_date desc, e.created_at desc
    limit least(greatest(p_limit, 1), 100);
end $$;

revoke execute on function public.search_journal(text, integer) from public, anon;
grant execute on function public.search_journal(text, integer) to authenticated;

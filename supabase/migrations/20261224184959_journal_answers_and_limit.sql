-- M8.1 · Journal : réponses de la gratitude et limite par compte (D39).

-- 1. Trois réponses courtes pour la gratitude ------------------------------------
-- Une réponse vide garde sa place : la deuxième reste la deuxième.
alter table public.journal_entries
  add column answers text[] not null default '{}',
  add constraint journal_entries_answers_shape check (
    -- Une seule dimension, numérotée depuis 1 : sinon `answers[1]` ne serait pas la première.
    (cardinality(answers) = 0 or (array_ndims(answers) = 1 and array_lower(answers, 1) = 1))
    and cardinality(answers) <= 3
    and array_position(answers, null) is null
    and coalesce(char_length(answers[1]), 0) <= 500
    and coalesce(char_length(answers[2]), 0) <= 500
    and coalesce(char_length(answers[3]), 0) <= 500
  ),
  add constraint journal_entries_answers_gratitude check (
    entry_type = 'gratitude' or cardinality(answers) = 0
  );

-- 2. Au plus 10 000 pages par compte ---------------------------------------------
-- Le verrou du profil sérialise deux créations simultanées.
create function public.journal_entries_enforce_limit()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.profiles p where p.id = new.user_id for update;
  if (
    select count(*) from public.journal_entries e where e.user_id = new.user_id
  ) >= 10000 then
    raise exception 'too many journal entries' using errcode = '54000';
  end if;
  return new;
end $$;

create trigger journal_entries_enforce_limit
  before insert on public.journal_entries
  for each row execute function public.journal_entries_enforce_limit();

revoke execute on function public.journal_entries_enforce_limit() from public, anon, authenticated;

-- 3. Ordre de la liste : la journée, puis l'heure d'écriture -----------------------
drop index public.journal_user_date_idx;
create index journal_user_date_idx
  on public.journal_entries (user_id, entry_date desc, created_at desc);

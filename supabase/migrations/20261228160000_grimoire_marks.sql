-- M15.4 · Marque-pages et notes du grimoire (D59). Les fiches sont dans le code, pas en base :
-- `page` est leur adresse, « chapitre/fiche ». L'app vérifie qu'elle existe.
create table public.grimoire_favorites (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  page       text not null check (page ~ '^[a-z-]{1,40}/[a-z0-9-]{1,60}$'),
  created_at timestamptz not null default now(),
  constraint grimoire_favorites_page_key unique (user_id, page)
);
comment on table public.grimoire_favorites is 'Fiche du grimoire gardée par un marque-page.';

create table public.grimoire_notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  page       text not null check (page ~ '^[a-z-]{1,40}/[a-z0-9-]{1,60}$'),
  -- Une note vidée est supprimée, jamais gardée blanche.
  content    text not null check (char_length(btrim(content)) >= 1 and char_length(content) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint grimoire_notes_page_key unique (user_id, page)
);
create trigger grimoire_notes_updated_at before update on public.grimoire_notes
  for each row execute function public.set_updated_at();
comment on table public.grimoire_notes is 'Note personnelle sur une fiche du grimoire, une par fiche.';

do $$
declare t text;
begin
  foreach t in array array['grimoire_favorites', 'grimoire_notes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t || '_delete_own', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Le verrou du profil sérialise les ajouts. Un `upsert` déclenche aussi `before insert` : la
-- ligne qu'il remplace ne compte pas.
create function public.grimoire_enforce_limit()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare v_count integer;
begin
  perform 1 from public.profiles p where p.id = new.user_id for update;
  execute format('select count(*) from public.%I t where t.user_id = $1 and t.page <> $2', tg_table_name)
    into v_count using new.user_id, new.page;
  if v_count >= 500 then
    raise exception 'too many rows in %', tg_table_name using errcode = '54000';
  end if;
  return new;
end $$;
create trigger grimoire_favorites_enforce_limit before insert on public.grimoire_favorites
  for each row execute function public.grimoire_enforce_limit();
create trigger grimoire_notes_enforce_limit before insert on public.grimoire_notes
  for each row execute function public.grimoire_enforce_limit();
revoke execute on function public.grimoire_enforce_limit() from public, anon, authenticated;

-- M12 · Inspiration (D51) : des images et des citations, à ranger dans les univers.

-- 1. Espace de stockage privé ---------------------------------------------------------
-- Même protection que les photos du journal (D41), dans un espace à part.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('inspirations', 'inspirations', false, 2097152, array['image/jpeg']);

-- Chemins : <compte>/<inspiration>.jpg, et <compte>/<inspiration>-s.jpg pour la vignette.
create policy inspirations_read_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'inspirations'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy inspirations_add_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'inspirations'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(-s)?[.]jpg$'
  );
-- Ni modification ni suppression : le serveur retire les fichiers sans image (partie 4).

-- 2. Les inspirations -------------------------------------------------------------------
create table public.inspirations (
  -- Choisi par l'écran : renvoyer la même image ne la crée pas en double.
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Une image : ses dimensions, relues par le serveur.
  width       integer check (width between 1 and 4096),
  height      integer check (height between 1 and 4096),
  -- Une citation : son texte et, si on veut, son auteur.
  quote       text check (char_length(btrim(quote)) between 1 and 280 and char_length(quote) <= 280),
  author      text check (char_length(btrim(author)) between 1 and 80 and char_length(author) <= 80),
  is_favorite boolean not null default false,
  created_at  timestamptz not null default now(),
  constraint inspirations_id_user_key unique (id, user_id),
  constraint inspirations_image_or_quote check (
    (width is not null and height is not null and quote is null and author is null)
    or (width is null and height is null and quote is not null)
  )
);
create index inspirations_user_idx on public.inspirations (user_id, created_at desc);

comment on table public.inspirations is 'Inspiration : une image ou une citation.';

alter table public.inspirations enable row level security;
create policy inspirations_select_own on public.inspirations
  for select to authenticated using ((select auth.uid()) = user_id);
create policy inspirations_insert_own on public.inspirations
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy inspirations_update_own on public.inspirations
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy inspirations_delete_own on public.inspirations
  for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.inspirations from anon, authenticated;
grant select, insert, update, delete on public.inspirations to authenticated;

-- Au plus 500 par compte. Le verrou du profil sérialise les envois.
create function public.inspirations_enforce_limit()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.profiles p where p.id = new.user_id for update;
  if (select count(*) from public.inspirations i where i.user_id = new.user_id) >= 500 then
    raise exception 'too many inspirations' using errcode = '54000';
  end if;
  return new;
end $$;

create trigger inspirations_enforce_limit
  before insert on public.inspirations
  for each row execute function public.inspirations_enforce_limit();

revoke execute on function public.inspirations_enforce_limit() from public, anon, authenticated;

-- 3. Dans les univers --------------------------------------------------------------------
-- Les univers servent de collections. `set_universe_items` ne touche qu'aux routines et aux
-- habitudes : composer un univers y laisse ses inspirations.
alter table public.universe_items
  add column inspiration_id uuid,
  drop constraint universe_items_one_target,
  add constraint universe_items_one_target
    check (num_nonnulls(routine_id, habit_id, inspiration_id) = 1),
  add constraint universe_items_inspiration_fkey foreign key (inspiration_id, user_id)
    references public.inspirations (id, user_id) on delete cascade,
  add constraint universe_items_inspiration_key unique (universe_id, inspiration_id);
create index universe_items_inspiration_idx on public.universe_items (inspiration_id, user_id);

comment on table public.universe_items is
  'Lien entre un univers et une routine, une habitude ou une inspiration.';

-- Image choisie pour couvrir l'univers. Supprimée, l'univers retrouve son aquarelle.
alter table public.universes
  add column cover_id uuid,
  add constraint universes_cover_fkey foreign key (cover_id, user_id)
    references public.inspirations (id, user_id) on delete set null (cover_id);
create index universes_cover_idx on public.universes (cover_id, user_id);

-- 4. Fichiers sans image --------------------------------------------------------------------
-- Le nettoyage des photos du journal vaut maintenant pour les deux espaces. Sans `p_bucket`, il
-- garde son sens d'avant : la version en ligne de Bloom continue de l'appeler ainsi.
alter table private.photo_orphans
  add column bucket_id text not null default 'journal-photos',
  drop constraint photo_orphans_pkey,
  add primary key (bucket_id, name);

drop function public.claim_orphan_photos(integer);
drop function private.photo_is_kept(text);

-- L'image à laquelle appartient un fichier existe-t-elle encore ? Un espace inconnu est gardé.
create function private.photo_is_kept(p_bucket text, p_name text)
returns boolean language plpgsql stable set search_path = '' as $$
declare
  v_owner text := split_part(p_name, '/', 1);
  v_id uuid;
begin
  if p_name ~ '^[0-9a-f-]{36}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(-s)?[.]jpg$' then
    v_id := left(split_part(p_name, '/', 2), 36)::uuid;
  end if;
  return case p_bucket
    when 'journal-photos' then exists (
      select 1 from public.journal_photos p where p.id = v_id and p.user_id::text = v_owner)
    when 'inspirations' then exists (
      select 1 from public.inspirations i
      where i.id = v_id and i.user_id::text = v_owner and i.quote is null)
    else true
  end;
end $$;
revoke execute on function private.photo_is_kept(text, text) from public, anon, authenticated;

-- Note les fichiers seuls et rend ceux à effacer. Le serveur les efface par l'API de stockage :
-- une suppression en SQL laisserait le fichier en place.
create function public.claim_orphan_photos(
  p_limit integer default 500, p_bucket text default 'journal-photos')
returns setof text language plpgsql security definer set search_path = '' as $$
begin
  -- Revenus avec leur image, ou déjà effacés : ils ne sont plus à suivre.
  delete from private.photo_orphans s
    where s.bucket_id = p_bucket
      and (private.photo_is_kept(p_bucket, s.name)
        or not exists (
          select 1 from storage.objects o where o.bucket_id = p_bucket and o.name = s.name
        ));
  insert into private.photo_orphans (bucket_id, name)
    select p_bucket, o.name from storage.objects o
    where o.bucket_id = p_bucket and not private.photo_is_kept(p_bucket, o.name)
    on conflict (bucket_id, name) do nothing;
  return query
    select s.name from private.photo_orphans s
    where s.bucket_id = p_bucket and s.seen_at < now() - interval '1 day'
    order by s.seen_at
    limit least(greatest(p_limit, 1), 1000);
end $$;

revoke execute on function public.claim_orphan_photos(integer, text)
  from public, anon, authenticated;
grant execute on function public.claim_orphan_photos(integer, text) to service_role;

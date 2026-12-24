-- M8.4 · Journal : photos dans un espace privé (D41).

-- 1. Espace de stockage privé --------------------------------------------------------
-- Aucune adresse publique. Le navigateur envoie du JPEG réduit, bien sous cette limite.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('journal-photos', 'journal-photos', false, 2097152, array['image/jpeg']);

-- Chemins : <compte>/<photo>.jpg, et <compte>/<photo>-s.jpg pour la vignette.
create policy journal_photos_read_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'journal-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy journal_photos_add_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'journal-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(-s)?[.]jpg$'
  );
-- Ni modification ni suppression : les fichiers sans photo sont retirés par le serveur (partie 3).

-- 2. Photos d'une page -----------------------------------------------------------------
alter table public.journal_entries
  add constraint journal_entries_id_user_key unique (id, user_id);

create table public.journal_photos (
  -- Choisi par l'écran : renvoyer la même photo ne la crée pas en double.
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_id uuid not null,
  width integer not null check (width between 1 and 4096),
  height integer not null check (height between 1 and 4096),
  created_at timestamptz not null default now(),
  -- La page appartient au même compte.
  constraint journal_photos_entry_fkey foreign key (entry_id, user_id)
    references public.journal_entries (id, user_id) on delete cascade
);
create index journal_photos_entry_idx on public.journal_photos (entry_id, created_at);
create index journal_photos_user_idx on public.journal_photos (user_id);

alter table public.journal_photos enable row level security;
create policy journal_photos_select_own on public.journal_photos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy journal_photos_insert_own on public.journal_photos
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy journal_photos_update_own on public.journal_photos
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy journal_photos_delete_own on public.journal_photos
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.journal_photos from anon, authenticated;
grant select, insert, update, delete on public.journal_photos to authenticated;

-- Au plus 6 photos par page et 1 000 par compte. Le verrou du profil sérialise les envois.
create function public.journal_photos_enforce_limit()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.profiles p where p.id = new.user_id for update;
  if (select count(*) from public.journal_photos p where p.entry_id = new.entry_id) >= 6 then
    raise exception 'too many photos on this page' using errcode = '54000', hint = 'page';
  end if;
  if (select count(*) from public.journal_photos p where p.user_id = new.user_id) >= 1000 then
    raise exception 'too many photos' using errcode = '54000', hint = 'account';
  end if;
  return new;
end $$;

create trigger journal_photos_enforce_limit
  before insert on public.journal_photos
  for each row execute function public.journal_photos_enforce_limit();

revoke execute on function public.journal_photos_enforce_limit() from public, anon, authenticated;

-- 3. Fichiers sans photo -----------------------------------------------------------------
-- Photo retirée, page ou compte supprimé, envoi interrompu : un seul nettoyage pour tous les cas.
-- Un fichier part un jour après avoir été vu seul, pour qu'une suppression puisse s'annuler.
create table private.photo_orphans (
  name text primary key,
  seen_at timestamptz not null default now()
);
alter table private.photo_orphans enable row level security;

-- La photo à laquelle appartient un fichier existe-t-elle encore ?
create function private.photo_is_kept(p_name text)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.journal_photos p
    where p.id = case
        when p_name ~ '^[0-9a-f-]{36}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(-s)?[.]jpg$'
        then left(split_part(p_name, '/', 2), 36)::uuid
      end
      and p.user_id::text = split_part(p_name, '/', 1)
  )
$$;
revoke execute on function private.photo_is_kept(text) from public, anon, authenticated;

-- Note les fichiers seuls et rend ceux à effacer. Le serveur les efface par l'API de stockage :
-- une suppression en SQL laisserait le fichier en place.
create function public.claim_orphan_photos(p_limit integer default 500)
returns setof text language plpgsql security definer set search_path = '' as $$
begin
  -- Revenus avec leur page, ou déjà effacés : ils ne sont plus à suivre.
  delete from private.photo_orphans s
    where private.photo_is_kept(s.name)
      or not exists (
        select 1 from storage.objects o where o.bucket_id = 'journal-photos' and o.name = s.name
      );
  insert into private.photo_orphans (name)
    select o.name from storage.objects o
    where o.bucket_id = 'journal-photos' and not private.photo_is_kept(o.name)
    on conflict (name) do nothing;
  return query
    select s.name from private.photo_orphans s
    where s.seen_at < now() - interval '1 day'
    order by s.seen_at
    limit least(greatest(p_limit, 1), 1000);
end $$;

revoke execute on function public.claim_orphan_photos(integer) from public, anon, authenticated;
grant execute on function public.claim_orphan_photos(integer) to service_role;

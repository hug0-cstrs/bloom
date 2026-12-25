-- Ouvrir le journal avec Face ID ou une empreinte (D45). Une ligne par appareil ajouté.
-- Seule la clé publique est gardée : le visage et l'empreinte ne quittent jamais l'appareil,
-- et rien de cette table ne permet d'ouvrir un journal.
create table public.journal_passkeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- base64url, comme le navigateur les échange.
  credential_id text not null check (credential_id ~ '^[A-Za-z0-9_-]+$' and length(credential_id) between 16 and 1400),
  public_key text not null check (public_key ~ '^[A-Za-z0-9_-]+$' and length(public_key) between 32 and 4000),
  -- Nombre d'usages annoncé par l'appareil. Reste à 0 quand il ne compte pas (iPhone).
  counter bigint not null default 0 check (counter between 0 and 4294967295),
  device text not null check (device in ('iphone', 'android', 'other')),
  created_at timestamptz not null default now(),
  unique (user_id, credential_id)
);

comment on table public.journal_passkeys is
  'Appareils qui ouvrent le journal par Face ID ou empreinte (WebAuthn).';

alter table public.journal_passkeys enable row level security;
create policy journal_passkeys_select_own on public.journal_passkeys
  for select to authenticated using ((select auth.uid()) = user_id);
create policy journal_passkeys_insert_own on public.journal_passkeys
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy journal_passkeys_update_own on public.journal_passkeys
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy journal_passkeys_delete_own on public.journal_passkeys
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Une clé ne se modifie pas : seul son compteur avance.
revoke all on public.journal_passkeys from anon, authenticated;
grant select, insert, delete on public.journal_passkeys to authenticated;
grant update (counter) on public.journal_passkeys to authenticated;

-- Au plus 10 appareils par compte. Le verrou du profil sérialise les ajouts.
create function public.journal_passkeys_enforce_limit()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.profiles p where p.id = new.user_id for update;
  if (select count(*) from public.journal_passkeys k where k.user_id = new.user_id) >= 10 then
    raise exception 'too many journal passkeys' using errcode = '54000';
  end if;
  return new;
end $$;

create trigger journal_passkeys_enforce_limit
  before insert on public.journal_passkeys
  for each row execute function public.journal_passkeys_enforce_limit();

revoke execute on function public.journal_passkeys_enforce_limit() from public, anon, authenticated;

-- M17.2 : le tirage du jour (D68). Une carte par compte et par journée locale, choisie au hasard
-- par la base : ni l'app ni la personne ne choisissent, ne recommencent ou ne tirent pour demain.
create table public.tarot_draws (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  draw_date  date not null,
  -- L'adresse de la fiche, « chapitre/fiche », comme dans grimoire_favorites.
  card       text not null check (card ~ '^tarot/[a-z-]{1,60}$'),
  created_at timestamptz not null default now(),
  constraint tarot_draws_draw_date_key unique (user_id, draw_date)
);
comment on table public.tarot_draws is 'Carte de tarot du jour, tirée par la base.';

-- Lecture seule, exception aux 4 policies habituelles : seule draw_tarot_card() écrit ici.
alter table public.tarot_draws enable row level security;
create policy tarot_draws_select_own on public.tarot_draws
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.tarot_draws from anon, authenticated;
grant select on public.tarot_draws to authenticated;

-- La carte du jour de la personne connectée : tirée au premier appel, la même ensuite.
-- Aucun paramètre : le compte vient de la session et la journée du fuseau du profil.
-- Une carte ne revient pas dans les sept jours qui suivent. Les noms sont ceux des fiches de
-- content/grimoire/tarot (un test les compare).
create function public.draw_tarot_card()
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user  uuid := auth.uid();
  v_today date;
  v_card  text;
begin
  select (now() at time zone p.timezone)::date into v_today
  from public.profiles p where p.id = v_user;
  if v_today is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  insert into public.tarot_draws (user_id, draw_date, card)
  select v_user, v_today, 'tarot/' || c.slug
  from unnest(array[
    'bateleur', 'papesse', 'imperatrice', 'empereur', 'pape', 'amoureux', 'chariot', 'justice',
    'hermite', 'roue-de-fortune', 'force', 'pendu', 'arcane-sans-nom', 'temperance', 'diable',
    'maison-dieu', 'etoile', 'lune', 'soleil', 'jugement', 'monde', 'mat'
  ]) as c (slug)
  where not exists (
    select 1 from public.tarot_draws d
    where d.user_id = v_user and d.draw_date >= v_today - 7 and d.card = 'tarot/' || c.slug
  )
  order by random()
  limit 1
  -- Deux appareils au même instant : le premier tirage gagne, les deux le reçoivent.
  on conflict (user_id, draw_date) do nothing;

  select d.card into strict v_card
  from public.tarot_draws d where d.user_id = v_user and d.draw_date = v_today;
  return v_card;
end $$;

revoke execute on function public.draw_tarot_card() from public, anon, service_role;
grant execute on function public.draw_tarot_card() to authenticated;

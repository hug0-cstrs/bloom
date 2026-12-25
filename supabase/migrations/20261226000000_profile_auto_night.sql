-- Nuit automatique (D49) : Nuit étoilée de 21 h à 6 h, dans le fuseau du profil. Désactivée tant
-- que la personne ne la choisit pas ; `theme` reste alors le thème de la journée.
alter table public.profiles
  add column auto_night boolean not null default false;

comment on column public.profiles.auto_night is
  'Nuit étoilée de 21 h à 6 h, heure locale ; theme est le thème du reste de la journée.';

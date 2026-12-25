-- Verrou du journal (D44) : désactivé tant que la personne ne le choisit pas.
-- Le réglage suit le compte sur tous ses appareils. L'ouverture, elle, vit dans un cookie
-- signé de l'appareil : la base n'en garde aucune trace.
alter table public.profiles
  add column journal_lock boolean not null default false;

comment on column public.profiles.journal_lock is
  'Le journal demande le mot de passe du compte avant de s''ouvrir.';

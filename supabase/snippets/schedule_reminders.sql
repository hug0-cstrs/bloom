-- =============================================================================
-- À exécuter UNE FOIS dans le SQL Editor du projet Supabase hébergé,
-- après le premier déploiement de l'app (remplace les 2 valeurs).
-- Appelle /api/reminders/dispatch chaque minute.
-- =============================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://TON-DOMAINE.vercel.app', 'bloom_app_url');
select vault.create_secret('VALEUR_DE_CRON_SECRET', 'bloom_cron_secret');

select cron.schedule(
  'bloom-dispatch-reminders',
  '* * * * *',
  $$
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'bloom_app_url')
               || '/api/reminders/dispatch',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'bloom_cron_secret')
    ),
    body    := '{}'::jsonb
  );
  $$
);

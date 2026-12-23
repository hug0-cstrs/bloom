-- M7.2 : savoir que les rappels partent encore (D37).
--
-- `/api/reminders/dispatch` note son passage à chaque appel de pg_cron (chaque minute).
-- `/api/reminders/health` lit l'âge du dernier passage ; un workflow GitHub l'interroge
-- toutes les heures et échoue au-delà de 10 minutes, ce qui envoie un e-mail.
-- Les deux fonctions ne sont exécutables qu'avec la clé secrète (tâches système).

create table private.heartbeats (
  name    text        primary key check (name ~ '^[a-z-]{1,32}$'),
  beat_at timestamptz not null default now()
);

alter table private.heartbeats enable row level security;
revoke all on private.heartbeats from public, anon, authenticated, service_role;

create function public.record_heartbeat(p_name text)
returns void
language sql volatile security definer set search_path = '' as $$
  insert into private.heartbeats (name) values (p_name)
  on conflict (name) do update set beat_at = now();
$$;

-- Null si aucun passage n'a jamais été noté.
create function public.heartbeat_age_seconds(p_name text)
returns integer
language sql stable security definer set search_path = '' as $$
  select extract(epoch from now() - beat_at)::integer from private.heartbeats where name = p_name;
$$;

revoke all on function public.record_heartbeat(text) from public, anon, authenticated;
revoke all on function public.heartbeat_age_seconds(text) from public, anon, authenticated;
grant execute on function public.record_heartbeat(text) to service_role;
grant execute on function public.heartbeat_age_seconds(text) to service_role;

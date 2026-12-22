-- M7.2 : limites d'essais communes à toutes les instances du serveur (D22, D37).
--
-- Les compteurs étaient en mémoire : propres à chaque instance, remis à zéro à chaque
-- déploiement. Ils vivent maintenant en base, sur une fenêtre glissante de 15 minutes.
--
-- La clé est une empreinte HMAC calculée par le serveur (`src/lib/rate-limit.ts`) avec
-- un secret qu'il est seul à connaître : la table ne contient ni adresse e-mail ni IP,
-- et personne ne peut viser le compteur d'une autre personne en appelant la fonction
-- directement. La fonction est appelée avec la clé publique (anon ou session) : la clé
-- secrète ne sert pas dans les parcours de l'utilisatrice.
--
-- Inondation de fausses clés : la table est plafonnée. Au-delà du plafond, la fonction
-- laisse passer sans rien écrire : ce frein s'efface, les limites de Supabase Auth
-- restent. Les lignes expirées sont purgées au fil des appels.

create table private.rate_limits (
  key_hash     text        not null check (key_hash ~ '^[0-9a-f]{64}$'),
  attempted_at timestamptz not null default now()
);

create index rate_limits_key_time on private.rate_limits (key_hash, attempted_at);
create index rate_limits_time on private.rate_limits (attempted_at);

-- Jamais exposée par l'API (schéma privé) ; RLS par principe, sans policy.
alter table private.rate_limits enable row level security;

create function public.allow_attempt(p_key text, p_max integer)
returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_window constant interval := interval '15 minutes';
  v_cap    constant integer  := 50000;
  v_recent integer;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid rate limit key' using errcode = '22023';
  end if;
  if p_max is null or p_max < 1 or p_max > 100 then
    raise exception 'invalid rate limit maximum' using errcode = '22023';
  end if;

  -- Deux essais simultanés sur la même clé ne passent pas tous les deux.
  perform pg_advisory_xact_lock(hashtextextended(p_key, 0));

  -- Purge au fil de l'eau : environ un appel sur cinquante.
  if random() < 0.02 then
    delete from private.rate_limits where attempted_at < now() - v_window;
  end if;

  select count(*) into v_recent
  from private.rate_limits
  where key_hash = p_key and attempted_at > now() - v_window;

  if v_recent >= p_max then
    return false;
  end if;

  if (select count(*) from (select 1 from private.rate_limits limit v_cap) capped) >= v_cap then
    return true;
  end if;

  insert into private.rate_limits (key_hash) values (p_key);
  return true;
end;
$$;

revoke all on function public.allow_attempt(text, integer) from public;
grant execute on function public.allow_attempt(text, integer) to anon, authenticated;

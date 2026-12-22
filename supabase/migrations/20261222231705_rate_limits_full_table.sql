-- M7.2 : table des limites pleine, le serveur garde un frein (D37, revue de sécurité).
--
-- Avant : table pleine, `allow_attempt` laissait tout passer. Une inondation de fausses
-- clés aurait donc suffi à lever la limite pour tout le monde.
-- Maintenant : les lignes expirées sont purgées d'abord ; si la table reste pleine, la
-- fonction répond `null` (« je ne sais pas ») et le serveur applique son frein en
-- mémoire (`src/lib/rate-limit.ts`). Rien n'est écrit tant que la table est pleine.

create or replace function public.allow_attempt(p_key text, p_max integer)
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
    delete from private.rate_limits where attempted_at < now() - v_window;
    if (select count(*) from (select 1 from private.rate_limits limit v_cap) capped) >= v_cap then
      return null;
    end if;
  end if;

  insert into private.rate_limits (key_hash) values (p_key);
  return true;
end;
$$;

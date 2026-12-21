-- M5.2 : un appareil passe au compte connecté, et les envois ratés sont suivis (D31).
--
-- - save_push_subscription : enregistre l'abonnement de l'appareil pour le compte connecté.
--   `endpoint` est unique : sur un appareil partagé, la ligne d'un autre compte lui est
--   transférée (posséder l'endpoint et ses clés, c'est posséder l'appareil). Sans cette
--   fonction, l'upsert échouait sous la RLS et les rappels partaient vers l'ancien compte.
-- - failure_count / last_success_at : un appareil qui échoue 20 fois d'affilée et n'a rien
--   reçu depuis 7 jours est retiré par record_push_results (serveur seulement).
-- - Au plus 10 appareils par compte : les plus anciens laissent la place.

alter table public.push_subscriptions
  add column failure_count integer not null default 0 check (failure_count >= 0),
  add column last_success_at timestamptz;

create function public.save_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  insert into public.push_subscriptions as s (user_id, endpoint, p256dh, auth, user_agent)
  values (uid, p_endpoint, p_p256dh, p_auth, p_user_agent)
  on conflict (endpoint) do update set
    user_id = excluded.user_id,
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    user_agent = excluded.user_agent,
    failure_count = 0,
    -- Un appareil transféré repart de zéro : rien ne dit qu'il a reçu quoi que ce soit pour ce compte.
    last_success_at = case when s.user_id = excluded.user_id then s.last_success_at end,
    created_at = case when s.user_id = excluded.user_id then s.created_at else now() end;

  delete from public.push_subscriptions
  where user_id = uid
    and id not in (
      select id from public.push_subscriptions
      where user_id = uid
      order by created_at desc, id
      limit 10
    );
end $$;

revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- Bilan d'un passage d'envoi : succès remis à zéro, échecs comptés, appareils morts retirés.
create function public.record_push_results(p_succeeded uuid[], p_failed uuid[])
returns integer language plpgsql security definer set search_path = '' as $$
declare
  removed integer;
begin
  update public.push_subscriptions
  set failure_count = 0, last_success_at = now()
  where id = any (p_succeeded);

  update public.push_subscriptions
  set failure_count = failure_count + 1
  where id = any (p_failed);

  delete from public.push_subscriptions
  where id = any (p_failed)
    and failure_count >= 20
    and coalesce(last_success_at, created_at) < now() - interval '7 days';
  get diagnostics removed = row_count;
  return removed;
end $$;

revoke execute on function public.record_push_results(uuid[], uuid[]) from public, anon, authenticated;
grant execute on function public.record_push_results(uuid[], uuid[]) to service_role;

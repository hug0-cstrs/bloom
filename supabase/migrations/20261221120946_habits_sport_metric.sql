-- M4.2 · Mon suivi : l'habitude qui alimente la carte Sport (D29).

-- 1. Nouveau marqueur -------------------------------------------------------------
-- Comme l'hydratation : au plus une habitude « sport » active par compte (index
-- unique habits_user_metric_key, déjà en place pour toutes les valeurs).
alter table public.habits drop constraint habits_metric_check;
alter table public.habits add constraint habits_metric_check check (metric in ('water', 'sport'));

-- 2. Comptes existants ------------------------------------------------------------
-- L'habitude Sport créée par les modèles de départ (nom et icône intacts) devient
-- celle de la carte, une par compte, si aucune n'est déjà marquée.
update public.habits h
set metric = 'sport'
where h.id in (
  select distinct on (c.user_id) c.id
  from public.habits c
  where c.name = 'Sport' and c.icon = 'dumbbell' and c.metric is null and c.archived_at is null
    and not exists (
      select 1 from public.habits m
      where m.user_id = c.user_id and m.metric = 'sport' and m.archived_at is null
    )
  order by c.user_id, c.position, c.created_at
);

-- 3. Modèles de départ ------------------------------------------------------------
-- Identique à la version précédente, sauf le marqueur de l'habitude Sport.
create or replace function public.seed_defaults()
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  v_user    uuid := (select auth.uid());
  v_id      uuid;
  v_routine record;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = 'insufficient_privilege';
  end if;

  -- Le verrou du profil sérialise deux appels simultanés : un seul crée les modèles.
  perform 1 from public.profiles p
  where p.id = v_user and p.defaults_seeded_at is null
  for update;
  if not found then
    return false;
  end if;

  update public.profiles p set defaults_seeded_at = now() where p.id = v_user;

  if exists (select 1 from public.routines r where r.user_id = v_user)
     or exists (select 1 from public.habits h where h.user_id = v_user) then
    return false;
  end if;

  for v_routine in
    select * from (values
      (0, 'Matin', 'matin', 'sun', '{}'::smallint[], $j$[
        {"title": "Verre d'eau"},
        {"title": "Étirements", "duration_minutes": 5},
        {"title": "Nettoyant visage"},
        {"title": "Sérum"},
        {"title": "Crème + SPF"},
        {"title": "Intention du jour"}
      ]$j$::jsonb),
      (1, 'Soir', 'soir', 'moon', '{}', $j$[
        {"title": "Démaquillage"},
        {"title": "Nettoyant"},
        {"title": "Sérum"},
        {"title": "Crème de nuit"},
        {"title": "Lecture", "duration_minutes": 15},
        {"title": "Gratitude"}
      ]$j$),
      (2, 'Sport', 'sport', 'dumbbell', '{}', $j$[
        {"title": "Échauffement", "duration_minutes": 10},
        {"title": "Séance"},
        {"title": "Étirements", "duration_minutes": 10},
        {"title": "Protéines / collation"},
        {"title": "Note de ressenti"}
      ]$j$),
      (3, 'Skincare', 'skincare', 'sparkles', '{}', $j$[
        {"title": "Double nettoyage"},
        {"title": "Gommage (hebdo)"},
        {"title": "Masque"},
        {"title": "Sérum"},
        {"title": "Hydratant"}
      ]$j$),
      (4, 'Sunday Reset', 'sunday_reset', 'house', '{7}', $j$[
        {"title": "Bilan de la semaine"},
        {"title": "Changer les draps"},
        {"title": "Ménage express"},
        {"title": "Préparer les repas"},
        {"title": "Planifier la semaine"},
        {"title": "Intentions"}
      ]$j$)
    ) as t (position, name, moment, icon, days, steps)
  loop
    insert into public.routines (name, moment, icon, days_of_week, position)
    values (v_routine.name, v_routine.moment, v_routine.icon, v_routine.days, v_routine.position)
    returning id into v_id;

    insert into public.routine_steps (routine_id, title, duration_minutes, position)
    select v_id, s.title, s.duration_minutes, (o.n - 1)::integer
    from jsonb_array_elements(v_routine.steps) with ordinality as o (step, n)
    cross join lateral jsonb_to_record(o.step) as s (title text, duration_minutes smallint);
  end loop;

  insert into public.habits (name, icon, color, target_per_day, unit, metric, days_of_week, position) values
    ('Hydratation', 'glass-water', 'sky', 8, 'verres', 'water', '{}', 0),
    ('Lecture', 'book-open', 'lavender', 10, 'min', null, '{}', 1),
    ('Méditation', 'sparkles', 'orchid', 1, null, null, '{}', 2),
    ('Sport', 'dumbbell', 'gold', 1, null, 'sport', '{1,3,5}', 3);

  return true;
end;
$$;

revoke execute on function public.seed_defaults() from public, anon;
grant execute on function public.seed_defaults() to authenticated;

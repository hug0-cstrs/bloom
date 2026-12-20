-- Routines : enregistrement en une fois, et modèles de départ créés une seule fois.

-- Retient que les modèles ont été proposés : un compte qui a tout supprimé ne les revoit pas.
alter table public.profiles add column defaults_seeded_at timestamptz;

-- Enregistre une routine et toutes ses étapes, en une fois : tout ou rien.
-- `security invoker` : la RLS s'applique, seules les routines du compte connecté sont touchées.
-- Les étapes sont remplacées en bloc, dans l'ordre reçu : rien ne pointe vers elles,
-- et la progression du jour ne compte que le nombre d'étapes faites.
-- Sans `p_id`, la routine est créée ; sans heure, elle n'en a pas.
create function public.save_routine(
  p_name           text,
  p_moment         text,
  p_days           smallint[],
  p_steps          jsonb,
  p_id             uuid default null,
  p_scheduled_time time default null
)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_id   uuid := p_id;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_steps) is distinct from 'array' or jsonb_array_length(p_steps) not between 1 and 50 then
    raise exception 'a routine has 1 to 50 steps' using errcode = 'check_violation';
  end if;

  if v_id is null then
    if (select count(*) from public.routines r where r.user_id = v_user) >= 50 then
      raise exception 'too many routines' using errcode = 'program_limit_exceeded';
    end if;
    insert into public.routines (name, moment, scheduled_time, days_of_week, position)
    values (
      p_name, p_moment, p_scheduled_time, coalesce(p_days, '{}'),
      coalesce((select max(r.position) + 1 from public.routines r where r.user_id = v_user), 0)
    )
    returning id into v_id;
  else
    update public.routines r
    set name = p_name, moment = p_moment, scheduled_time = p_scheduled_time,
        days_of_week = coalesce(p_days, '{}')
    where r.id = v_id and r.user_id = v_user;
    -- Routine supprimée entre-temps ou d'un autre compte : rien n'est enregistré.
    if not found then
      raise exception 'unknown routine' using errcode = 'no_data_found';
    end if;
    delete from public.routine_steps s where s.routine_id = v_id and s.user_id = v_user;
  end if;

  insert into public.routine_steps (routine_id, title, description, duration_minutes, position)
  select v_id, s.title, s.description, s.duration_minutes, (o.n - 1)::integer
  from jsonb_array_elements(p_steps) with ordinality as o (step, n)
  cross join lateral jsonb_to_record(o.step) as s (title text, description text, duration_minutes smallint);

  return v_id;
end;
$$;

revoke execute on function public.save_routine(text, text, smallint[], jsonb, uuid, time) from public, anon;
grant execute on function public.save_routine(text, text, smallint[], jsonb, uuid, time) to authenticated;

-- Crée les routines et habitudes de départ (docs/CONTENT.md § 5), une seule fois par compte.
-- Un compte qui a déjà des routines ou des habitudes garde les siennes, sans ajout.
-- Rend `true` si les modèles viennent d'être créés.
create function public.seed_defaults()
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
    ('Sport', 'dumbbell', 'gold', 1, null, null, '{1,3,5}', 3);

  return true;
end;
$$;

revoke execute on function public.seed_defaults() from public, anon;
grant execute on function public.seed_defaults() to authenticated;

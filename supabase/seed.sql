-- =============================================================================
-- Données de démonstration, en LOCAL uniquement (pnpm db:reset).
-- Connexion : laethitia@bloom.local / Bloom-local-2026
-- =============================================================================
do $$
declare
  uid       constant uuid := '00000000-0000-4000-8000-000000000001';
  today     constant date := (now() at time zone 'Europe/Paris')::date;
  code      text := private.create_invitation('Démo locale');
  water     uuid;
  reading   uuid;
  meditate  uuid;
  sport     uuid;
  morning   uuid;
  evening   uuid;
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
    'laethitia@bloom.local', extensions.crypt('Bloom-local-2026', extensions.gen_salt('bf')), now(),
    '{"provider": "email", "providers": ["email"]}',
    jsonb_build_object('display_name', 'Laëthitia', 'invitation_code', code),
    now(), now(), '', '', '', ''
  );
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    uid::text, uid,
    jsonb_build_object('sub', uid::text, 'email', 'laethitia@bloom.local', 'email_verified', true),
    'email', now(), now(), now()
  );

  insert into public.tasks (user_id, title, due_date, due_time, is_priority, position) values
    (uid, 'Appeler le dentiste', today, '10:30', true, 0),
    (uid, 'Finir le dossier', today, null, true, 1),
    (uid, 'Acheter des fleurs', today, '18:00', true, 2);

  insert into public.habits (user_id, name, icon, color, target_per_day, unit, metric, position)
  values (uid, 'Hydratation', 'glass-water', 'sky', 8, 'verres', 'water', 0) returning id into water;
  insert into public.habits (user_id, name, icon, color, target_per_day, unit, position)
  values (uid, 'Lecture', 'book-open', 'lavender', 10, 'min', 1) returning id into reading;
  insert into public.habits (user_id, name, icon, color, position)
  values (uid, 'Méditation', 'sparkles', 'orchid', 2) returning id into meditate;
  insert into public.habits (user_id, name, icon, color, metric, days_of_week, position)
  values (uid, 'Sport', 'dumbbell', 'gold', 'sport', '{1,3,5}', 3) returning id into sport;

  -- Six jours passés variés, et aujourd'hui commencé
  insert into public.habit_logs (user_id, habit_id, log_date, value)
  select uid, water, today - d, (array[4, 8, 7, 8, 5, 9, 6])[d + 1] from generate_series(0, 6) d
  union all
  select uid, reading, today - d, (array[0, 15, 10, 0, 20, 10, 10])[d + 1] from generate_series(1, 6) d
  union all
  select uid, meditate, today - d, 1 from generate_series(1, 6) d where d <> 4
  union all
  select uid, sport, today - d, 1 from generate_series(1, 6) d
  where extract(isodow from today - d) in (1, 3, 5);

  insert into public.routines (user_id, name, moment, icon, scheduled_time, position)
  values (uid, 'Matin doux', 'matin', 'sun', '07:30', 0) returning id into morning;
  insert into public.routines (user_id, name, moment, icon, scheduled_time, position)
  values (uid, 'Rituel du soir', 'soir', 'moon', '21:30', 1) returning id into evening;

  insert into public.routine_steps (user_id, routine_id, title, duration_minutes, position) values
    (uid, morning, 'Verre d''eau', null, 0),
    (uid, morning, 'Étirements', 5, 1),
    (uid, morning, 'Nettoyant visage', null, 2),
    (uid, morning, 'Sérum', null, 3),
    (uid, morning, 'Crème + SPF', null, 4),
    (uid, morning, 'Intention du jour', null, 5),
    (uid, evening, 'Démaquillage', null, 0),
    (uid, evening, 'Nettoyant', null, 1),
    (uid, evening, 'Sérum', null, 2),
    (uid, evening, 'Crème de nuit', null, 3),
    (uid, evening, 'Lecture', 15, 4),
    (uid, evening, 'Gratitude', null, 5);

  insert into public.routine_completions (user_id, routine_id, completed_on, steps_done)
  select uid, morning, today - d, 6 from generate_series(1, 5) d
  union all
  select uid, evening, today - d, 4 + d % 3 from generate_series(1, 6) d;

  insert into public.daily_checkins (user_id, checkin_date, mood, energy, sleep_minutes)
  select uid, today - d,
    (array['soleil', 'eclaircie', 'pluie', 'nuageux', 'arc_en_ciel', 'orage', 'soleil'])[d + 1],
    (array[4, 3, 2, 3, 5, 2, 4])[d + 1],
    (array[450, 420, 375, 400, 495, 350, 465])[d + 1]
  from generate_series(0, 6) d;
end $$;

-- MonCoach : schéma complet + règles de sécurité (RLS).
-- À exécuter une seule fois dans Supabase > SQL Editor.

create schema if not exists private;

-- ───────────── Tables ─────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('coach', 'eleve')),
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  email text not null,
  active boolean not null default true,
  -- null = pas encore répondu, true = accepté, false = refusé
  health_consent boolean,
  health_consent_at timestamptz,
  created_at timestamptz not null default now()
);
-- Un seul coach par plateforme.
create unique index profiles_un_seul_coach on public.profiles (role) where role = 'coach';

create table public.student_details (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  objective text not null default '',
  level text not null default '',
  injuries text not null default '',
  updated_at timestamptz not null default now()
);

-- Table séparée : l'élève n'y a aucun accès.
create table public.coach_notes (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  body text not null default '',
  updated_at timestamptz not null default now()
);

-- Liens d'invitation / nouveau mot de passe. Seule l'empreinte du lien est stockée.
create table public.access_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  muscle text not null default '',
  instructions text not null default '',
  video_url text not null default '' check (video_url = '' or video_url ~* '^https?://'),
  created_at timestamptz not null default now()
);

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 160),
  description text not null default '',
  -- null = modèle ; sinon programme personnel de l'élève
  student_id uuid references public.profiles (id) on delete cascade,
  -- lundi de la première semaine
  start_date date check (start_date is null or extract(isodow from start_date) = 1),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((student_id is null) = (start_date is null))
);
create index on public.programs (student_id);

create table public.program_weeks (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs (id) on delete cascade,
  position int not null check (position >= 1),
  note text not null default ''
);
create index on public.program_weeks (program_id);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.program_weeks (id) on delete cascade,
  title text not null default 'Séance',
  day smallint not null default 1 check (day between 1 and 7), -- 1 = lundi
  notes text not null default '',
  position int not null default 1
);
create index on public.workouts (week_id);

create table public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  position int not null default 1,
  sets int not null default 3 check (sets between 1 and 20),
  reps text not null default '',
  load text not null default '',
  rpe text not null default '',
  rest_seconds int not null default 90 check (rest_seconds between 0 and 1800),
  tempo text not null default '',
  comment text not null default ''
);
create index on public.workout_exercises (workout_id);
create index on public.workout_exercises (exercise_id);

-- L'historique survit à la modification ou suppression du programme (noms recopiés).
create table public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  workout_id uuid references public.workouts (id) on delete set null,
  workout_title text not null default '',
  performed_on date not null,
  finished_at timestamptz,
  feeling smallint check (feeling between 1 and 5),
  comment text not null default '' check (length(comment) <= 4000),
  updated_at timestamptz not null default now(),
  unique (workout_id, student_id)
);
create index on public.workout_logs (student_id, performed_on);

create table public.set_logs (
  id uuid primary key default gen_random_uuid(),
  log_id uuid not null references public.workout_logs (id) on delete cascade,
  workout_exercise_id uuid references public.workout_exercises (id) on delete set null,
  exercise_id uuid references public.exercises (id) on delete set null,
  exercise_name text not null default '',
  set_number int not null check (set_number between 1 and 20),
  reps int check (reps between 0 and 1000),
  load_kg numeric(6, 2) check (load_kg between 0 and 2000),
  done boolean not null default false,
  unique (log_id, workout_exercise_id, set_number)
);
create index on public.set_logs (workout_exercise_id);
create index on public.set_logs (exercise_id);

create table public.body_weights (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  measured_on date not null,
  kg numeric(5, 2) not null check (kg between 20 and 400),
  unique (student_id, measured_on)
);

-- Tout ce que le coach personnalise depuis la plateforme.
create table public.app_settings (
  id int primary key default 1 check (id = 1),
  app_name text not null default 'MonCoach' check (length(trim(app_name)) between 1 and 40),
  tagline text not null default 'Ton programme, tes séances, tes progrès.',
  accent text not null default '#ff7a1a' check (accent ~ '^#[0-9a-fA-F]{6}$'),
  theme text not null default 'sombre' check (theme in ('sombre', 'clair')),
  logo_png text check (logo_png is null or length(logo_png) < 900000), -- PNG en base64
  welcome_message text not null default 'Prêt à t''entraîner ?',
  rest_day_message text not null default 'Pas de séance prévue aujourd''hui. Récupère bien !',
  finish_message text not null default 'Bien joué, séance terminée !',
  contact_url text not null default ''
    check (contact_url = '' or contact_url ~* '^(https?://|mailto:|tel:)'),
  timezone text not null default 'Europe/Paris',
  show_progress boolean not null default true,
  show_body_weight boolean not null default true,
  show_rpe boolean not null default true,
  show_tempo boolean not null default true,
  privacy_text text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1);

-- ───────────── Fonctions d'autorisation ─────────────

create function private.is_coach() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = (select auth.uid()) and role = 'coach' and active);
$$;

create function private.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = (select auth.uid()) and active);
$$;

create function private.has_health_consent() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = (select auth.uid()) and active and health_consent);
$$;

create function private.my_program(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.programs
    where id = p and student_id = (select auth.uid())) and private.is_member();
$$;

create function private.my_week(w uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.program_weeks where id = w and private.my_program(program_id));
$$;

create function private.my_workout(w uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workouts where id = w and private.my_week(week_id));
$$;

create function private.my_workout_exercise(e uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workout_exercises where id = e and private.my_workout(workout_id));
$$;

create function private.my_log(l uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workout_logs
    where id = l and student_id = (select auth.uid())) and private.is_member();
$$;

-- ───────────── RLS ─────────────

alter table public.profiles enable row level security;
alter table public.student_details enable row level security;
alter table public.coach_notes enable row level security;
alter table public.access_links enable row level security;
alter table public.exercises enable row level security;
alter table public.programs enable row level security;
alter table public.program_weeks enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_logs enable row level security;
alter table public.set_logs enable row level security;
alter table public.body_weights enable row level security;
alter table public.app_settings enable row level security;

-- Coach : accès complet. (access_links : aucune règle = serveur uniquement.)
create policy coach on public.profiles for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy coach on public.student_details for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy coach on public.coach_notes for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy coach on public.exercises for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy coach on public.programs for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy coach on public.program_weeks for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy coach on public.workouts for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy coach on public.workout_exercises for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy coach on public.workout_logs for select to authenticated using ((select private.is_coach()));
create policy coach on public.set_logs for select to authenticated using ((select private.is_coach()));
create policy coach on public.body_weights for select to authenticated using ((select private.is_coach()));
create policy coach on public.app_settings for update to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));

-- Élève : uniquement ses propres lignes.
-- (Son profil reste lisible même désactivé, pour afficher « accès suspendu ».)
create policy eleve_lit on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy eleve_lit on public.student_details for select to authenticated using (student_id = (select auth.uid()) and (select private.is_member()));
create policy membre_lit on public.exercises for select to authenticated using ((select private.is_member()));
create policy eleve_lit on public.programs for select to authenticated using (student_id = (select auth.uid()) and (select private.is_member()));
create policy eleve_lit on public.program_weeks for select to authenticated using (private.my_program(program_id));
create policy eleve_lit on public.workouts for select to authenticated using (private.my_week(week_id));
create policy eleve_lit on public.workout_exercises for select to authenticated using (private.my_workout(workout_id));

create policy eleve_lit on public.workout_logs for select to authenticated using (student_id = (select auth.uid()) and (select private.is_member()));
create policy eleve_ajoute on public.workout_logs for insert to authenticated with check (student_id = (select auth.uid()) and private.my_workout(workout_id));
create policy eleve_modifie on public.workout_logs for update to authenticated
  using (student_id = (select auth.uid()) and (select private.is_member()))
  with check (student_id = (select auth.uid()) and private.my_workout(workout_id));

create policy eleve_lit on public.set_logs for select to authenticated using (private.my_log(log_id));
create policy eleve_ajoute on public.set_logs for insert to authenticated with check (private.my_log(log_id) and private.my_workout_exercise(workout_exercise_id));
create policy eleve_modifie on public.set_logs for update to authenticated using (private.my_log(log_id)) with check (private.my_log(log_id) and private.my_workout_exercise(workout_exercise_id));

create policy eleve_lit on public.body_weights for select to authenticated using (student_id = (select auth.uid()) and (select private.is_member()));
create policy eleve_ajoute on public.body_weights for insert to authenticated with check (student_id = (select auth.uid()) and (select private.has_health_consent()));
create policy eleve_modifie on public.body_weights for update to authenticated using (student_id = (select auth.uid()) and (select private.has_health_consent())) with check (student_id = (select auth.uid()));
create policy eleve_supprime on public.body_weights for delete to authenticated using (student_id = (select auth.uid()) and (select private.is_member()));

-- Nom, couleurs, logo : visibles dès l'écran de connexion.
create policy public_lit on public.app_settings for select to anon, authenticated using (true);

-- ───────────── Opérations groupées ─────────────

-- Enregistre un programme entier en une fois. Les identifiants sont conservés,
-- donc les séances déjà faites restent rattachées.
create function public.save_program(p jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  pid uuid := (p ->> 'id')::uuid;
  w jsonb; s jsonb; e jsonb; wi int := 0; si int; ei int;
begin
  if not private.is_coach() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  update public.programs set title = p ->> 'title', description = coalesce(p ->> 'description', ''),
    start_date = case when student_id is null then null else (p ->> 'start_date')::date end,
    updated_at = now() where id = pid;
  if not found then raise exception 'Programme introuvable'; end if;

  for w in select value from jsonb_array_elements(p -> 'weeks') loop
    wi := wi + 1; si := 0;
    insert into public.program_weeks (id, program_id, position, note)
      values ((w ->> 'id')::uuid, pid, wi, coalesce(w ->> 'note', ''))
      on conflict (id) do update set position = excluded.position, note = excluded.note
      where program_weeks.program_id = excluded.program_id;
    if not found then raise exception 'Semaine invalide'; end if;
    for s in select value from jsonb_array_elements(w -> 'workouts') loop
      si := si + 1; ei := 0;
      insert into public.workouts (id, week_id, title, day, notes, position)
        values ((s ->> 'id')::uuid, (w ->> 'id')::uuid, coalesce(nullif(trim(s ->> 'title'), ''), 'Séance'),
                (s ->> 'day')::smallint, coalesce(s ->> 'notes', ''), si)
        on conflict (id) do update set week_id = excluded.week_id, title = excluded.title,
          day = excluded.day, notes = excluded.notes, position = excluded.position
        where workouts.week_id in (select id from public.program_weeks where program_id = pid);
      if not found then raise exception 'Séance invalide'; end if;
      for e in select value from jsonb_array_elements(s -> 'exercises') loop
        ei := ei + 1;
        insert into public.workout_exercises
          (id, workout_id, exercise_id, position, sets, reps, load, rpe, rest_seconds, tempo, comment)
          values ((e ->> 'id')::uuid, (s ->> 'id')::uuid, (e ->> 'exercise_id')::uuid, ei,
            (e ->> 'sets')::int, coalesce(e ->> 'reps', ''), coalesce(e ->> 'load', ''),
            coalesce(e ->> 'rpe', ''), (e ->> 'rest_seconds')::int, coalesce(e ->> 'tempo', ''),
            coalesce(e ->> 'comment', ''))
          on conflict (id) do update set workout_id = excluded.workout_id, exercise_id = excluded.exercise_id,
            position = excluded.position, sets = excluded.sets, reps = excluded.reps, load = excluded.load,
            rpe = excluded.rpe, rest_seconds = excluded.rest_seconds, tempo = excluded.tempo, comment = excluded.comment
          where workout_exercises.workout_id in (select wo.id from public.workouts wo
            join public.program_weeks pw on pw.id = wo.week_id where pw.program_id = pid);
        if not found then raise exception 'Exercice invalide'; end if;
      end loop;
    end loop;
  end loop;

  delete from public.workout_exercises x using public.workouts wo, public.program_weeks pw
    where x.workout_id = wo.id and wo.week_id = pw.id and pw.program_id = pid
      and x.id not in (select (je ->> 'id')::uuid from jsonb_array_elements(p -> 'weeks') jw,
        jsonb_array_elements(jw -> 'workouts') js, jsonb_array_elements(js -> 'exercises') je);
  delete from public.workouts wo using public.program_weeks pw
    where wo.week_id = pw.id and pw.program_id = pid
      and wo.id not in (select (js ->> 'id')::uuid from jsonb_array_elements(p -> 'weeks') jw,
        jsonb_array_elements(jw -> 'workouts') js);
  delete from public.program_weeks where program_id = pid
    and id not in (select (jw ->> 'id')::uuid from jsonb_array_elements(p -> 'weeks') jw);
end $$;

-- Copie complète : duplication, modèle (p_student null) ou assignation à un élève.
create function public.copy_program(p_source uuid, p_title text, p_student uuid, p_start date, p_archive_current boolean default false)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare new_id uuid; w record; s record; nw uuid; ns uuid;
begin
  if not private.is_coach() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  if p_student is not null and not exists (select 1 from public.profiles where id = p_student and role = 'eleve') then
    raise exception 'Élève introuvable';
  end if;
  if p_archive_current and p_student is not null then
    update public.programs set archived = true where student_id = p_student and not archived;
  end if;
  insert into public.programs (title, description, student_id, start_date)
    select p_title, description, p_student, p_start from public.programs where id = p_source
    returning id into new_id;
  if new_id is null then raise exception 'Programme introuvable'; end if;
  for w in select * from public.program_weeks where program_id = p_source loop
    insert into public.program_weeks (program_id, position, note) values (new_id, w.position, w.note) returning id into nw;
    for s in select * from public.workouts where week_id = w.id loop
      insert into public.workouts (week_id, title, day, notes, position)
        values (nw, s.title, s.day, s.notes, s.position) returning id into ns;
      insert into public.workout_exercises (workout_id, exercise_id, position, sets, reps, load, rpe, rest_seconds, tempo, comment)
        select ns, exercise_id, position, sets, reps, load, rpe, rest_seconds, tempo, comment
        from public.workout_exercises where workout_id = s.id;
    end loop;
  end loop;
  return new_id;
end $$;

-- Enregistrement d'une séance par l'élève (appelé après chaque série).
create function public.save_workout_log(p_workout uuid, p_date date, p_finished boolean, p_feeling int, p_comment text, p_sets jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare lid uuid;
begin
  insert into public.workout_logs (student_id, workout_id, workout_title, performed_on, finished_at, feeling, comment)
    select (select auth.uid()), w.id, w.title, p_date, case when p_finished then now() end, p_feeling, coalesce(p_comment, '')
    from public.workouts w where w.id = p_workout
  on conflict (workout_id, student_id) do update set
    workout_title = excluded.workout_title,
    finished_at = coalesce(workout_logs.finished_at, excluded.finished_at),
    feeling = excluded.feeling, comment = excluded.comment, updated_at = now()
  returning id into lid;
  if lid is null then raise exception 'Séance introuvable' using errcode = '42501'; end if;

  insert into public.set_logs (log_id, workout_exercise_id, exercise_id, exercise_name, set_number, reps, load_kg, done)
    select lid, we.id, x.id, x.name, (j ->> 'n')::int, (j ->> 'reps')::int, (j ->> 'kg')::numeric, (j ->> 'done')::boolean
    from jsonb_array_elements(p_sets) j
    join public.workout_exercises we on we.id = (j ->> 'we')::uuid and we.workout_id = p_workout
    join public.exercises x on x.id = we.exercise_id
  on conflict (log_id, workout_exercise_id, set_number) do update set
    exercise_id = excluded.exercise_id, exercise_name = excluded.exercise_name,
    reps = excluded.reps, load_kg = excluded.load_kg, done = excluded.done;
  return lid;
end $$;

-- Consentement aux données de santé. Un refus ou retrait efface blessures et poids.
create function public.set_health_consent(p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if p_ok is null or not private.is_member() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  update public.profiles set health_consent = p_ok, health_consent_at = now() where id = me and role = 'eleve';
  if not p_ok then
    update public.student_details set injuries = '' where student_id = me;
    delete from public.body_weights where student_id = me;
  end if;
end $$;

-- Le coach ne peut pas enregistrer de blessures sans consentement de l'élève.
create function private.check_injuries() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.injuries <> '' and not exists (select 1 from public.profiles where id = new.student_id and health_consent) then
    raise exception 'Consentement santé manquant';
  end if;
  return new;
end $$;
create trigger check_injuries before insert or update on public.student_details
  for each row execute function private.check_injuries();

-- ───────────── Droits ─────────────

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public;

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;
grant execute on function public.save_program(jsonb), public.copy_program(uuid, text, uuid, date, boolean),
  public.save_workout_log(uuid, date, boolean, int, text, jsonb), public.set_health_consent(boolean) to authenticated;

grant select on public.app_settings to anon, authenticated;
grant update on public.app_settings to authenticated;
grant select on public.profiles to authenticated;
-- Personne ne peut changer un rôle depuis l'application.
grant update (full_name, active) on public.profiles to authenticated;
grant select, insert, update, delete on public.student_details, public.coach_notes, public.exercises,
  public.programs, public.program_weeks, public.workouts, public.workout_exercises, public.body_weights to authenticated;
grant select, insert, update on public.workout_logs, public.set_logs to authenticated;
grant all on all tables in schema public to service_role;

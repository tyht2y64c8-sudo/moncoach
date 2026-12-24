-- Espace athlète : records, objectifs, feuille de match, forme du jour, messages, guides.

-- Mouvement de compétition auquel un exercice se rattache : permet d'écrire « 80 % » dans Charge.
alter table public.exercises add column lift text check (lift in ('muscle_up', 'traction', 'dips', 'squat'));
alter table public.student_details
  add column nickname text not null default '' check (length(nickname) <= 60),
  add column weight_class text not null default '' check (length(weight_class) <= 20);
alter table public.app_settings
  add column show_checkin boolean not null default true,
  add column show_messages boolean not null default true,
  add column show_tools boolean not null default true,
  add column show_guides boolean not null default true,
  add column fatigue_up int not null default 5 check (fatigue_up between 0 and 20),
  add column fatigue_down int not null default 10 check (fatigue_down between 0 and 40);

create table public.records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  lift text not null check (lift in ('muscle_up', 'traction', 'dips', 'squat')),
  kg numeric(6, 2) not null check (kg between 0 and 600),
  achieved_on date, -- null = date inconnue
  note text not null default '' check (length(note) <= 200),
  created_at timestamptz not null default now()
);
create index on public.records (student_id, lift, kg desc);

create table public.goals (
  student_id uuid not null references public.profiles (id) on delete cascade,
  lift text not null check (lift in ('muscle_up', 'traction', 'dips', 'squat')),
  kg numeric(6, 2) not null check (kg between 0 and 600),
  primary key (student_id, lift)
);

-- Feuille de match : trois essais par mouvement.
create table public.attempts (
  event_id uuid not null references public.events (id) on delete cascade,
  lift text not null check (lift in ('muscle_up', 'traction', 'dips', 'squat')),
  n smallint not null check (n between 1 and 3),
  kg numeric(6, 2) check (kg between 0 and 600),
  good boolean, -- null = pas encore passé
  primary key (event_id, lift, n)
);

-- Forme du jour. Donnée de santé : exige l'accord de l'élève.
create table public.checkins (
  student_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  fatigue smallint not null check (fatigue between 1 and 3), -- 1 = faible, 3 = élevée
  sleep smallint not null check (sleep between 1 and 3), -- 1 = mauvais, 3 = bon
  joints smallint not null check (joints between 1 and 3), -- 1 = vert, 2 = orange, 3 = rouge
  note text not null default '' check (length(note) <= 500),
  primary key (student_id, day)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  from_coach boolean not null,
  body text not null check (length(trim(body)) between 1 and 4000),
  log_id uuid references public.workout_logs (id) on delete set null, -- séance commentée
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on public.messages (student_id, created_at desc);
create index messages_non_lus on public.messages (student_id, from_coach) where read_at is null;
create index on public.messages (log_id);

create table public.guides (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 120),
  category text not null default '' check (length(category) <= 60),
  body text not null default '' check (length(body) <= 20000),
  position int not null default 1,
  published boolean not null default true,
  updated_at timestamptz not null default now()
);

create function private.my_event(e uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events where id = e and student_id = (select auth.uid())) and private.is_member();
$$;
revoke all on function private.my_event(uuid) from public;
grant execute on function private.my_event(uuid) to authenticated;

alter table public.records enable row level security;
alter table public.goals enable row level security;
alter table public.attempts enable row level security;
alter table public.checkins enable row level security;
alter table public.messages enable row level security;
alter table public.guides enable row level security;

create policy coach on public.records for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy coach on public.goals for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy coach on public.attempts for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy coach on public.checkins for select to authenticated using ((select private.is_coach()));
create policy coach on public.guides for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy coach_lit on public.messages for select to authenticated using ((select private.is_coach()));
create policy coach_ecrit on public.messages for insert to authenticated with check ((select private.is_coach()) and from_coach);
create policy coach_lu on public.messages for update to authenticated using ((select private.is_coach()) and not from_coach) with check ((select private.is_coach()) and not from_coach);

create policy eleve_lit on public.records for select to authenticated using (student_id = (select auth.uid()) and (select private.is_member()));
create policy eleve_ajoute on public.records for insert to authenticated with check (student_id = (select auth.uid()) and (select private.is_member()));
create policy eleve_supprime on public.records for delete to authenticated using (student_id = (select auth.uid()) and (select private.is_member()));
create policy eleve_lit on public.goals for select to authenticated using (student_id = (select auth.uid()) and (select private.is_member()));
create policy eleve_lit on public.attempts for select to authenticated using (private.my_event(event_id));
create policy eleve_ajoute on public.attempts for insert to authenticated with check (private.my_event(event_id));
create policy eleve_modifie on public.attempts for update to authenticated using (private.my_event(event_id)) with check (private.my_event(event_id));
create policy eleve_lit on public.checkins for select to authenticated using (student_id = (select auth.uid()) and (select private.is_member()));
create policy eleve_ajoute on public.checkins for insert to authenticated with check (student_id = (select auth.uid()) and (select private.has_health_consent()));
create policy eleve_modifie on public.checkins for update to authenticated using (student_id = (select auth.uid()) and (select private.has_health_consent())) with check (student_id = (select auth.uid()));
create policy eleve_lit on public.messages for select to authenticated using (student_id = (select auth.uid()) and (select private.is_member()));
create policy eleve_ecrit on public.messages for insert to authenticated
  with check (student_id = (select auth.uid()) and (select private.is_member()) and not from_coach and (log_id is null or private.my_log(log_id)));
create policy eleve_lu on public.messages for update to authenticated
  using (student_id = (select auth.uid()) and (select private.is_member()) and from_coach) with check (student_id = (select auth.uid()) and from_coach);
create policy membre_lit on public.guides for select to authenticated using (published and (select private.is_member()));

revoke all on public.records, public.goals, public.attempts, public.checkins, public.messages, public.guides from anon, authenticated;
grant select, insert, update, delete on public.records, public.goals, public.attempts, public.guides to authenticated;
grant select, insert, update on public.checkins to authenticated;
-- Un message envoyé ne se modifie pas : seul « lu » change.
grant select, insert (student_id, from_coach, body, log_id), update (read_at) on public.messages to authenticated;
grant all on public.records, public.goals, public.attempts, public.checkins, public.messages, public.guides to service_role;

-- Le retrait de l'accord santé efface aussi la forme du jour.
create or replace function public.set_health_consent(p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if p_ok is null or not private.is_member() then raise exception 'Accès refusé' using errcode = '42501'; end if;
  update public.profiles set health_consent = p_ok, health_consent_at = now() where id = me and role = 'eleve';
  if not p_ok then
    update public.student_details set injuries = '' where student_id = me;
    delete from public.body_weights where student_id = me;
    delete from public.checkins where student_id = me;
  end if;
end $$;

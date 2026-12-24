-- Calendrier : compétitions, tests et autres dates de chaque élève.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'competition' check (kind in ('competition', 'test', 'autre')),
  title text not null check (length(trim(title)) between 1 and 120),
  starts_on date not null,
  ends_on date check (ends_on > starts_on), -- null = une seule journée
  location text not null default '' check (length(location) <= 200),
  notes text not null default '' check (length(notes) <= 4000),
  created_at timestamptz not null default now()
);
create index on public.events (student_id, starts_on);

alter table public.events enable row level security;
create policy coach on public.events for all to authenticated using ((select private.is_coach())) with check ((select private.is_coach()));
create policy eleve_lit on public.events for select to authenticated using (student_id = (select auth.uid()) and (select private.is_member()));

revoke all on public.events from anon, authenticated;
grant select, insert, update, delete on public.events to authenticated;
grant all on public.events to service_role;

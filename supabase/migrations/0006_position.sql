-- L'élève indique où il en est : son programme se décale pour que la séance choisie tombe le bon jour.
alter table public.programs
  add column shift_days int not null default 0 check (shift_days between -3650 and 3650),
  add column placed_from date, -- séances non faites avant cette date : passées, pas manquées
  add column placed_at timestamptz; -- null = question pas encore posée

-- Le coach change la semaine de départ : ses dates reprennent la main.
create function private.reset_shift() returns trigger language plpgsql set search_path = '' as $$
begin new.shift_days := 0; new.placed_from := null; return new; end $$;
create trigger reset_shift before update of start_date on public.programs
  for each row when (old.start_date is distinct from new.start_date) execute function private.reset_shift();

create function public.place_program(p_program uuid, p_workout uuid, p_on date) returns void
language plpgsql security definer set search_path = '' as $$
declare planned date;
begin
  if p_on is null or p_on not between current_date - 2 and current_date + 15 then raise exception 'Date invalide' using errcode = '22023'; end if;
  select p.start_date + (w.position - 1) * 7 + s.day - 1 into planned
    from public.programs p join public.program_weeks w on w.program_id = p.id join public.workouts s on s.week_id = w.id
    where p.id = p_program and s.id = p_workout and p.student_id = (select auth.uid()) and not p.archived and (select private.is_member());
  if planned is null then raise exception 'Accès refusé' using errcode = '42501'; end if;
  update public.programs set shift_days = p_on - planned, placed_from = p_on, placed_at = now() where id = p_program;
end $$;
revoke all on function private.reset_shift() from public, anon, authenticated;
revoke all on function public.place_program(uuid, uuid, date) from public, anon, authenticated;
grant execute on function public.place_program(uuid, uuid, date) to authenticated;

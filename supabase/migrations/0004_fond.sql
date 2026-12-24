-- Photo de fond choisie par chacun, élève ou coach. Visible par son propriétaire seul : le coach ne voit pas celles des élèves.
create table public.backgrounds (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  image text not null check (length(image) < 900000), -- JPEG en base64
  veil smallint not null default 65 check (veil between 50 and 90), -- assombrissement en %
  updated_at timestamptz not null default now()
);
alter table public.backgrounds enable row level security;
create policy eleve on public.backgrounds for all to authenticated
  using (student_id = (select auth.uid()) and (select private.is_member()))
  with check (student_id = (select auth.uid()) and (select private.is_member()));
revoke all on public.backgrounds from anon, authenticated;
grant select, insert, update, delete on public.backgrounds to authenticated;
grant all on public.backgrounds to service_role;

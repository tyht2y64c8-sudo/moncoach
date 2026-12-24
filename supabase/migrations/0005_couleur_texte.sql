-- Couleur du texte choisie par chacun pour son propre écran. Pas de ligne : couleur d'origine.
create table public.preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  ink text not null check (ink ~ '^#[0-9a-fA-F]{6}$')
);
alter table public.preferences enable row level security;
create policy soi on public.preferences for all to authenticated
  using (user_id = (select auth.uid()) and (select private.is_member()))
  with check (user_id = (select auth.uid()) and (select private.is_member()));
revoke all on public.preferences from anon, authenticated;
grant select, insert, update, delete on public.preferences to authenticated;
grant all on public.preferences to service_role;

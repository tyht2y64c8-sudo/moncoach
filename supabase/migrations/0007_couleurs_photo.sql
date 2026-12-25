-- Couleurs tirées de la photo de fond, pour accorder l'application. Vide : couleurs de l'application.
alter table public.backgrounds add column colors text check (colors ~ '^#[0-9a-f]{6},#[0-9a-f]{6}$');

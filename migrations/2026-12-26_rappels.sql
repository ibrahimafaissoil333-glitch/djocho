-- Rappels avant le rendez-vous (notifications « push »). Ajout de tables uniquement.
create table if not exists push_subs (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  user_id uuid references app_users(id) on delete cascade,      -- organisateur connecté (ses sorties)
  delai_min int not null default 240 check (delai_min between 15 and 2880),   -- combien de temps avant
  actif boolean not null default true,
  lang text not null default 'fr' check (lang in ('fr','en','ar','zh')),
  created_at timestamptz not null default now()
);
create index if not exists push_subs_user on push_subs (user_id);
-- sorties suivies par un appareil (invités), et rappel déjà envoyé pour quelle date
create table if not exists push_suivi (
  sub_id uuid not null references push_subs(id) on delete cascade,
  event_id uuid not null references events(id) on delete cascade,
  suivi boolean not null default true,     -- false = sortie de l'organisateur, seulement pour noter l'envoi
  envoye_pour text not null default '',    -- date du rendez-vous pour laquelle le rappel est parti
  primary key (sub_id, event_id)
);
create index if not exists push_suivi_event on push_suivi (event_id);
-- dernier passage de l'envoi des rappels (évite de le lancer trop souvent)
create table if not exists push_passage (id int primary key check (id = 1), at timestamptz not null);

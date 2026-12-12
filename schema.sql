-- DJOCHO · schéma PostgreSQL (Neon)
-- Comptes organisateurs, sorties avec lien unique, et la liste de chaque sortie.

create table app_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (length(email) between 3 and 200),
  name text not null check (length(name) between 1 and 40),
  pass text not null,                       -- empreinte scrypt, jamais le mot de passe en clair
  created_at timestamptz not null default now()
);

create table app_sessions (
  token_hash text primary key,              -- empreinte SHA-256 du jeton du cookie
  user_id uuid not null references app_users(id) on delete cascade,
  expires_at timestamptz not null
);
create index on app_sessions (user_id);

create table app_login_fail (email text not null, at timestamptz not null default now());
create index on app_login_fail (email, at);

create table events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[A-Za-z0-9]{10}$'),   -- le lien unique /e/<slug>
  access_code text not null default lpad((floor(random()*1000000))::int::text, 6, '0')
    check (access_code ~ '^[0-9]{6}$'),                          -- code d'accès à 6 chiffres
  owner_id uuid not null references app_users(id) on delete cascade,
  titre text not null default 'DJOCHO' check (length(titre) between 1 and 80),
  date_event text not null default '' check (length(date_event) <= 40),
  lieu text not null default '' check (length(lieu) <= 120),
  infos text not null default '' check (length(infos) <= 500),
  logo text check (logo is null or length(logo) <= 200000),
  rev bigint not null default 0,            -- augmente à chaque modification (synchronisation)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on events (owner_id);

create table event_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  categorie text not null check (categorie in ('VIANDE ET GRILLADES','DESSERT','COTISATION','ACCOMPAGNEMENT','BOISSON','MATÉRIEL')),
  nom text not null check (length(nom) between 1 and 120),
  quantite text not null default '' check (length(quantite) <= 60),
  montant numeric(10,2) not null default 0 check (montant >= 0 and montant <= 100000),
  valide boolean not null default false,
  checked_by text not null default '' check (length(checked_by) <= 40),
  photo text check (photo is null or length(photo) <= 400000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on event_items (event_id, created_at);

create table event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  nom text not null check (length(nom) between 1 and 40),
  accompagnants int not null default 0 check (accompagnants between 0 and 50),
  created_at timestamptz not null default now()
);
create index on event_participants (event_id, created_at);

-- essais de code d'accès ratés (blocage après 10 essais par appareil, 100 par sortie, sur 15 minutes)
create table event_code_fail (
  event_id uuid not null references events(id) on delete cascade,
  ip text not null default '',
  at timestamptz not null default now()
);
create index on event_code_fail (event_id, at);

-- DJOCHO · schéma PostgreSQL (Neon)
-- Comptes organisateurs, sorties avec lien unique, et la liste de chaque sortie.

create table app_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (length(email) between 3 and 200),
  name text not null check (length(name) between 1 and 40),
  pass text not null,                       -- empreinte scrypt, jamais le mot de passe en clair
  avatar text check (avatar is null or length(avatar) <= 150000),   -- photo de profil (facultative)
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
  type text not null default 'barbecue' check (type ~ '^[a-z]{2,20}$'),   -- pique-nique, randonnée, cinéma…
  rdv text not null default '' check (length(rdv) <= 160),              -- point de rencontre exact
  details jsonb not null default '{}'::jsonb check (length(details::text) <= 1000), -- distance, film…
  pay_label text not null default '' check (length(pay_label) <= 80),   -- cotisation : pour quoi
  pay_part numeric(10,2) not null default 0 check (pay_part >= 0 and pay_part <= 100000),
  pay_link text not null default '' check (pay_link = '' or (pay_link ~ '^https://' and length(pay_link) <= 300)),
  pay_link_at timestamptz,                  -- quand le lien a été ajouté ou changé (affiché aux invités)
  logo text check (logo is null or length(logo) <= 200000),
  rev bigint not null default 0,            -- augmente à chaque modification (synchronisation)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on events (owner_id);

create table event_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  categorie text not null check (length(categorie) between 1 and 40),  -- rubrique (dépend du type de sortie)
  nom text not null check (length(nom) between 1 and 120),
  quantite text not null default '' check (length(quantite) <= 60),
  montant numeric(10,2) not null default 0 check (montant >= 0 and montant <= 100000),
  valide boolean not null default false,
  checked_by text not null default '' check (length(checked_by) <= 40),
  photo text check (photo is null or length(photo) <= 400000),
  lien text not null default '' check (lien = '' or (lien ~ '^https://' and length(lien) <= 300)), -- preuve : billets, réservation
  note text not null default '' check (length(note) <= 200),          -- détails : type de boisson, de viande…
  heure text not null default '' check (length(heure) <= 30),         -- heure du train, du coucher…
  adresse text not null default '' check (length(adresse) <= 160),    -- hôtel, point de départ…
  mode text not null default '' check (mode in ('','train','metro','bus','tram','voiture','covoiturage','taxi','velo','pied','avion')),  -- type de transport
  membres text not null default '' check (length(membres) <= 400),    -- joueurs d'une équipe
  added_by text not null default '' check (length(added_by) <= 40),   -- qui a ajouté la ligne
  photo_by text not null default '' check (length(photo_by) <= 40),   -- qui a mis la photo
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on event_items (event_id, created_at);

create table event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  nom text not null check (length(nom) between 1 and 40),
  accompagnants int not null default 0 check (accompagnants between 0 and 50),
  statut text not null default 'oui' check (statut in ('oui','peutetre','non')),  -- je viens / pas sûr / je ne viens pas
  secret_hash text,                            -- empreinte du jeton qui permet à la personne de changer SA réponse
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

-- cotisation : paiements confirmés par l'organisateur (Djocho ne touche jamais à l'argent)
create table event_payments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  nom text not null check (length(nom) between 1 and 40),
  montant numeric(10,2) not null check (montant > 0 and montant <= 100000),
  created_at timestamptz not null default now()
);
create index on event_payments (event_id, created_at);

-- rappels avant le rendez-vous (notifications push)
create table push_subs (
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
create index push_subs_user on push_subs (user_id);
-- sorties suivies par un appareil (invités), et rappel déjà envoyé pour quelle date
create table push_suivi (
  sub_id uuid not null references push_subs(id) on delete cascade,
  event_id uuid not null references events(id) on delete cascade,
  suivi boolean not null default true,     -- false = sortie de l'organisateur, seulement pour noter l'envoi
  envoye_pour text not null default '',    -- date du rendez-vous pour laquelle le rappel est parti
  primary key (sub_id, event_id)
);
create index push_suivi_event on push_suivi (event_id);
-- dernier passage de l'envoi des rappels (évite de le lancer trop souvent)
create table push_passage (id int primary key check (id = 1), at timestamptz not null);

-- Mot de passe oublié : liens envoyés par email (on garde seulement l'empreinte du lien). Ajout uniquement.
create table if not exists password_resets (
  token_hash text primary key check (length(token_hash) = 64),
  user_id uuid not null references app_users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists password_resets_user on password_resets (user_id);

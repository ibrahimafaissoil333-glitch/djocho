-- DJOCHO · schéma de la base PostgreSQL (Neon)
create table djocho_event (
  id int primary key default 1 check (id = 1),
  titre text not null default 'DJOCHO' check (length(titre) <= 80),
  date_event text not null default '' check (length(date_event) <= 40),
  lieu text not null default '' check (length(lieu) <= 120),
  infos text not null default '' check (length(infos) <= 500),
  logo text check (logo is null or length(logo) <= 200000),
  updated_at timestamptz not null default now()
);
insert into djocho_event (id) values (1);

create table djocho_items (
  id uuid primary key default gen_random_uuid(),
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
create index on djocho_items (created_at);

create table djocho_participants (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (length(nom) between 1 and 40),
  accompagnants int not null default 0 check (accompagnants between 0 and 50),
  created_at timestamptz not null default now()
);

-- numéro de version : augmente à chaque modification, pour la synchronisation
create table djocho_rev (id int primary key default 1 check (id = 1), rev bigint not null default 0);
insert into djocho_rev (id, rev) values (1, 0);

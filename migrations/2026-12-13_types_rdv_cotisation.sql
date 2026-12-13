-- Ajoute les types de sortie, le rendez-vous et la cotisation. Rien n'est supprimé.
alter table events add column if not exists type text not null default 'barbecue' check (type ~ '^[a-z]{2,20}$');
alter table events add column if not exists rdv text not null default '' check (length(rdv) <= 160);
alter table events add column if not exists details jsonb not null default '{}'::jsonb check (length(details::text) <= 1000);
alter table events add column if not exists pay_label text not null default '' check (length(pay_label) <= 80);
alter table events add column if not exists pay_part numeric(10,2) not null default 0 check (pay_part >= 0 and pay_part <= 100000);
alter table events add column if not exists pay_link text not null default '' check (pay_link = '' or (pay_link ~ '^https://' and length(pay_link) <= 300));
alter table events add column if not exists pay_link_at timestamptz;
alter table event_items drop constraint if exists event_items_categorie_check;
alter table event_items add constraint event_items_categorie_check check (length(categorie) between 1 and 40);
create table if not exists event_payments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  nom text not null check (length(nom) between 1 and 40),
  montant numeric(10,2) not null check (montant > 0 and montant <= 100000),
  created_at timestamptz not null default now()
);
create index if not exists event_payments_event_id_created_at_idx on event_payments (event_id, created_at);

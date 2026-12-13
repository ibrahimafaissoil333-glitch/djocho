-- Un lien sur chaque ligne de la liste (billets achetés, réservation…). Rien n'est supprimé.
alter table event_items add column if not exists lien text not null default '' check (lien = '' or (lien ~ '^https://' and length(lien) <= 300));

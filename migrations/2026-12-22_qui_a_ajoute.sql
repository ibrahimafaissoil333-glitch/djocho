-- Qui a ajouté chaque ligne, et qui a mis la photo (prénom et nom donnés par la personne).
-- Ajout de colonnes uniquement : aucune donnée n'est supprimée.
alter table event_items add column if not exists added_by text not null default '' check (length(added_by) <= 40);
alter table event_items add column if not exists photo_by text not null default '' check (length(photo_by) <= 40);

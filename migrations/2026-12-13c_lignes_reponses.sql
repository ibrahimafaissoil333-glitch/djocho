-- Lignes enrichies (détails, heure, adresse, transport, joueurs) et réponses des invités. Rien n'est supprimé.
alter table event_items add column if not exists note text not null default '' check (length(note) <= 200);
alter table event_items add column if not exists heure text not null default '' check (length(heure) <= 30);
alter table event_items add column if not exists adresse text not null default '' check (length(adresse) <= 160);
alter table event_items add column if not exists mode text not null default '' check (mode in ('','train','metro','bus','tram','voiture','covoiturage','taxi','velo','pied','avion'));
alter table event_items add column if not exists membres text not null default '' check (length(membres) <= 400);
alter table event_participants add column if not exists statut text not null default 'oui' check (statut in ('oui','peutetre','non'));
alter table event_participants add column if not exists secret_hash text;

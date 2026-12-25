-- Photo de profil de l'organisateur (image réduite, 150 Ko max). Ajout de colonne uniquement.
alter table app_users add column if not exists avatar text check (avatar is null or length(avatar) <= 150000);

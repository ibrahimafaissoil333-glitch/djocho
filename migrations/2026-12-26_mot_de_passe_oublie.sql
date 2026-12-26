-- Mot de passe oublié : liens envoyés par email (on garde seulement l'empreinte du lien). Ajout uniquement.
create table if not exists password_resets (
  token_hash text primary key check (length(token_hash) = 64),
  user_id uuid not null references app_users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists password_resets_user on password_resets (user_id);

-- CortApp · El usuario pasa de ser único en toda la plataforma a serlo por
-- barbería. Solo hace falta si ya ejecutaste una versión anterior de 001;
-- si corres 001 actualizado, este archivo no cambia nada (es idempotente).

drop index if exists profiles_username_key;

create unique index if not exists profiles_org_username_key
  on profiles (organization_id, username) where organization_id is not null;
create unique index if not exists profiles_super_username_key
  on profiles (username) where organization_id is null;

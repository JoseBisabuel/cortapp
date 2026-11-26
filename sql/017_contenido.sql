-- CortApp · Fase 6 · Contenido: avisos, galería y textos legales editables
-- con versiones. Ejecutar después de 016. Se puede ejecutar más de una vez.

-- ==========================================================================
-- Avisos y promociones (módulo "noticias"). "importante" sale como banner.
-- ==========================================================================
create table if not exists announcements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  body text check (char_length(body) <= 500),
  kind text not null default 'aviso' check (kind in ('aviso', 'promo', 'importante')),
  image_url text,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_active boolean not null default true,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index if not exists announcements_org_idx on announcements (organization_id, starts_at desc);
alter table announcements enable row level security;
drop policy if exists announcements_select on announcements;
create policy announcements_select on announcements for select using (is_staff_of(organization_id));
drop policy if exists announcements_write on announcements;
create policy announcements_write on announcements for all
  using (is_owner_of(organization_id)) with check (is_owner_of(organization_id));

-- ==========================================================================
-- Galería (módulo "galeria").
-- ==========================================================================
create table if not exists gallery_photos (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  url text not null,
  caption text check (char_length(caption) <= 120),
  category text not null default 'trabajos' check (category in ('local', 'trabajos', 'productos')),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists gallery_photos_org_idx on gallery_photos (organization_id, sort_order, created_at desc);
alter table gallery_photos enable row level security;
drop policy if exists gallery_photos_select on gallery_photos;
create policy gallery_photos_select on gallery_photos for select using (is_staff_of(organization_id));
drop policy if exists gallery_photos_write on gallery_photos;
create policy gallery_photos_write on gallery_photos for all
  using (is_owner_of(organization_id)) with check (is_owner_of(organization_id));

-- ==========================================================================
-- Reglas y política de datos editables. Cada guardado es una versión nueva
-- (no se borran): así se sabe qué texto aceptó cada cliente.
-- ==========================================================================
create table if not exists legal_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  kind text not null check (kind in ('reglas', 'privacidad')),
  version int not null check (version >= 1),
  content text not null check (char_length(content) between 1 and 20000),
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, kind, version)
);
alter table legal_documents enable row level security;
drop policy if exists legal_documents_select on legal_documents;
create policy legal_documents_select on legal_documents for select using (is_staff_of(organization_id));
-- Se escriben solo desde el servidor (versión correlativa), sin políticas de escritura.

-- Versión aceptada (0 = la plantilla por defecto).
alter table clients add column if not exists rules_version int;
alter table clients add column if not exists privacy_version int;
alter table appointments add column if not exists rules_version int;
alter table appointments add column if not exists privacy_version int;

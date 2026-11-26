-- CortApp · Fase 1 · Row Level Security. Ejecutar después de 001.
-- Regla: ninguna tabla queda sin RLS. Las escrituras sensibles (crear
-- usuarios, cambiar contraseñas, cambiar roles) se hacen siempre en el
-- servidor con la service role; el navegador nunca las ejecuta directo.

-- Funciones "security definer": leen profiles sin disparar RLS otra vez
-- (evita recursión infinita dentro de las políticas de profiles).
create or replace function current_profile_org()
returns uuid language sql security definer set search_path = public stable
as $$ select organization_id from profiles where id = auth.uid() $$;

create or replace function current_profile_role()
returns text language sql security definer set search_path = public stable
as $$ select role from profiles where id = auth.uid() $$;

create or replace function current_profile_sede()
returns uuid language sql security definer set search_path = public stable
as $$ select sede_id from profiles where id = auth.uid() $$;

create or replace function is_super_admin()
returns boolean language sql security definer set search_path = public stable
as $$ select coalesce(current_profile_role() = 'super_admin', false) $$;

-- Dueño general de la organización indicada (o super admin).
create or replace function is_owner_of(p_org uuid)
returns boolean language sql security definer set search_path = public stable
as $$
  select is_super_admin()
    or (current_profile_role() = 'owner' and current_profile_org() = p_org)
$$;

-- ==========================================================================
-- organizations
-- ==========================================================================
alter table organizations enable row level security;

drop policy if exists organizations_select on organizations;
create policy organizations_select on organizations for select
  using (id = current_profile_org() or is_super_admin());

drop policy if exists organizations_write on organizations;
create policy organizations_write on organizations for all
  using (is_super_admin()) with check (is_super_admin());

-- ==========================================================================
-- sedes: todo el personal ve las sedes de su barbería; solo el dueño las crea
-- ==========================================================================
alter table sedes enable row level security;

drop policy if exists sedes_select on sedes;
create policy sedes_select on sedes for select
  using (organization_id = current_profile_org() or is_super_admin());

drop policy if exists sedes_insert on sedes;
create policy sedes_insert on sedes for insert
  with check (is_owner_of(organization_id));

drop policy if exists sedes_delete on sedes;
create policy sedes_delete on sedes for delete
  using (is_owner_of(organization_id));

-- El admin de sede puede editar los datos de SU sede.
drop policy if exists sedes_update on sedes;
create policy sedes_update on sedes for update
  using (
    is_owner_of(organization_id)
    or (current_profile_role() = 'admin_sede' and id = current_profile_sede())
  )
  with check (
    is_owner_of(organization_id)
    or (current_profile_role() = 'admin_sede' and id = current_profile_sede())
  );

-- ==========================================================================
-- profiles: SOLO lectura desde el navegador. Crear, editar roles o
-- contraseñas se hace en el servidor (service role). Así nadie puede
-- cambiarse el rol a sí mismo.
-- ==========================================================================
alter table profiles enable row level security;

drop policy if exists profiles_select on profiles;
create policy profiles_select on profiles for select
  using (
    id = auth.uid()
    or is_super_admin()
    or (organization_id = current_profile_org() and current_profile_role() = 'owner')
    or (
      organization_id = current_profile_org()
      and current_profile_role() = 'admin_sede'
      and (
        sede_id = current_profile_sede()
        or exists (
          select 1 from barbero_sedes bs
          where bs.barbero_id = profiles.id and bs.sede_id = current_profile_sede()
        )
      )
    )
  );

-- ==========================================================================
-- barbero_sedes
-- ==========================================================================
alter table barbero_sedes enable row level security;

drop policy if exists barbero_sedes_select on barbero_sedes;
create policy barbero_sedes_select on barbero_sedes for select
  using (
    barbero_id = auth.uid()
    or is_owner_of(organization_id)
    or (current_profile_role() = 'admin_sede' and sede_id = current_profile_sede())
  );

-- ==========================================================================
-- modules / organization_modules
-- ==========================================================================
alter table modules enable row level security;

drop policy if exists modules_select on modules;
create policy modules_select on modules for select
  using (auth.role() = 'authenticated');

alter table organization_modules enable row level security;

drop policy if exists organization_modules_select on organization_modules;
create policy organization_modules_select on organization_modules for select
  using (organization_id = current_profile_org() or is_super_admin());

drop policy if exists organization_modules_write on organization_modules;
create policy organization_modules_write on organization_modules for all
  using (is_super_admin()) with check (is_super_admin());

-- ==========================================================================
-- activity_log: el dueño ve todo; el admin de sede solo su sede. Se puede
-- insertar como uno mismo, pero nunca editar ni borrar (auditoría).
-- ==========================================================================
alter table activity_log enable row level security;

drop policy if exists activity_log_select on activity_log;
create policy activity_log_select on activity_log for select
  using (
    is_super_admin()
    or (organization_id = current_profile_org() and current_profile_role() = 'owner')
    or (
      organization_id = current_profile_org()
      and current_profile_role() = 'admin_sede'
      and sede_id = current_profile_sede()
    )
  );

drop policy if exists activity_log_insert on activity_log;
create policy activity_log_insert on activity_log for insert
  with check (
    user_id = auth.uid()
    and organization_id is not distinct from current_profile_org()
  );

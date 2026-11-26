-- 010: una sola sede por barbería y un solo administrador (el dueño).
-- Se puede ejecutar más de una vez.

-- 1. Quita los administradores de sede (si los hubiera). Sus cuentas de acceso
--    en Authentication quedan sin perfil y no pueden entrar al panel.
delete from profiles where role = 'admin_sede';

-- 2. El máximo de sedes queda fijo en 1.
update organizations set max_sedes = 1 where max_sedes <> 1;
alter table organizations alter column max_sedes set default 1;
alter table organizations drop constraint if exists organizations_una_sede;
alter table organizations add constraint organizations_una_sede check (max_sedes = 1);

-- 3. No se puede crear una segunda sede en la misma barbería.
--    (Si falla aquí, esa barbería tiene más de una sede: elimina las sobrantes.)
create unique index if not exists sedes_una_por_organizacion on sedes (organization_id);

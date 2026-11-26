-- 012: el usuario del personal (super admin, dueño, barbero) es único en todo
-- el sistema, para que entren solo con usuario y contraseña (sin elegir
-- barbería). Los clientes siguen pudiendo repetir usuario entre barberías.
-- Se puede ejecutar más de una vez.
create unique index if not exists profiles_staff_username_key
  on profiles (username) where role <> 'cliente';

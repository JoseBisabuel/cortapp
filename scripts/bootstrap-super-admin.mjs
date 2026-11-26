// Crea el primer super_admin (NovaStudio). Se ejecuta UNA vez, a mano, desde
// tu máquina; no existe pantalla para esto a propósito.
//
//   node --env-file=.env.local scripts/bootstrap-super-admin.mjs <usuario> <contraseña> "<Nombre completo>"
//
// Requiere NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (ver .env.example).

import { createClient } from "@supabase/supabase-js";

const [, , username, password, fullName] = process.argv;

if (!username || !password || !fullName) {
  console.error(
    'Uso: node --env-file=.env.local scripts/bootstrap-super-admin.mjs <usuario> <contraseña> "<Nombre completo>"'
  );
  process.exit(1);
}

if (!/^[a-z0-9._]{4,20}$/.test(username)) {
  console.error("El usuario debe tener 4 a 20 caracteres: minúsculas, números, punto o guion bajo.");
  process.exit(1);
}
if (password.length < 8) {
  console.error("La contraseña debe tener al menos 8 caracteres.");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY en el entorno.");
  process.exit(1);
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const authEmail = `${crypto.randomUUID()}@cortapp.internal`;

const { data: created, error: createError } = await supabase.auth.admin.createUser({
  email: authEmail,
  password,
  email_confirm: true,
});

if (createError || !created.user) {
  console.error("Error creando el usuario de Supabase Auth:", createError);
  process.exit(1);
}

const { error: profileError } = await supabase.from("profiles").insert({
  id: created.user.id,
  organization_id: null,
  username,
  full_name: fullName,
  auth_email: authEmail,
  role: "super_admin",
});

if (profileError) {
  console.error("Error creando el perfil de super_admin:", profileError);
  // Se revierte el usuario de Auth para no dejar estado a medias.
  await supabase.auth.admin.deleteUser(created.user.id);
  process.exit(1);
}

console.log(`Super admin "${username}" creado correctamente.`);

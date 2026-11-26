// Cambia el usuario, el nombre y la contraseña de un super_admin existente.
// Se ejecuta a mano desde tu máquina (no existe pantalla para esto).
//
//   node --env-file=.env.local scripts/cambiar-super-admin.mjs 'usuario-actual' 'usuario-nuevo' 'contraseña-nueva' 'Nombre nuevo'
//
// En PowerShell usa comillas SIMPLES: así símbolos como $ no se interpretan.

import { createClient } from "@supabase/supabase-js";

const [, , current, username, password, fullName] = process.argv;

if (!current || !username || !password || !fullName) {
  console.error(
    "Uso: node --env-file=.env.local scripts/cambiar-super-admin.mjs 'usuario-actual' 'usuario-nuevo' 'contraseña-nueva' 'Nombre nuevo'"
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

const { data: profile, error: findError } = await supabase
  .from("profiles")
  .select("id")
  .eq("role", "super_admin")
  .eq("username", current)
  .maybeSingle();

if (findError || !profile) {
  console.error(`No encontré un super admin con el usuario "${current}".`, findError ?? "");
  process.exit(1);
}

const { error: authError } = await supabase.auth.admin.updateUserById(profile.id, { password });
if (authError) {
  console.error("No se pudo cambiar la contraseña:", authError);
  process.exit(1);
}

const { error: profileError } = await supabase
  .from("profiles")
  .update({ username, full_name: fullName })
  .eq("id", profile.id);
if (profileError) {
  console.error("La contraseña ya cambió, pero no se pudo cambiar el usuario o el nombre:", profileError);
  process.exit(1);
}

console.log(`Listo: el super admin ahora es "${username}" (${fullName}) con la contraseña nueva.`);

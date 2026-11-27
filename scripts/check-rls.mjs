// Revisión de seguridad: qué puede ver o ejecutar alguien SIN sesión, con la
// llave pública (la que está en el navegador). Solo lee: no crea ni cambia nada.
//
//   node --env-file=.env.local scripts/check-rls.mjs
//
// Resultado esperado: ninguna tabla devuelve filas y ninguna función privada
// se puede ejecutar.

import { createClient } from "@supabase/supabase-js";

const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { persistSession: false },
});

const TABLES = [
  "organizations", "profiles", "sedes", "barbero_sedes", "services", "barbero_services", "service_sede_off",
  "weekly_hours", "schedule_blocks", "agenda_settings", "clients", "appointments", "modules", "organization_modules",
  "activity_log", "rate_limits", "product_categories", "products", "orders", "order_items", "order_counters",
  "push_subscriptions", "loyalty_programs", "stamp_events", "password_requests", "announcements", "gallery_photos",
  "legal_documents", "barbero_commissions", "sales", "sale_items", "sale_payments", "sale_counters", "expenses",
  "cash_closings",
];

const ZERO = "00000000-0000-0000-0000-000000000000";
const FUNCTIONS = [
  ["book_appointment", { p_org: ZERO, p_sede: ZERO, p_service: ZERO, p_barbero: ZERO, p_starts_at: new Date().toISOString(), p_name: "x", p_phone: "x", p_consent: false }],
  ["cancel_appointment_by_token", { p_org: ZERO, p_token: "x" }],
  ["place_order", { p_org: ZERO, p_name: "x", p_phone: "x", p_items: [] }],
  ["create_sale", { p_org: ZERO, p_actor: ZERO, p_data: {} }],
  ["void_sale", { p_org: ZERO, p_sale: ZERO, p_actor: ZERO, p_reason: "x" }],
  ["add_stamp", { p_org: ZERO, p_client: ZERO, p_appt: null, p_actor: ZERO }],
  ["redeem_reward", { p_org: ZERO, p_client: ZERO, p_actor: ZERO }],
  ["rate_limit_hit", { p_key: "check-rls", p_max: 1000, p_window_seconds: 1 }],
];

let problems = 0;
for (const table of TABLES) {
  const { data, error } = await anon.from(table).select("*").limit(1);
  const rows = data?.length ?? 0;
  if (rows > 0) {
    problems++;
    console.log(`⚠  ${table}: un visitante SIN sesión puede leer filas`);
  } else {
    console.log(`ok ${table}${error ? " (bloqueada)" : " (0 filas)"}`);
  }
}
for (const [fn, args] of FUNCTIONS) {
  const { error } = await anon.rpc(fn, args);
  const denied = error && /permission denied|not allowed|42501|PGRST202|Could not find/i.test(`${error.code} ${error.message}`);
  if (!denied) {
    problems++;
    console.log(`⚠  función ${fn}: se pudo ejecutar sin sesión (${error?.message ?? "sin error"})`);
  } else {
    console.log(`ok función ${fn} (bloqueada)`);
  }
}
console.log(problems === 0 ? "\nTodo bien: sin sesión no se ve ni se ejecuta nada privado." : `\n${problems} problema(s) para revisar.`);
process.exit(problems === 0 ? 0 : 1);

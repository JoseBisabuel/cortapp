// Capturas para el manual. SOLO navega y captura: el único formulario que
// envía es el de inicio de sesión.
import { chromium } from "@playwright/test";
import fs from "node:fs";

const [, , BASE, SLUG, USER, PASS, OUT] = process.argv;
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-AR" });
const page = await context.newPage();
const done = [];

async function shot(name, url, { full = false, maxHeight = 2400, expect = null, scrollTo = null } = {}) {
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  const path = new URL(page.url()).pathname;
  if (expect && !path.startsWith(expect)) {
    console.log("salteada (redirigió a " + path + "):", name);
    return;
  }
  if (scrollTo) {
    await page.locator(scrollTo).first().scrollIntoViewIfNeeded().catch(() => {});
    await page.evaluate(() => window.scrollBy(0, -16));
    await page.waitForTimeout(400);
  }
  if (full) {
    const height = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), maxHeight);
    await page.setViewportSize({ width: 390, height });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    await page.setViewportSize({ width: 390, height: 844 });
  } else {
    await page.screenshot({ path: `${OUT}/${name}.png` });
  }
  done.push(name);
  console.log("ok", name);
}

// Públicas (sin sesión)
await shot("pub-tienda", `/${SLUG}`);
await shot("pub-tienda-productos", `/${SLUG}`, { scrollTo: "#tienda" });
await shot("pub-agendar", `/${SLUG}/agendar`);
await shot("pub-reserva", `/${SLUG}/agendar`, { scrollTo: "#agendar" });
await shot("pub-registro", `/${SLUG}/registro`);
await shot("login", `/login?barberia=${SLUG}`);

// Inicio de sesión del dueño
await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
await page.fill("#username", USER);
await page.fill("#password", PASS);
await Promise.all([page.waitForURL(/\/dashboard/, { timeout: 30000 }), page.click("button[type=submit]")]);
await page.waitForLoadState("networkidle");
console.log("sesión iniciada:", page.url());

// Panel (solo mirar)
await shot("panel-inicio", "/dashboard", { full: true, maxHeight: 1800 });
await shot("panel-agenda", "/dashboard/agenda", { full: true, maxHeight: 2000 });
await shot("panel-agenda-nueva", "/dashboard/agenda/nueva", { full: true });
await shot("panel-agenda-ajustes", "/dashboard/agenda/ajustes", { full: true, maxHeight: 1800 });
await shot("panel-caja", "/dashboard/caja", { full: true, maxHeight: 1600, expect: "/dashboard/caja" });
await shot("panel-caja-nueva", "/dashboard/caja/nueva", { full: true, maxHeight: 2600, expect: "/dashboard/caja" });
await shot("panel-caja-cierre", "/dashboard/caja/cierre", { full: true, maxHeight: 2000, expect: "/dashboard/caja" });
await shot("panel-gastos", "/dashboard/caja/gastos", { full: true, maxHeight: 1800, expect: "/dashboard/caja" });
await shot("panel-informes", "/dashboard/informes", { full: true, maxHeight: 2200, expect: "/dashboard/informes" });
await shot("panel-clientes", "/dashboard/clientes", { full: true, maxHeight: 1600 });

// Ficha del primer cliente (si hay)
await page.goto(`${BASE}/dashboard/clientes`, { waitUntil: "networkidle" });
const firstClient = await page.locator('a[href^="/dashboard/clientes/"]:not([href$="fidelizacion"])').first().getAttribute("href").catch(() => null);
if (firstClient) await shot("panel-cliente-ficha", firstClient, { full: true, maxHeight: 2400 });
await shot("panel-fidelizacion", "/dashboard/clientes/fidelizacion", { full: true });

await shot("panel-tienda", "/dashboard/tienda", { full: true, maxHeight: 1600, expect: "/dashboard/tienda" });
await shot("panel-tienda-nuevo", "/dashboard/tienda/nuevo", { full: true, maxHeight: 2400, expect: "/dashboard/tienda" });
await shot("panel-tienda-categorias", "/dashboard/tienda/categorias", { full: true, maxHeight: 1400, expect: "/dashboard/tienda" });
await shot("panel-tienda-pedidos", "/dashboard/tienda/pedidos", { full: true, maxHeight: 1400, expect: "/dashboard/tienda" });

await shot("panel-pagina", "/dashboard/pagina", { full: true, maxHeight: 2000 });
await shot("panel-pagina-compartir", "/dashboard/pagina/compartir", { full: true, maxHeight: 2400 });
await shot("panel-pagina-textos", "/dashboard/pagina/textos", { maxHeight: 1400 });
await shot("panel-barberia", "/dashboard/barberia", { full: true, maxHeight: 4000 });
await shot("panel-sede", "/dashboard/sedes", { full: true, maxHeight: 3000 });
await shot("panel-servicios", "/dashboard/servicios", { full: true, maxHeight: 1600 });
await shot("panel-barberos", "/dashboard/barberos", { full: true, maxHeight: 1800 });

await page.goto(`${BASE}/dashboard/barberos`, { waitUntil: "networkidle" });
const firstBarbero = await page.locator('a[href^="/dashboard/barberos/"]:not([href$="nuevo"])').first().getAttribute("href").catch(() => null);
if (firstBarbero) await shot("panel-barbero-ficha", firstBarbero, { full: true, maxHeight: 3000 });

await shot("panel-modulos", "/dashboard/modulos", { full: true, maxHeight: 1600 });

// Cierra la sesión del navegador automático.
await page.request.post(`${BASE}/api/auth/logout`).catch(() => {});
await browser.close();
fs.writeFileSync(`${OUT}/_capturas.json`, JSON.stringify(done));
console.log("total", done.length);

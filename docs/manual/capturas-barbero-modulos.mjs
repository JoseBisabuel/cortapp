// Capturas faltantes (solo mirar): ficha del barbero y módulos.
import { chromium } from "@playwright/test";

const [, , BASE, USER, PASS, OUT] = process.argv;
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-AR" })).newPage();

await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
await page.fill("#username", USER);
await page.fill("#password", PASS);
await Promise.all([page.waitForURL(/\/dashboard/, { timeout: 30000 }), page.click("button[type=submit]")]);

async function full(name, url, maxHeight) {
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  const height = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), maxHeight);
  await page.setViewportSize({ width: 390, height });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  console.log("ok", name);
}

await page.goto(`${BASE}/dashboard/barberos`, { waitUntil: "networkidle" });
const href = await page.locator('a[href^="/dashboard/barberos/"]:not([href$="nuevo"])').first().getAttribute("href");
if (href) await full("panel-barbero-ficha", href, 3000);
await full("panel-modulos", "/dashboard/modulos", 1600);
await page.request.post(`${BASE}/api/auth/logout`).catch(() => {});
await browser.close();

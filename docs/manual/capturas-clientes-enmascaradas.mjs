// Vuelve a capturar Clientes y la ficha con los celulares reemplazados por
// uno de ejemplo (el manual se puede compartir). Solo mira.
import { chromium } from "@playwright/test";

const [, , BASE, USER, PASS, OUT] = process.argv;
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-AR" })).newPage();

await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
await page.fill("#username", USER);
await page.fill("#password", PASS);
await Promise.all([page.waitForURL(/\/dashboard/, { timeout: 30000 }), page.click("button[type=submit]")]);

async function masked(name, url, maxHeight) {
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      n.nodeValue = n.nodeValue.replace(/\+54 9 \d[\d ]{8,}/g, "+54 9 3456 000000").replace(/\b\d{10}\b/g, "3456000000");
    }
  });
  const height = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), maxHeight);
  await page.setViewportSize({ width: 390, height });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  console.log("ok", name);
}

await masked("panel-clientes", "/dashboard/clientes", 1600);
await page.goto(`${BASE}/dashboard/clientes`, { waitUntil: "networkidle" });
const href = await page.locator('a[href^="/dashboard/clientes/"]:not([href$="fidelizacion"])').first().getAttribute("href");
if (href) await masked("panel-cliente-ficha", href, 2400);
await page.request.post(`${BASE}/api/auth/logout`).catch(() => {});
await browser.close();

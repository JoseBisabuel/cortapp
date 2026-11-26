import ExcelJS from "exceljs";

import { todayLocal } from "@/lib/agenda-data";
import { getCurrentProfile } from "@/lib/auth";
import { PAYMENT_LABEL, PAYMENT_METHODS } from "@/lib/business";
import { getReport } from "@/lib/business-data";
import { formatReceiptDateTime } from "@/lib/dates";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { resolveRange } from "@/lib/report-range";

/** Informe del período en Excel (para el contador). Solo el dueño. */
export async function GET(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "owner" || !profile.organization_id) return new Response("No autorizado", { status: 401 });
  if (!(await isPublicModuleEnabled(profile.organization_id, "gastos_informes"))) return new Response("Módulo no activo", { status: 403 });

  const url = new URL(request.url);
  const { from, to } = resolveRange({ desde: url.searchParams.get("desde"), hasta: url.searchParams.get("hasta") }, todayLocal());
  const report = await getReport(profile.organization_id, from, to);

  const book = new ExcelJS.Workbook();
  book.creator = "CortApp";
  const money = '"$" #,##0';
  const header = (sheet: ExcelJS.Worksheet) => {
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3E7CC" } };
  };

  const resumen = book.addWorksheet("Resumen");
  resumen.columns = [
    { header: "Concepto", key: "k", width: 32 },
    { header: "Valor", key: "v", width: 18 },
  ];
  header(resumen);
  resumen.addRows([
    { k: "Desde", v: from },
    { k: "Hasta", v: to },
    { k: "Cantidad de ventas", v: report.salesCount },
    { k: "Ventas brutas", v: report.gross },
    { k: "Descuentos", v: report.discounts },
    { k: "Ventas netas", v: report.total },
    ...PAYMENT_METHODS.map((m) => ({ k: `Cobrado en ${m.label}`, v: report.byMethod[m.value] ?? 0 })),
    { k: "Gastos", v: report.expensesTotal },
    { k: "Comisiones", v: report.commissions },
    { k: "Ganancia", v: report.profit },
  ]);
  resumen.getColumn("v").numFmt = money;

  const ventas = book.addWorksheet("Ventas");
  ventas.columns = [
    { header: "N.º", key: "number", width: 8 },
    { header: "Fecha", key: "date", width: 18 },
    { header: "Cliente", key: "customer", width: 28 },
    { header: "Pago", key: "methods", width: 24 },
    { header: "Total", key: "total", width: 14, style: { numFmt: money } },
  ];
  header(ventas);
  ventas.addRows(
    report.sales.map((s) => ({
      ...s,
      date: formatReceiptDateTime(s.date),
      methods: s.methods.split(", ").map((m) => PAYMENT_LABEL[m] ?? m).join(" + "),
    }))
  );

  const gastos = book.addWorksheet("Gastos");
  gastos.columns = [
    { header: "Fecha", key: "date", width: 12 },
    { header: "Categoría", key: "category", width: 22 },
    { header: "Detalle", key: "description", width: 34 },
    { header: "Pago", key: "method", width: 16 },
    { header: "Monto", key: "amount", width: 14, style: { numFmt: money } },
  ];
  header(gastos);
  gastos.addRows(report.expenses.map((e) => ({ ...e, method: PAYMENT_LABEL[e.method] ?? e.method })));

  const barberos = book.addWorksheet("Barberos");
  barberos.columns = [
    { header: "Barbero", key: "name", width: 24 },
    { header: "Servicios", key: "services", width: 12 },
    { header: "Vendido en servicios", key: "servicesAmount", width: 20, style: { numFmt: money } },
    { header: "Vendido en productos", key: "productsAmount", width: 20, style: { numFmt: money } },
    { header: "Comisión", key: "commission", width: 14, style: { numFmt: money } },
  ];
  header(barberos);
  barberos.addRows(report.barberos);

  for (const [title, rows] of [
    ["Servicios", report.topServices],
    ["Productos", report.topProducts],
  ] as const) {
    const sheet = book.addWorksheet(title);
    sheet.columns = [
      { header: title === "Servicios" ? "Servicio" : "Producto", key: "name", width: 30 },
      { header: "Cantidad", key: "quantity", width: 12 },
      { header: "Monto", key: "amount", width: 14, style: { numFmt: money } },
    ];
    header(sheet);
    sheet.addRows(rows);
  }

  const buffer = await book.xlsx.writeBuffer();
  return new Response(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="informe-${from}-a-${to}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}

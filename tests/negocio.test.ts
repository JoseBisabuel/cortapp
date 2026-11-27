import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { commissionFor, expectedCash } from "../lib/business.ts";
import { monthEnd, monthStart, presets, resolveRange } from "../lib/report-range.ts";

describe("comisiones", () => {
  it("porcentaje sobre el total de la línea", () => {
    assert.equal(commissionFor("porcentaje", 50, 10000, 1), 5000);
    assert.equal(commissionFor("porcentaje", 12.5, 8000, 2), 2000);
  });

  it("valor fijo por unidad", () => {
    assert.equal(commissionFor("fijo", 3000, 10000, 1), 3000);
    assert.equal(commissionFor("fijo", 3000, 10000, 3), 9000);
  });

  it("sin comisión configurada da 0", () => {
    assert.equal(commissionFor("porcentaje", 0, 10000, 1), 0);
  });
});

describe("cierre de caja", () => {
  it("efectivo esperado = apertura + ventas en efectivo − gastos en efectivo", () => {
    assert.equal(expectedCash(5000, 42000, 7000), 40000);
  });
});

describe("períodos de informes", () => {
  it("inicio y fin de mes, también diciembre y febrero", () => {
    assert.equal(monthStart("2026-11-26"), "2026-11-01");
    assert.equal(monthEnd("2026-12-10"), "2026-12-31");
    assert.equal(monthEnd("2028-02-03"), "2028-02-29");
  });

  it("semana desde el lunes y mes anterior", () => {
    const p = Object.fromEntries(presets("2026-11-26").map((x) => [x.key, x]));
    assert.equal(p.semana.from, "2026-11-23");
    assert.equal(p["mes-anterior"].from, "2026-10-01");
    assert.equal(p["mes-anterior"].to, "2026-10-31");
  });

  it("ordena fechas invertidas y limita a un año", () => {
    assert.deepEqual(resolveRange({ desde: "2026-11-20", hasta: "2026-11-01" }, "2026-11-26"), { from: "2026-11-01", to: "2026-11-20" });
    const wide = resolveRange({ desde: "2020-01-01", hasta: "2026-11-26" }, "2026-11-26");
    assert.equal(wide.from, "2025-11-25");
  });
});

import { replaceSlugInPath } from "../lib/slug-path.ts";

describe("enlace anterior de una barbería", () => {
  it("cambia el primer tramo y conserva la página y los datos", () => {
    assert.equal(replaceSlugInPath("/stilo24k", "stilo24k", "matimedinaestilista"), "/matimedinaestilista");
    assert.equal(replaceSlugInPath("/stilo24k/agendar?x=1", "stilo24k", "matimedinaestilista"), "/matimedinaestilista/agendar?x=1");
    assert.equal(replaceSlugInPath("/Stilo24K/cita/abc/calendario", "stilo24k", "matimedinaestilista"), "/matimedinaestilista/cita/abc/calendario");
  });

  it("si la dirección no es la esperada, lleva a la portada del enlace nuevo", () => {
    assert.equal(replaceSlugInPath("/otra-cosa/agendar", "stilo24k", "matimedinaestilista"), "/matimedinaestilista");
    assert.equal(replaceSlugInPath("", "stilo24k", "matimedinaestilista"), "/matimedinaestilista");
  });
});

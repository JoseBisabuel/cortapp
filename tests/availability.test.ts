import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  addDaysToDate,
  localDateOf,
  computeAvailableDays,
  computeDaySlots,
  isoWeekday,
  type AvailabilityParams,
} from "../lib/availability.ts";

// Lunes 2026-11-16, 09:00–13:00 y 14:00–18:00 (hora de Argentina).
const LUNES = "2026-11-16";
const base = (over: Partial<AvailabilityParams> = {}): AvailabilityParams => ({
  durationMin: 30,
  bufferMin: 0,
  stepMin: 30,
  minNoticeMin: 0,
  maxDaysAhead: 30,
  // Domingo 15 nov 2026, 12:00 hora de Argentina = 17:00 UTC.
  now: Date.UTC(2026, 10, 15, 15, 0, 0),
  barberos: [
    {
      id: "b1",
      windowsByWeekday: {
        1: [
          { startMin: 9 * 60, endMin: 13 * 60 },
          { startMin: 14 * 60, endMin: 18 * 60 },
        ],
      },
    },
  ],
  blocks: [],
  busy: [],
  ...over,
});

const at = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return Date.UTC(2026, 10, 16, h + 3, m, 0);
};

describe("fechas de Argentina", () => {
  it("calcula el día de la semana ISO", () => {
    assert.equal(isoWeekday(LUNES), 1);
    assert.equal(isoWeekday("2026-11-22"), 7);
  });

  it("convierte un instante a fecha de Argentina (cambio de día)", () => {
    // 02:00 UTC del 16 = 23:00 del 15 en Argentina.
    assert.equal(localDateOf(Date.UTC(2026, 10, 16, 2, 0, 0)), "2026-11-15");
    assert.equal(localDateOf(Date.UTC(2026, 10, 16, 5, 0, 0)), "2026-11-16");
  });

  it("suma días cruzando fin de mes", () => {
    assert.equal(addDaysToDate("2026-11-30", 1), "2026-12-01");
  });
});

describe("computeDaySlots", () => {
  it("ofrece horas dentro de los bloques y respeta el almuerzo", () => {
    const times = computeDaySlots(LUNES, base()).map((s) => s.time);
    assert.equal(times[0], "09:00");
    assert.ok(times.includes("12:30"));
    assert.ok(!times.includes("13:00"));
    assert.ok(!times.includes("13:30"));
    assert.ok(times.includes("14:00"));
    assert.equal(times.at(-1), "17:30");
  });

  it("un servicio largo no cabe al final del bloque", () => {
    const times = computeDaySlots(LUNES, base({ durationMin: 60 })).map((s) => s.time);
    assert.ok(times.includes("12:00"));
    assert.ok(!times.includes("12:30"));
  });

  it("descuenta citas existentes y su intervalo de limpieza", () => {
    // Cita 10:00–10:30 con 10 min de limpieza → ocupa hasta 10:40.
    const params = base({
      bufferMin: 10,
      busy: [{ barberoId: "b1", start: at("10:00"), end: at("10:40") }],
    });
    const times = computeDaySlots(LUNES, params).map((s) => s.time);
    assert.ok(times.includes("09:30") === false, "09:30 + 30 + 10 de limpieza choca con las 10:00");
    assert.ok(!times.includes("10:00"));
    assert.ok(!times.includes("10:30"), "10:30 empieza antes de que termine la limpieza (10:40)");
    assert.ok(times.includes("11:00"));
  });

  it("respeta bloqueos de toda la sede y de un solo barbero", () => {
    const sede = computeDaySlots(LUNES, base({ blocks: [{ barberoId: null, start: at("09:00"), end: at("18:00") }] }));
    assert.equal(sede.length, 0);

    const otro = computeDaySlots(LUNES, base({ blocks: [{ barberoId: "b2", start: at("09:00"), end: at("18:00") }] }));
    assert.ok(otro.length > 0);
  });

  it("aplica la anticipación mínima", () => {
    // Son las 12:00 del domingo; con 24 h de anticipación el lunes 09:00 no se ofrece.
    const times = computeDaySlots(LUNES, base({ minNoticeMin: 24 * 60 })).map((s) => s.time);
    assert.ok(!times.includes("09:00"));
    assert.ok(times.includes("12:30"));
  });

  it("no ofrece más allá de la ventana máxima", () => {
    assert.equal(computeDaySlots(LUNES, base({ maxDaysAhead: 0 })).length, 0);
  });

  it("un día sin horario queda sin cupos", () => {
    assert.equal(computeDaySlots("2026-11-17", base()).length, 0);
  });

  it("con varios barberos devuelve quién está libre en cada hora", () => {
    const params = base({
      barberos: [
        { id: "b1", windowsByWeekday: { 1: [{ startMin: 540, endMin: 600 }] } },
        { id: "b2", windowsByWeekday: { 1: [{ startMin: 540, endMin: 600 }] } },
      ],
      busy: [{ barberoId: "b1", start: at("09:00"), end: at("09:30") }],
    });
    const slots = computeDaySlots(LUNES, params);
    assert.deepEqual(slots.find((s) => s.time === "09:00")?.barberoIds, ["b2"]);
    assert.deepEqual(slots.find((s) => s.time === "09:30")?.barberoIds.sort(), ["b1", "b2"]);
  });
});

describe("computeAvailableDays", () => {
  it("solo marca los días con cupo", () => {
    const days = computeAvailableDays("2026-11-16", "2026-11-23", base());
    assert.deepEqual(days, ["2026-11-16", "2026-11-23"]);
  });
});

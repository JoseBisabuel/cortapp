/**
 * Cálculo PURO de disponibilidad (sin base de datos ni imports), para poder
 * probarlo con pruebas unitarias. Todas las fechas se interpretan en hora de
 * Argentina (UTC-3, sin horario de verano).
 *
 * Una cita ocupa [inicio, inicio + duración + intervalo de limpieza). Es la
 * misma regla que aplica la base de datos en la restricción anti-choque y en
 * book_appointment: si cambia aquí, debe cambiar allá.
 */

const MINUTE = 60_000;
const LOCAL_OFFSET_HOURS = 3;

/** Bloque de atención dentro de un día, en minutos desde la medianoche. */
export interface HourWindow {
  startMin: number;
  endMin: number;
}

export interface BarberoAvailability {
  id: string;
  /** Horario efectivo: el propio del barbero en la sede o, si no tiene, el de la sede. 1 = lunes ... 7 = domingo. */
  windowsByWeekday: Partial<Record<number, HourWindow[]>>;
}

export interface TimeBlock {
  /** null = toda la sede. */
  barberoId: string | null;
  start: number;
  end: number;
}

export interface BusyInterval {
  barberoId: string;
  start: number;
  /** Fin de la ocupación (incluye el intervalo de limpieza). */
  end: number;
}

export interface AvailabilityParams {
  durationMin: number;
  bufferMin: number;
  stepMin: number;
  minNoticeMin: number;
  maxDaysAhead: number;
  /** Instante actual en milisegundos. */
  now: number;
  barberos: BarberoAvailability[];
  blocks: TimeBlock[];
  busy: BusyInterval[];
}

export interface Slot {
  /** "HH:MM" en hora de Argentina. */
  time: string;
  /** Instante de inicio en ISO (UTC). */
  startsAt: string;
  /** Barberos libres a esa hora (para "cualquier barbero"). */
  barberoIds: string[];
}

/** Medianoche (hora de Argentina) de una fecha "YYYY-MM-DD", en milisegundos UTC. */
export function localDayStart(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day, LOCAL_OFFSET_HOURS, 0, 0);
}

/** Día de la semana ISO (1 = lunes ... 7 = domingo) de "YYYY-MM-DD". */
export function isoWeekday(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  const js = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return js === 0 ? 7 : js;
}

/** Fecha "YYYY-MM-DD" de hoy (o del instante dado) en hora de Argentina. */
export function localDateOf(ms: number): string {
  return new Date(ms - LOCAL_OFFSET_HOURS * 60 * MINUTE).toISOString().slice(0, 10);
}

/** Suma días a una fecha "YYYY-MM-DD". */
export function addDaysToDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart;
}

function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** Horas disponibles de un día concreto ("YYYY-MM-DD", hora de Argentina). */
export function computeDaySlots(date: string, params: AvailabilityParams): Slot[] {
  const dayStart = localDayStart(date);
  const weekday = isoWeekday(date);

  const earliest = params.now + params.minNoticeMin * MINUTE;
  const latest = params.now + params.maxDaysAhead * 24 * 60 * MINUTE;
  const duration = params.durationMin * MINUTE;
  const occupied = (params.durationMin + params.bufferMin) * MINUTE;

  const byStart = new Map<number, Set<string>>();

  for (const barbero of params.barberos) {
    const windows = barbero.windowsByWeekday[weekday] ?? [];
    const barberoBlocks = params.blocks.filter((b) => b.barberoId === null || b.barberoId === barbero.id);
    const barberoBusy = params.busy.filter((b) => b.barberoId === barbero.id);

    for (const window of windows) {
      // Las horas se ofrecen cada `stepMin` minutos contando desde el inicio del bloque.
      for (let min = window.startMin; min + params.durationMin <= window.endMin; min += params.stepMin) {
        const start = dayStart + min * MINUTE;
        if (start < earliest || start > latest) continue;

        const serviceEnd = start + duration;
        const busyEnd = start + occupied;

        if (barberoBlocks.some((b) => overlaps(start, serviceEnd, b.start, b.end))) continue;
        if (barberoBusy.some((b) => overlaps(start, busyEnd, b.start, b.end))) continue;

        const set = byStart.get(start) ?? new Set<string>();
        set.add(barbero.id);
        byStart.set(start, set);
      }
    }
  }

  return [...byStart.entries()]
    .sort(([a], [b]) => a - b)
    .map(([start, ids]) => ({
      time: formatMinutes(Math.round((start - dayStart) / MINUTE)),
      startsAt: new Date(start).toISOString(),
      barberoIds: [...ids],
    }));
}

/** Días con al menos una hora libre, entre dos fechas inclusive ("YYYY-MM-DD"). */
export function computeAvailableDays(from: string, to: string, params: AvailabilityParams): string[] {
  const days: string[] = [];
  for (let date = from; date <= to; date = addDaysToDate(date, 1)) {
    if (computeDaySlots(date, params).length > 0) days.push(date);
  }
  return days;
}

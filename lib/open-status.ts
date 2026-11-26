import {
  localDateOf,
  localDayStart,
  isoWeekday,
  type HourWindow,
} from "@/lib/availability";
import { formatMinutesOfDay, WEEKDAYS } from "@/lib/dates";

export interface OpenStatus {
  open: boolean;
  /** "Abierto ahora · cierra a las 8:00 p. m." / "Cerrado · abre a las 9:00 a. m." */
  label: string;
}

/**
 * Estado "abierto ahora" a partir del horario de atención de la sede (hora de
 * Argentina) y de los bloqueos que cubren toda la sede.
 */
export function computeOpenStatus(
  windowsByWeekday: Partial<Record<number, HourWindow[]>>,
  wholeSedeBlocks: { start: number; end: number }[],
  now: number
): OpenStatus {
  const today = localDateOf(now);
  const minuteOfDay = Math.floor((now - localDayStart(today)) / 60_000);
  const blockedNow = wholeSedeBlocks.some((b) => b.start <= now && now < b.end);

  const todayWindows = [...(windowsByWeekday[isoWeekday(today)] ?? [])].sort((a, b) => a.startMin - b.startMin);

  if (!blockedNow) {
    const current = todayWindows.find((w) => w.startMin <= minuteOfDay && minuteOfDay < w.endMin);
    if (current) {
      return { open: true, label: `Abierto ahora · cierra a las ${formatMinutesOfDay(current.endMin)}` };
    }
    const later = todayWindows.find((w) => w.startMin > minuteOfDay);
    if (later) {
      return { open: false, label: `Cerrado · abre hoy a las ${formatMinutesOfDay(later.startMin)}` };
    }
  }

  // Próximo día con horario.
  for (let offset = 1; offset <= 7; offset++) {
    const date = new Date(localDayStart(today) + offset * 24 * 60 * 60_000 - 3 * 60 * 60_000);
    const weekday = isoWeekday(date.toISOString().slice(0, 10));
    const windows = [...(windowsByWeekday[weekday] ?? [])].sort((a, b) => a.startMin - b.startMin);
    if (windows.length > 0) {
      const when = offset === 1 ? "mañana" : `el ${WEEKDAYS.find((d) => d.value === weekday)?.label.toLowerCase()}`;
      return { open: false, label: `Cerrado · abre ${when} a las ${formatMinutesOfDay(windows[0].startMin)}` };
    }
  }

  return { open: false, label: "Cerrado" };
}

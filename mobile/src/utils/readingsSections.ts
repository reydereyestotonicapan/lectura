import { Day } from '../types/api';

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export interface MonthSection {
  /** "YYYY-MM", stable key for the section. */
  key: string;
  /** "Diciembre 2026" */
  title: string;
  data: Day[];
}

/** "2026-12" -> "Diciembre 2026". Built by hand so it does not depend on the engine's Intl data. */
export function monthTitle(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  const name = MONTH_NAMES[Number(month) - 1];
  return name ? `${name} ${year}` : monthKey;
}

/**
 * Groups days by the month of `date_assigned`, keeping the order the API sent
 * (newest first for past readings, soonest first for upcoming ones).
 */
export function groupDaysByMonth(days: Day[]): MonthSection[] {
  const sections: MonthSection[] = [];
  for (const day of days) {
    const key = day.date_assigned.slice(0, 7);
    const last = sections[sections.length - 1];
    if (last && last.key === key) {
      last.data.push(day);
    } else {
      sections.push({ key, title: monthTitle(key), data: [day] });
    }
  }
  return sections;
}

/**
 * Concatenates pages of days without repeating one. A page can repeat a day
 * from the previous page when a new day is published between the two requests.
 */
export function mergeDays(...lists: Day[][]): Day[] {
  const seen = new Set<number>();
  const merged: Day[] = [];
  for (const list of lists) {
    for (const day of list) {
      if (seen.has(day.id)) continue;
      seen.add(day.id);
      merged.push(day);
    }
  }
  return merged;
}

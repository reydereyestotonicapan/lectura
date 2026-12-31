import { parseActivityEnd, parseScheduledAt } from './calendarEvent';

export const TIME_RANGE_SEPARATOR = ' - ';

const ISO_DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

export function formatActivityDate(iso: string): string {
  const match = ISO_DATE_TIME_PATTERN.exec(iso);
  if (!match) {
    return '';
  }

  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

export function formatActivityTime(iso: string): string {
  const match = ISO_DATE_TIME_PATTERN.exec(iso);
  if (!match) {
    return '';
  }

  const [, , , , hour, minute] = match;
  return `${hour}:${minute}`;
}

export function formatActivityTimeRange(startIso: string, endIso: string | null): string {
  const startTime = formatActivityTime(startIso);
  const startDate = parseScheduledAt(startIso);
  if (startDate === null || endIso === null || parseActivityEnd(startDate, endIso) === null) {
    return startTime;
  }

  return `${startTime}${TIME_RANGE_SEPARATOR}${formatActivityTime(endIso)}`;
}

export function shouldShowUnreadIndicator(unreadCount: number): boolean {
  return unreadCount > 0;
}

const WEEKDAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const SHORT_MONTH_NAMES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * "Hoy", "Mañana" or "Martes 29 dic" for the list of activities. Reads the
 * date as written in the ISO string (the church's local date), and compares it
 * with `today` in the phone's local calendar.
 */
export function formatActivityDayLabel(iso: string, today: Date = new Date()): string {
  const match = ISO_DATE_TIME_PATTERN.exec(iso);
  if (!match) {
    return '';
  }

  const [, year, month, day] = match;
  const activityDay = new Date(Number(year), Number(month) - 1, Number(day));
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysAway = Math.round((activityDay.getTime() - startOfToday.getTime()) / MILLISECONDS_PER_DAY);

  if (daysAway === 0) return 'Hoy';
  if (daysAway === 1) return 'Mañana';
  return `${WEEKDAY_NAMES[activityDay.getDay()]} ${Number(day)} ${SHORT_MONTH_NAMES[Number(month) - 1]}`;
}

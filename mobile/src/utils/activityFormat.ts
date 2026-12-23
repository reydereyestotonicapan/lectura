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

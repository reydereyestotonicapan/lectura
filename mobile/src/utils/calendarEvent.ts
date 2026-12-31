import {
  CALENDAR_EVENT_TIME_ZONE,
  DEFAULT_EVENT_DURATION_MILLISECONDS,
  DESCRIPTION_LINE_SEPARATOR,
  GOOGLE_CALENDAR_ACTION,
  GOOGLE_CALENDAR_BASE_URL,
  GOOGLE_DATES_SEPARATOR,
  IOS_MIN_VERSION_WITHOUT_CALENDAR_PERMISSION,
  IOS_PLATFORM,
  MINISTRY_DESCRIPTION_PREFIX,
  UNICODE_REPLACEMENT_CHARACTER,
} from '../constants/calendarEvent';
import {
  GUATEMALA_UTC_OFFSET_HOURS,
  MILLISECONDS_PER_HOUR,
  MILLISECONDS_PER_MINUTE,
} from '../constants/time';
import { Activity } from '../types/api';

export interface CalendarEvent {
  title: string;
  location: string;
  startDate: Date;
  endDate: Date;
  description?: string;
}

export interface ExpoCalendarEventDetails {
  title: string;
  location: string;
  startDate: Date;
  endDate: Date;
  timeZone: string;
  notes?: string;
}

const SCHEDULED_AT_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/;
const UTC_DESIGNATOR = 'Z';
const OFFSET_PATTERN = /^([+-])(\d{2}):?(\d{2})$/;
const LONE_SURROGATE_PATTERN =
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

function parseOffsetMilliseconds(zone: string | undefined): number {
  if (zone === undefined) {
    return GUATEMALA_UTC_OFFSET_HOURS * MILLISECONDS_PER_HOUR;
  }
  if (zone === UTC_DESIGNATOR) {
    return 0;
  }
  const [, sign, hours, minutes] = OFFSET_PATTERN.exec(zone) as RegExpExecArray;
  const offsetMilliseconds =
    Number(hours) * MILLISECONDS_PER_HOUR + Number(minutes) * MILLISECONDS_PER_MINUTE;
  return sign === '-' ? -offsetMilliseconds : offsetMilliseconds;
}

export function parseScheduledAt(scheduledAt: string): Date | null {
  const match = SCHEDULED_AT_PATTERN.exec(scheduledAt.trim());
  if (!match) {
    return null;
  }

  const [, year, month, day, hour, minute, second = '0', zone] = match;
  const wallClock = new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second)),
  );
  const hasValidFields =
    wallClock.getUTCFullYear() === Number(year) &&
    wallClock.getUTCMonth() === Number(month) - 1 &&
    wallClock.getUTCDate() === Number(day) &&
    wallClock.getUTCHours() === Number(hour) &&
    wallClock.getUTCMinutes() === Number(minute) &&
    wallClock.getUTCSeconds() === Number(second);
  if (!hasValidFields) {
    return null;
  }

  return new Date(wallClock.getTime() - parseOffsetMilliseconds(zone));
}

export function parseActivityEnd(startDate: Date, endsAt: string | null): Date | null {
  if (endsAt === null) {
    return null;
  }

  const endDate = parseScheduledAt(endsAt);
  if (endDate === null || endDate.getTime() <= startDate.getTime()) {
    return null;
  }

  return endDate;
}

export function buildCalendarDescription(
  ministry: Activity['ministry'],
  linkUrl: Activity['link_url'],
): string | undefined {
  const lines = [ministry ? `${MINISTRY_DESCRIPTION_PREFIX}${ministry.name}` : null, linkUrl].filter(
    (line): line is string => line !== null && line !== '',
  );
  return lines.length > 0 ? lines.join(DESCRIPTION_LINE_SEPARATOR) : undefined;
}

export function buildCalendarEvent(
  activity: Pick<Activity, 'name' | 'place' | 'scheduled_at' | 'ends_at' | 'link_url' | 'ministry'>,
): CalendarEvent | null {
  const startDate = parseScheduledAt(activity.scheduled_at);
  if (startDate === null) {
    return null;
  }

  return {
    title: activity.name,
    location: activity.place,
    startDate,
    endDate:
      parseActivityEnd(startDate, activity.ends_at) ??
      new Date(startDate.getTime() + DEFAULT_EVENT_DURATION_MILLISECONDS),
    description: buildCalendarDescription(activity.ministry, activity.link_url),
  };
}

function padWithZeros(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

export function formatGoogleCalendarTimestamp(date: Date): string {
  return (
    `${padWithZeros(date.getUTCFullYear(), 4)}${padWithZeros(date.getUTCMonth() + 1, 2)}${padWithZeros(date.getUTCDate(), 2)}` +
    `T${padWithZeros(date.getUTCHours(), 2)}${padWithZeros(date.getUTCMinutes(), 2)}${padWithZeros(date.getUTCSeconds(), 2)}Z`
  );
}

function encodeUrlComponent(value: string): string {
  return encodeURIComponent(value.replace(LONE_SURROGATE_PATTERN, UNICODE_REPLACEMENT_CHARACTER));
}

export function buildGoogleCalendarUrl(event: CalendarEvent): string {
  const dates = [event.startDate, event.endDate]
    .map(formatGoogleCalendarTimestamp)
    .join(GOOGLE_DATES_SEPARATOR);
  const queryParameters = [
    `action=${GOOGLE_CALENDAR_ACTION}`,
    `text=${encodeUrlComponent(event.title)}`,
    `dates=${dates}`,
    `location=${encodeUrlComponent(event.location)}`,
  ];
  if (event.description) {
    queryParameters.push(`details=${encodeUrlComponent(event.description)}`);
  }

  return `${GOOGLE_CALENDAR_BASE_URL}?${queryParameters.join('&')}`;
}

export function toExpoCalendarEventDetails(event: CalendarEvent): ExpoCalendarEventDetails {
  return {
    title: event.title,
    location: event.location,
    startDate: event.startDate,
    endDate: event.endDate,
    timeZone: CALENDAR_EVENT_TIME_ZONE,
    notes: event.description,
  };
}

export function shouldShowAppleCalendarButton(platformOs: string): boolean {
  return platformOs === IOS_PLATFORM;
}

export function requiresCalendarPermission(iosVersion: string | number): boolean {
  const majorVersion = Number.parseInt(String(iosVersion), 10);
  return Number.isNaN(majorVersion) || majorVersion < IOS_MIN_VERSION_WITHOUT_CALENDAR_PERMISSION;
}

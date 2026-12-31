import { GUATEMALA_TIME_ZONE, MILLISECONDS_PER_MINUTE } from './time';

export const DEFAULT_EVENT_DURATION_MINUTES = 60;
export const DEFAULT_EVENT_DURATION_MILLISECONDS =
  DEFAULT_EVENT_DURATION_MINUTES * MILLISECONDS_PER_MINUTE;

export const CALENDAR_EVENT_TIME_ZONE = GUATEMALA_TIME_ZONE;

export const GOOGLE_CALENDAR_BASE_URL = 'https://calendar.google.com/calendar/render';
export const GOOGLE_CALENDAR_ACTION = 'TEMPLATE';
export const GOOGLE_DATES_SEPARATOR = '/';

export const IOS_PLATFORM = 'ios';
export const IOS_MIN_VERSION_WITHOUT_CALENDAR_PERMISSION = 17;

export const MINISTRY_DESCRIPTION_PREFIX = 'Invita: ';
export const DESCRIPTION_LINE_SEPARATOR = '\n';

export const GOOGLE_CALENDAR_BUTTON_LABEL = 'Agregar a Google Calendar';
export const APPLE_CALENDAR_BUTTON_LABEL = 'Agregar a Apple Calendar';
export const CALENDAR_ERROR_MESSAGE = 'No se pudo agregar la actividad al calendario';

export const UNICODE_REPLACEMENT_CHARACTER = '\uFFFD';

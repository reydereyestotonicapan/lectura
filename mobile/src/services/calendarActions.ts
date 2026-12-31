import { Linking, Platform } from 'react-native';
import { CALENDAR_ERROR_MESSAGE } from '../constants/calendarEvent';
import {
  buildGoogleCalendarUrl,
  CalendarEvent,
  requiresCalendarPermission,
  toExpoCalendarEventDetails,
} from '../utils/calendarEvent';

export class CalendarActionError extends Error {
  constructor() {
    super(CALENDAR_ERROR_MESSAGE);
  }
}

export async function openGoogleCalendar(event: CalendarEvent): Promise<void> {
  const url = buildGoogleCalendarUrl(event);
  try {
    // No canOpenURL check: Android 11+ answers false when the Google Calendar
    // app is the verified handler. openURL rejects if nothing can open it.
    await Linking.openURL(url);
  } catch {
    throw new CalendarActionError();
  }
}

export async function addEventToAppleCalendar(event: CalendarEvent): Promise<void> {
  try {
    const Calendar = await import('expo-calendar');
    if (requiresCalendarPermission(Platform.Version)) {
      const { granted } = await Calendar.requestCalendarPermissionsAsync();
      if (!granted) {
        throw new CalendarActionError();
      }
    }
    await Calendar.createEventInCalendarAsync(toExpoCalendarEventDetails(event));
  } catch {
    throw new CalendarActionError();
  }
}

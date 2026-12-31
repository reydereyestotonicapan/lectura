import { formatActivityDayLabel } from '../../utils/activityFormat';

describe('formatActivityDayLabel', () => {
  const today = new Date(2026, 11, 28, 17, 30); // Monday 28 Dec 2026, afternoon

  it('says Hoy for an activity later today', () => {
    expect(formatActivityDayLabel('2026-12-28T19:00:00-06:00', today)).toBe('Hoy');
  });

  it('says Mañana for an activity tomorrow, even early in the morning', () => {
    expect(formatActivityDayLabel('2026-12-29T02:00:00-06:00', today)).toBe('Mañana');
  });

  it('names the weekday, day and month further ahead', () => {
    expect(formatActivityDayLabel('2026-12-30T08:00:00-06:00', today)).toBe('Miércoles 30 dic');
    expect(formatActivityDayLabel('2027-01-03T08:00:00-06:00', today)).toBe('Domingo 3 ene');
  });

  it('returns an empty string for an unreadable date', () => {
    expect(formatActivityDayLabel('not-a-date', today)).toBe('');
  });
});

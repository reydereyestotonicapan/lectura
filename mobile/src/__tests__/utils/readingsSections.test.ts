import { monthSummary, monthTitle } from '../../utils/readingsSections';

describe('monthTitle', () => {
  it('names the month in Spanish with the year', () => {
    expect(monthTitle('2026-12')).toBe('Diciembre 2026');
    expect(monthTitle('2027-01')).toBe('Enero 2027');
  });

  it('returns the key unchanged when it is not a month', () => {
    expect(monthTitle('2026-13')).toBe('2026-13');
  });
});

describe('monthSummary', () => {
  it('shows answered days for past months', () => {
    expect(monthSummary(28, 2, false)).toBe('2 de 28 respondidos');
  });

  it('shows only the number of days for upcoming months', () => {
    expect(monthSummary(31, 0, true)).toBe('31 días');
    expect(monthSummary(1, 0, true)).toBe('1 día');
  });
});

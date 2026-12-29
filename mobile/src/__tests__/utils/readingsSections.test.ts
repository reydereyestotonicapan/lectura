import { groupDaysByMonth, mergeDays, monthTitle } from '../../utils/readingsSections';
import { Day } from '../../types/api';

const day = (id: number, date: string): Day => ({
  id,
  date_assigned: date,
  chapters: `Capítulo ${id}`,
  day_month: date.slice(8, 10) + '/' + date.slice(5, 7),
});

describe('monthTitle', () => {
  it('names the month in Spanish with the year', () => {
    expect(monthTitle('2026-12')).toBe('Diciembre 2026');
    expect(monthTitle('2027-01')).toBe('Enero 2027');
  });
});

describe('groupDaysByMonth', () => {
  it('groups consecutive days of the same month and keeps their order', () => {
    const sections = groupDaysByMonth([
      day(3, '2026-12-02'),
      day(2, '2026-12-01'),
      day(1, '2026-11-30'),
    ]);

    expect(sections.map((s) => s.title)).toEqual(['Diciembre 2026', 'Noviembre 2026']);
    expect(sections[0].data.map((d) => d.id)).toEqual([3, 2]);
    expect(sections[1].data.map((d) => d.id)).toEqual([1]);
  });

  it('returns no sections for no days', () => {
    expect(groupDaysByMonth([])).toEqual([]);
  });
});

describe('mergeDays', () => {
  it('appends pages without repeating a day', () => {
    const merged = mergeDays([day(3, '2026-12-03'), day(2, '2026-12-02')], [day(2, '2026-12-02'), day(1, '2026-12-01')]);
    expect(merged.map((d) => d.id)).toEqual([3, 2, 1]);
  });
});

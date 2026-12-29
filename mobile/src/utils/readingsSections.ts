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

/** "2026-12" -> "Diciembre 2026". Built by hand so it does not depend on the engine's Intl data. */
export function monthTitle(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  const name = MONTH_NAMES[Number(month) - 1];
  return name ? `${name} ${year}` : monthKey;
}

/**
 * The line under a month's name in the accordion. Past months show progress;
 * upcoming ones cannot be answered yet, so they only say how many days they hold.
 */
export function monthSummary(daysCount: number, completedCount: number, upcoming: boolean): string {
  if (upcoming) {
    return daysCount === 1 ? '1 día' : `${daysCount} días`;
  }
  return `${completedCount} de ${daysCount} respondidos`;
}

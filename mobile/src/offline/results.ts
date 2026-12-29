import client from '../api/client';
import { PaginatedResponse, UserResponse } from '../types/api';
import { answeredDaysByDate } from './bundle';
import { writeJson } from './store';

const MAX_PAGES = 15;

/** Where a day's results are kept; getResponses reads the same key offline. */
export function resultsKey(dayId: number, page: number): string {
  return `responses:day:${dayId}:${page}`;
}

/**
 * Keep the results of every kept day the user answered, so "Ver resultados"
 * opens offline. GET /responses lists them newest day first, 20 at a time, so
 * a few pages cover the kept days; each day is saved as its own first page.
 */
export async function keepResults(): Promise<void> {
  const { ids, from } = await answeredDaysByDate();
  if (ids.size === 0) return;

  const byDay = new Map<number, UserResponse[]>();
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data } = await client.get<PaginatedResponse<UserResponse>>('/responses', { params: { page } });
    let reachedOlder = false;
    for (const response of data.data) {
      const date = String(response.date).slice(0, 10);
      if (from && date < from) {
        reachedOlder = true;
        break;
      }
      const dayId = ids.get(date);
      if (dayId === undefined) continue;
      byDay.set(dayId, [...(byDay.get(dayId) ?? []), response]);
    }
    if (reachedOlder || page >= data.meta.last_page) break;
  }

  await Promise.all(
    [...byDay].map(([dayId, responses]) =>
      writeJson(resultsKey(dayId, 1), {
        data: responses,
        meta: { current_page: 1, last_page: 1, per_page: responses.length, total: responses.length },
      })
    )
  );
}

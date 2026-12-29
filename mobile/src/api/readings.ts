import client from './client';
import { Day, Question, PaginatedResponse, UserResponse } from '../types/api';
import { dayFromBundle, dayViewFromBundle, keepDay, questionsFromBundle } from '../offline/bundle';
import { pendingAnswerIds } from '../offline/outbox';
import { resultsKey } from '../offline/results';
import { isNetworkError, withOfflineCopy } from '../offline/store';

/** Count answers given offline (not sent yet) as answered. */
async function withPendingAnswers(day: Day): Promise<Day> {
  const pending = (await pendingAnswerIds(day.id)).length;
  if (pending === 0) return day;
  const total = day.questions_count ?? pending;
  return { ...day, answered_count: Math.min(total, (day.answered_count ?? 0) + pending) };
}

export async function getToday(): Promise<Day> {
  const { data } = await client.get('/readings/today');
  return data.data;
}

export type ReadingsScope = 'past' | 'upcoming';

export async function getReadings(page = 1, scope: ReadingsScope = 'past'): Promise<PaginatedResponse<Day>> {
  const { data } = await client.get('/readings', { params: { page, scope } });
  return data;
}

export interface ReadingMonth {
  month: string; // "YYYY-MM"
  days_count: number;
  completed_count: number;
}

/** Months with readings in the scope, in display order, with the user's completed days. */
export async function getReadingMonths(scope: ReadingsScope): Promise<ReadingMonth[]> {
  return withOfflineCopy(`readings:months:${scope}`, async () => {
    const { data } = await client.get('/readings/months', { params: { scope } });
    return data.data;
  });
}

/** Every reading day of one month ("YYYY-MM") within the scope. */
export async function getReadingsForMonth(month: string, scope: ReadingsScope): Promise<Day[]> {
  const days = await withOfflineCopy<Day[]>(`readings:month:${scope}:${month}`, async () => {
    const { data } = await client.get('/readings', { params: { month, scope } });
    return data.data;
  });
  return Promise.all(days.map(withPendingAnswers));
}

export type AwardCategory = 'bronze' | 'silver' | 'gold';

export interface MonthlyProgress {
  month: string; // "YYYY-MM"
  days_answered: number;
  days_in_month: number;
  category: AwardCategory;
  silver_threshold: number;
  gold_threshold: number;
}

export async function getMonthlyProgress(): Promise<MonthlyProgress> {
  return withOfflineCopy('readings:progress', async () => {
    const { data } = await client.get('/readings/progress');
    return data;
  });
}

export async function getReading(id: number): Promise<Day> {
  try {
    const { data } = await client.get(`/readings/${id}`);
    keepDay(data.data);
    return withPendingAnswers(data.data);
  } catch (error) {
    const kept = isNetworkError(error) ? await dayFromBundle(id) : null;
    if (!kept) throw error;
    return kept; // the kept copy already counts answers queued offline
  }
}

export interface DayView {
  day: Day;
  prevDate: string | null;
  nextDate: string | null;
}

/**
 * Fetch a day's reading by date (defaults to today when omitted), plus the
 * adjacent plan dates for prev/next navigation.
 */
export async function getDayView(date?: string): Promise<DayView> {
  const path = date ? `/readings/by-date/${date}` : '/readings/by-date';
  try {
    const { data } = await client.get(path);
    keepDay(data.data);
    return { day: await withPendingAnswers(data.data), prevDate: data.prev_date, nextDate: data.next_date };
  } catch (error) {
    // Offline: today means the phone's date.
    const kept = isNetworkError(error) ? await dayViewFromBundle(date) : null;
    if (!kept) throw error;
    return kept; // the kept copy already counts answers queued offline
  }
}

export interface QuestionsResponse {
  questions: Question[];
  allAnswered: boolean;
}

export async function getQuestions(dayId: number): Promise<QuestionsResponse> {
  let result: QuestionsResponse;
  try {
    const { data } = await client.get(`/readings/${dayId}/questions`);
    result = { questions: data.data, allAnswered: data.all_answered ?? false };
  } catch (error) {
    const kept = isNetworkError(error) ? await questionsFromBundle(dayId) : null;
    if (!kept) throw error;
    result = kept;
  }
  // Questions answered offline wait to be sent; don't ask them again.
  const pending = new Set(await pendingAnswerIds(dayId));
  if (pending.size === 0) return result;
  const questions = result.questions.filter((q) => !pending.has(q.id));
  return { questions, allAnswered: questions.length === 0 };
}

export async function getResponses(page = 1, dayId?: number): Promise<PaginatedResponse<UserResponse>> {
  const request = async () => {
    const { data } = await client.get('/responses', { params: { page, day: dayId } });
    return data as PaginatedResponse<UserResponse>;
  };
  // A day's results are kept so they open again offline.
  return dayId === undefined ? request() : withOfflineCopy(resultsKey(dayId, page), request);
}

export interface ResultDay {
  id: number;
  date_assigned: string;
  day_month: string;
  chapters: string;
  answered_count: number;
  correct_count: number;
  pending_count: number;
}

export async function getResultDays(page = 1): Promise<PaginatedResponse<ResultDay>> {
  const { data } = await client.get('/results/days', { params: { page } });
  return data;
}

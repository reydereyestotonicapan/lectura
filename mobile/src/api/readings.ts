import client from './client';
import { Day, Question, PaginatedResponse, UserResponse } from '../types/api';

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
  const { data } = await client.get('/readings/months', { params: { scope } });
  return data.data;
}

/** Every reading day of one month ("YYYY-MM") within the scope. */
export async function getReadingsForMonth(month: string, scope: ReadingsScope): Promise<Day[]> {
  const { data } = await client.get('/readings', { params: { month, scope } });
  return data.data;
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
  const { data } = await client.get('/readings/progress');
  return data;
}

export async function getReading(id: number): Promise<Day> {
  const { data } = await client.get(`/readings/${id}`);
  return data.data;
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
  const { data } = await client.get(path);
  return { day: data.data, prevDate: data.prev_date, nextDate: data.next_date };
}

export interface QuestionsResponse {
  questions: Question[];
  allAnswered: boolean;
}

export async function getQuestions(dayId: number): Promise<QuestionsResponse> {
  const { data } = await client.get(`/readings/${dayId}/questions`);
  return {
    questions: data.data,
    allAnswered: data.all_answered ?? false,
  };
}

export async function getResponses(page = 1, dayId?: number): Promise<PaginatedResponse<UserResponse>> {
  const { data } = await client.get('/responses', { params: { page, day: dayId } });
  return data;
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

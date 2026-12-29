import client from '../api/client';
import { Day, Question } from '../types/api';
import { ChapterWithProgress } from '../types/chapter';
import { localDateString } from '../utils/date';
import { readJson, writeJson } from './store';

/**
 * The reading days kept on the phone: from the start of last month through
 * the next eight days, as GET /readings/offline returns them. Screens fall
 * back to it when there is no connection, and successful requests write their
 * fresh data back into it.
 */
export interface OfflineDay {
  day: Day;
  chapters: ChapterWithProgress[];
  answered_question_ids: number[];
}

interface Bundle {
  days: OfflineDay[];
  before_date: string | null;
  after_date: string | null;
  saved_at: number;
  /** Who it was downloaded for ('guest' or the user id): read marks are per user. */
  owner: string;
}

const KEY = 'bundle';
let memory: Bundle | null = null;

async function load(): Promise<Bundle | null> {
  if (!memory) memory = await readJson<Bundle>(KEY);
  return memory;
}

async function save(bundle: Bundle): Promise<void> {
  memory = bundle;
  await writeJson(KEY, bundle);
}

export function forgetBundle(): void {
  memory = null;
}

export async function downloadBundle(owner: string): Promise<void> {
  const { data } = await client.get('/readings/offline');
  await save({
    days: data.data,
    before_date: data.before_date,
    after_date: data.after_date,
    saved_at: Date.now(),
    owner,
  });
}

/** Milliseconds since the bundle was downloaded for this owner; Infinity otherwise. */
export async function bundleAge(owner: string): Promise<number> {
  const bundle = await load();
  return bundle && bundle.owner === owner ? Date.now() - bundle.saved_at : Infinity;
}

export interface OfflineDayView {
  day: Day;
  prevDate: string | null;
  nextDate: string | null;
}

/** The kept day for a date (today when omitted), with its neighbours. */
export async function dayViewFromBundle(date?: string): Promise<OfflineDayView | null> {
  const bundle = await load();
  if (!bundle) return null;
  const target = date ?? localDateString();
  const index = bundle.days.findIndex((d) => d.day.date_assigned === target);
  if (index === -1) return null;
  const last = bundle.days.length - 1;
  return {
    day: bundle.days[index].day,
    prevDate: index > 0 ? bundle.days[index - 1].day.date_assigned : bundle.before_date,
    nextDate: index < last ? bundle.days[index + 1].day.date_assigned : bundle.after_date,
  };
}

async function find(dayId: number): Promise<OfflineDay | null> {
  const bundle = await load();
  return bundle?.days.find((d) => d.day.id === dayId) ?? null;
}

export async function dayFromBundle(dayId: number): Promise<Day | null> {
  return (await find(dayId))?.day ?? null;
}

export async function chaptersFromBundle(dayId: number): Promise<ChapterWithProgress[] | null> {
  return (await find(dayId))?.chapters ?? null;
}

/** The kept questions of a day that the user has not answered yet. */
export async function questionsFromBundle(
  dayId: number
): Promise<{ questions: Question[]; allAnswered: boolean } | null> {
  const entry = await find(dayId);
  if (!entry) return null;
  const answered = new Set(entry.answered_question_ids);
  const questions = (entry.day.questions ?? []).filter((q) => !answered.has(q.id));
  return { questions, allAnswered: questions.length === 0 && answered.size > 0 };
}

async function update(dayId: number, change: (entry: OfflineDay) => OfflineDay): Promise<void> {
  const bundle = await load();
  if (!bundle) return;
  const index = bundle.days.findIndex((d) => d.day.id === dayId);
  if (index === -1) return;
  const days = [...bundle.days];
  days[index] = change(days[index]);
  await save({ ...bundle, days });
}

/** Keep a day the server just returned (its questions stay if it has none). */
export async function keepDay(day: Day): Promise<void> {
  await update(day.id, (entry) => ({
    ...entry,
    day: { ...entry.day, ...day, questions: day.questions ?? entry.day.questions },
  }));
}

export async function keepChapters(dayId: number, chapters: ChapterWithProgress[]): Promise<void> {
  await update(dayId, (entry) => ({ ...entry, chapters }));
}

export async function keepChapterRead(chapterId: number, isRead: boolean): Promise<void> {
  const bundle = await load();
  const entry = bundle?.days.find((d) => d.chapters.some((c) => c.id === chapterId));
  if (!entry) return;
  await update(entry.day.id, (e) => ({
    ...e,
    chapters: e.chapters.map((c) =>
      c.id === chapterId ? { ...c, is_read: isRead, read_at: isRead ? new Date().toISOString() : null } : c
    ),
  }));
}

/** Record answered questions so the day shows as done while offline. */
export async function keepAnswered(dayId: number, questionIds: number[]): Promise<void> {
  await update(dayId, (entry) => {
    const answered = Array.from(new Set([...entry.answered_question_ids, ...questionIds]));
    return {
      ...entry,
      answered_question_ids: answered,
      day: { ...entry.day, answered_count: Math.min(answered.length, entry.day.questions_count ?? answered.length) },
    };
  });
}

/** Kept days answered by the user, by date, and the first kept date. */
export async function answeredDaysByDate(): Promise<{ ids: Map<string, number>; from: string | null }> {
  const bundle = await load();
  const ids = new Map<string, number>();
  bundle?.days
    .filter((d) => d.answered_question_ids.length > 0)
    .forEach((d) => ids.set(d.day.date_assigned, d.day.id));
  return { ids, from: bundle?.before_date ?? null };
}

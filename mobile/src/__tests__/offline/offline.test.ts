/**
 * Offline mode: kept copies, the queue of changes made offline, and the
 * fallbacks in the API layer. The HTTP client is mocked; AsyncStorage uses
 * the library's in-memory mock.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// kidsReadings only uses axios.isAxiosError; the real module's fetch adapter breaks under jest.
jest.mock('axios', () => {
  const isAxiosError = (e: any) => !!e?.isAxiosError;
  return { __esModule: true, default: { isAxiosError }, isAxiosError };
});

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockDelete = jest.fn();
jest.mock('../../api/client', () => ({
  __esModule: true,
  default: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { withOfflineCopy } from '../../offline/store';
import { downloadBundle } from '../../offline/bundle';
import { flushOutbox, pendingAnswerIds, queueAnswers } from '../../offline/outbox';
import { clearOfflineData } from '../../offline/sync';
import { getDayView, getQuestions, getResponses } from '../../api/readings';
import { keepResults } from '../../offline/results';
import { submitOrQueueAnswers } from '../../api/answers';
import { getChaptersWithProgress, markChapterRead } from '../../api/chapters';
import { getActivities, getActivity } from '../../api/activities';
import { getCurrentKidsReading, getKidsReading, getKidsReadings } from '../../api/kidsReadings';

const networkError = () => Object.assign(new Error('Network Error'), { isAxiosError: true });
const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response: { status } });

const question = (id: number) => ({ id, description: `Pregunta ${id}`, answers: [{ id: id * 10, description: 'a' }] });
const day = (id: number, date: string, questionIds: number[]) => ({
  id,
  date_assigned: date,
  chapters: 'Proverbios 1',
  day_month: '1',
  questions: questionIds.map(question),
  questions_count: questionIds.length,
  answered_count: 0,
});
const chapter = (id: number, dayId: number, isRead = false) => ({
  id,
  day_id: dayId,
  book: 'Proverbios',
  chapter_number: id,
  verse_start: null,
  verse_end: null,
  order: id,
  display_name: `Proverbios ${id}`,
  youversion_reference: 'PRO.1',
  biblegateway_url: '',
  youtube_link: null,
  is_read: isRead,
  read_at: null,
});

async function keepTwoDays() {
  mockGet.mockResolvedValueOnce({
    data: {
      data: [
        { day: day(1, '2026-12-28', [11, 12]), chapters: [chapter(101, 1, true)], answered_question_ids: [11] },
        { day: day(2, '2026-12-29', [21]), chapters: [chapter(201, 2)], answered_question_ids: [] },
      ],
      before_date: '2026-12-27',
      after_date: null,
    },
  });
  await downloadBundle('user');
}

beforeEach(async () => {
  jest.clearAllMocks();
  await clearOfflineData();
  await AsyncStorage.clear();
});

describe('withOfflineCopy', () => {
  it('returns the last kept result when there is no connection', async () => {
    await withOfflineCopy('k', async () => ['fresh']);
    await expect(withOfflineCopy('k', () => Promise.reject(networkError()))).resolves.toEqual(['fresh']);
  });

  it('rethrows server errors and network errors with nothing kept', async () => {
    await withOfflineCopy('k', async () => 'kept');
    await expect(withOfflineCopy('k', () => Promise.reject(httpError(404)))).rejects.toThrow('HTTP 404');
    await expect(withOfflineCopy('other', () => Promise.reject(networkError()))).rejects.toThrow('Network Error');
  });
});

describe('reading days offline', () => {
  it('serves a kept day by date with its neighbours, using the plan edges', async () => {
    await keepTwoDays();
    mockGet.mockRejectedValue(networkError());

    await expect(getDayView('2026-12-28')).resolves.toMatchObject({
      day: { id: 1 },
      prevDate: '2026-12-27',
      nextDate: '2026-12-29',
    });
    await expect(getDayView('2027-03-01')).rejects.toThrow('Network Error');
  });

  it('asks only the questions not answered yet', async () => {
    await keepTwoDays();
    mockGet.mockRejectedValue(networkError());

    const { questions, allAnswered } = await getQuestions(1);
    expect(questions.map((q) => q.id)).toEqual([12]);
    expect(allAnswered).toBe(false);
  });
});

describe('answers given offline', () => {
  it('queues them, marks the day answered, then sends them when back online', async () => {
    await keepTwoDays();
    mockPost.mockRejectedValueOnce(networkError());

    const outcome = await submitOrQueueAnswers(2, [{ question_id: 21, answer_id: 210 }]);
    expect(outcome).toEqual({ status: 'queued' });
    expect(await pendingAnswerIds(2)).toEqual([21]);

    mockGet.mockRejectedValue(networkError());
    await expect(getQuestions(2)).resolves.toEqual({ questions: [], allAnswered: true });
    expect((await getDayView('2026-12-29')).day.answered_count).toBe(1);

    mockPost.mockResolvedValueOnce({ data: {} });
    await expect(flushOutbox()).resolves.toBe(1);
    expect(mockPost).toHaveBeenLastCalledWith('/readings/2/answers', { answers: [{ question_id: 21, answer_id: 210 }] });
    expect(await pendingAnswerIds(2)).toEqual([]);
  });

  it('counts queued answers on a day the server returns', async () => {
    await queueAnswers(2, [{ question_id: 21, answer_id: 210 }]);
    mockGet.mockResolvedValueOnce({ data: { data: day(2, '2026-12-29', [21]), prev_date: null, next_date: null } });

    expect((await getDayView('2026-12-29')).day.answered_count).toBe(1);
  });
});

describe('flushOutbox', () => {
  it('keeps everything when the server cannot be reached', async () => {
    await queueAnswers(1, [{ question_id: 12, answer_id: 120 }]);
    mockPost.mockRejectedValueOnce(networkError());

    await expect(flushOutbox()).resolves.toBe(0);
    expect(await pendingAnswerIds(1)).toEqual([12]);
  });

  it('drops a change the server rejects and sends the rest', async () => {
    await queueAnswers(1, [{ question_id: 12, answer_id: 120 }]);
    await queueAnswers(2, [{ question_id: 21, answer_id: 210 }]);
    mockPost.mockRejectedValueOnce(httpError(422)).mockResolvedValueOnce({ data: {} });

    await expect(flushOutbox()).resolves.toBe(1);
    expect(await pendingAnswerIds(1)).toEqual([]);
    expect(await pendingAnswerIds(2)).toEqual([]);
  });
});

describe('chapter marks offline', () => {
  it('keeps the mark and shows it, then sends it', async () => {
    await keepTwoDays();
    mockPost.mockRejectedValueOnce(networkError());
    await markChapterRead(201);

    mockGet.mockRejectedValue(networkError());
    const kept = await getChaptersWithProgress(2);
    expect(kept.day_chapters[0].is_read).toBe(true);
    expect(kept.progress_count).toBe(1);

    mockPost.mockResolvedValueOnce({ data: { data: {} } });
    await expect(flushOutbox()).resolves.toBe(1);
    expect(mockPost).toHaveBeenLastCalledWith('/chapters/201/progress');
  });
});

describe('Actividades offline', () => {
  it('opens an activity from the kept list when its detail was never opened', async () => {
    mockGet.mockResolvedValueOnce({ data: { data: [{ id: 7, name: 'Vigilia' }, { id: 8, name: 'Retiro' }] } });
    await getActivities();

    mockGet.mockRejectedValue(networkError());
    await expect(getActivities()).resolves.toHaveLength(2);
    await expect(getActivity(8)).resolves.toMatchObject({ name: 'Retiro' });
    await expect(getActivity(99)).rejects.toThrow('Network Error');
  });
});

describe('Niños offline', () => {
  const reading = (id: number) => ({ id, title: `Lectura ${id}` });

  it('serves the kept current week, list and a reading from them', async () => {
    mockGet
      .mockResolvedValueOnce({ data: { data: reading(3) } })
      .mockResolvedValueOnce({ data: { data: [reading(3), reading(2)], meta: { current_page: 1, last_page: 1 } } });
    await getCurrentKidsReading();
    await getKidsReadings(1);

    mockGet.mockRejectedValue(networkError());
    await expect(getCurrentKidsReading()).resolves.toMatchObject({ id: 3 });
    await expect(getKidsReadings(1)).resolves.toMatchObject({ data: [{ id: 3 }, { id: 2 }] });
    await expect(getKidsReading(2)).resolves.toMatchObject({ title: 'Lectura 2' });
  });

  it('shows the kept list without a current week when none was kept', async () => {
    mockGet
      .mockRejectedValueOnce(httpError(404))
      .mockResolvedValueOnce({ data: { data: [reading(2)], meta: { current_page: 1, last_page: 1 } } });
    await expect(getCurrentKidsReading()).resolves.toBeNull();
    await getKidsReadings(1);

    mockGet.mockRejectedValue(networkError());
    await expect(getCurrentKidsReading()).resolves.toBeNull();
  });
});

describe('results offline', () => {
  const response = (id: number, date: string) => ({
    id,
    status: 'Correcta',
    question: `Pregunta ${id}`,
    your_answer: 'a',
    correct_answer: 'a',
    team_comment: null,
    day_month: '1',
    chapters: 'Proverbios 1',
    date: `${date}T00:00:00.000000Z`,
    created_at: '2026-12-28T12:00:00.000Z',
  });

  it('reopens results seen online', async () => {
    const page = { data: [response(1, '2026-12-28')], meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 } };
    mockGet.mockResolvedValueOnce({ data: page });
    await getResponses(1, 1);
    mockGet.mockRejectedValueOnce(networkError());
    expect(await getResponses(1, 1)).toEqual(page);
  });

  it('keeps the results of answered kept days, stopping at older days', async () => {
    await keepTwoDays();
    mockGet.mockResolvedValueOnce({
      data: {
        data: [response(5, '2026-12-28'), response(4, '2026-12-28'), response(3, '2026-12-20')],
        meta: { current_page: 1, last_page: 3, per_page: 20, total: 50 },
      },
    });
    await keepResults();
    expect(mockGet).toHaveBeenCalledTimes(2); // bundle + one page of responses

    mockGet.mockRejectedValueOnce(networkError());
    const kept = await getResponses(1, 1);
    expect(kept.data.map((r) => r.id)).toEqual([5, 4]);
    expect(kept.meta.last_page).toBe(1);
  });
});

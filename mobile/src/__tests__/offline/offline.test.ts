/**
 * Offline mode: kept copies, the queue of changes made offline, and the
 * fallbacks in the API layer. The HTTP client is mocked; AsyncStorage uses
 * the library's in-memory mock.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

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
import { getDayView, getQuestions } from '../../api/readings';
import { submitOrQueueAnswers } from '../../api/answers';
import { getChaptersWithProgress, markChapterRead } from '../../api/chapters';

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

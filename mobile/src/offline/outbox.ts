import client from '../api/client';
import { keepAnswered, keepChapterRead } from './bundle';
import { isNetworkError, readJson, writeJson } from './store';

/**
 * Changes made without a connection, sent in order once it is back. Both kinds
 * are safe to send twice: the server skips questions already answered and
 * treats read/unread marks as set-to-state.
 */
export interface AnswerPayload {
  question_id: number;
  answer_id?: number;
  comment_user?: string;
}

type Item =
  | { kind: 'answers'; dayId: number; answers: AnswerPayload[]; queuedAt: string }
  | { kind: 'chapter'; chapterId: number; read: boolean; queuedAt: string };

const KEY = 'outbox';
let memory: Item[] | null = null;
const listeners = new Set<(count: number) => void>();

async function load(): Promise<Item[]> {
  if (!memory) memory = (await readJson<Item[]>(KEY)) ?? [];
  return memory;
}

async function save(items: Item[]): Promise<void> {
  memory = items;
  await writeJson(KEY, items);
  listeners.forEach((listener) => listener(items.length));
}

export function subscribeToOutbox(listener: (count: number) => void): () => void {
  listeners.add(listener);
  load().then((items) => listener(items.length));
  return () => {
    listeners.delete(listener);
  };
}

export function forgetOutbox(): void {
  memory = null;
  listeners.forEach((listener) => listener(0));
}

export async function queueAnswers(dayId: number, answers: AnswerPayload[]): Promise<void> {
  const items = await load();
  await save([...items, { kind: 'answers', dayId, answers, queuedAt: new Date().toISOString() }]);
  await keepAnswered(dayId, answers.map((a) => a.question_id));
}

export async function queueChapterMark(chapterId: number, read: boolean): Promise<void> {
  // Only the last mark of a chapter matters.
  const items = (await load()).filter((i) => !(i.kind === 'chapter' && i.chapterId === chapterId));
  await save([...items, { kind: 'chapter', chapterId, read, queuedAt: new Date().toISOString() }]);
  await keepChapterRead(chapterId, read);
}

/** Forget a queued mark once the same chapter was marked online. */
export async function dropChapterMark(chapterId: number): Promise<void> {
  const items = await load();
  if (items.some((i) => i.kind === 'chapter' && i.chapterId === chapterId)) {
    await save(items.filter((i) => !(i.kind === 'chapter' && i.chapterId === chapterId)));
  }
}

/** Question ids of a day that are answered but not sent yet. */
export async function pendingAnswerIds(dayId: number): Promise<number[]> {
  return (await load())
    .filter((i): i is Extract<Item, { kind: 'answers' }> => i.kind === 'answers' && i.dayId === dayId)
    .flatMap((i) => i.answers.map((a) => a.question_id));
}

/** Read marks not sent yet, by chapter id. */
export async function pendingChapterMarks(): Promise<Map<number, boolean>> {
  const marks = new Map<number, boolean>();
  for (const item of await load()) {
    if (item.kind === 'chapter') marks.set(item.chapterId, item.read);
  }
  return marks;
}

async function send(item: Item): Promise<void> {
  if (item.kind === 'answers') {
    await client.post(`/readings/${item.dayId}/answers`, { answers: item.answers });
  } else if (item.read) {
    await client.post(`/chapters/${item.chapterId}/progress`);
  } else {
    await client.delete(`/chapters/${item.chapterId}/progress`);
  }
}

/**
 * Send what is queued, oldest first. Stops at the first item that cannot
 * reach the server (or hits a server error) and keeps it for the next try.
 * An item the server rejects (4xx) can never succeed, so it is dropped.
 * Returns how many items were sent.
 */
export async function flushOutbox(): Promise<number> {
  let sent = 0;
  for (;;) {
    const items = await load();
    if (items.length === 0) return sent;
    const first = items[0];
    try {
      await send(first);
      sent++;
    } catch (error: any) {
      const status = error?.response?.status;
      if (isNetworkError(error) || !status || status >= 500 || status === 401) return sent;
      console.warn('Dropping a queued change the server rejected', first.kind, status);
    }
    // Re-read: something may have been queued while this item was sending.
    await save((await load()).filter((i) => i !== first));
  }
}

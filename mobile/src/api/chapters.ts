import client from './client';
import { DayWithChapters } from '../types/chapter';
import { chaptersFromBundle, dayFromBundle, keepChapterRead, keepChapters } from '../offline/bundle';
import { dropChapterMark, pendingChapterMarks, queueChapterMark } from '../offline/outbox';
import { isNetworkError } from '../offline/store';

/**
 * Fetch all chapters with progress for a specific day
 * @param dayId - The ID of the day to fetch chapters for
 * @returns DayWithChapters containing chapters with user's progress
 */
export async function getChaptersWithProgress(dayId: number): Promise<DayWithChapters> {
  let result: DayWithChapters;
  try {
    const { data } = await client.get(`/readings/${dayId}/chapters`);
    result = data.data;
    keepChapters(dayId, result.day_chapters);
  } catch (error) {
    const [day, chapters] = await Promise.all([dayFromBundle(dayId), chaptersFromBundle(dayId)]);
    if (!isNetworkError(error) || !day || !chapters) throw error;
    result = { ...day, day_chapters: chapters, progress_count: 0, total_chapters: chapters.length };
  }
  // Marks made offline and not sent yet win over what the server knows.
  const pending = await pendingChapterMarks();
  const dayChapters = result.day_chapters.map((c) =>
    pending.has(c.id) ? { ...c, is_read: pending.get(c.id)!, read_at: pending.get(c.id) ? c.read_at ?? new Date().toISOString() : null } : c
  );
  return {
    ...result,
    day_chapters: dayChapters,
    progress_count: dayChapters.filter((c) => c.is_read).length,
  };
}

/**
 * Mark a chapter as read for the authenticated user
 * @param chapterId - The ID of the chapter to mark as read
 * @returns Progress record with id, day_chapter_id, and read_at timestamp
 */
export async function markChapterRead(chapterId: number): Promise<{ id: number; day_chapter_id: number; read_at: string }> {
  try {
    const { data } = await client.post(`/chapters/${chapterId}/progress`);
    await dropChapterMark(chapterId);
    keepChapterRead(chapterId, true);
    return data.data;
  } catch (error) {
    if (!isNetworkError(error)) throw error;
    // No connection: keep the mark and send it later.
    await queueChapterMark(chapterId, true);
    return { id: 0, day_chapter_id: chapterId, read_at: new Date().toISOString() };
  }
}

/**
 * Mark a chapter as unread for the authenticated user
 * @param chapterId - The ID of the chapter to mark as unread
 * @returns boolean indicating success
 */
export async function markChapterUnread(chapterId: number): Promise<boolean> {
  try {
    const { data } = await client.delete(`/chapters/${chapterId}/progress`);
    await dropChapterMark(chapterId);
    keepChapterRead(chapterId, false);
    return data.success;
  } catch (error) {
    if (!isNetworkError(error)) throw error;
    await queueChapterMark(chapterId, false);
    return true;
  }
}

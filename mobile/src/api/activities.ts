import client from './client';
import { isNetworkError, readJson, withOfflineCopy, writeJson } from '../offline/store';
import { Activity, ActivityReadResult, UnreadActivitiesSummary } from '../types/api';

/**
 * Fetch all activities, most recent first, with the read state of the authenticated user
 * @returns List of activities
 */
export async function getActivities(): Promise<Activity[]> {
  return withOfflineCopy('activities', async () => {
    const { data } = await client.get('/activities');
    return data.data;
  });
}

/**
 * Fetch a single activity by ID
 * @param id - Activity ID
 * @returns Activity details
 */
export async function getActivity(id: number): Promise<Activity> {
  try {
    const { data } = await client.get(`/activities/${id}`);
    writeJson(`activity:${id}`, data.data);
    return data.data;
  } catch (error) {
    if (!isNetworkError(error)) throw error;
    // Offline: the activity as last opened, or as the kept list shows it
    // (list and detail return the same fields).
    const kept =
      (await readJson<Activity>(`activity:${id}`)) ??
      (await readJson<Activity[]>('activities'))?.find((a) => a.id === id);
    if (!kept) throw error;
    return kept;
  }
}

/**
 * Fetch the unread activities summary for the authenticated user
 * @returns Unread count and whether any activity is unread
 */
export async function getUnreadActivitiesSummary(): Promise<UnreadActivitiesSummary> {
  const { data } = await client.get('/activities/unread-count');
  return data.data;
}

/**
 * Mark an activity as read for the authenticated user
 * @param id - Activity ID
 * @returns Read record with id, is_read and read_at timestamp
 */
export async function markActivityAsRead(id: number): Promise<ActivityReadResult> {
  const { data } = await client.post(`/activities/${id}/read`);
  return data.data;
}

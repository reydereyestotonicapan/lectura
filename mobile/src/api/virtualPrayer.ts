import client from './client';
import { VirtualPrayerStatus } from '../types/api';

/**
 * Fetch the current virtual prayer status, evaluated by the server
 * @returns Whether the prayer is open, the meeting URL and the schedule message
 */
export async function getVirtualPrayerStatus(): Promise<VirtualPrayerStatus> {
  const { data } = await client.get('/virtual-prayer');
  return data.data;
}

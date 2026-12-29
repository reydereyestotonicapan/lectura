import client from './client';
import { withOfflineCopy } from '../offline/store';
import { UserSettings, BibleSource } from '../types/chapter';

export async function getSettings(): Promise<UserSettings> {
  return withOfflineCopy('settings', async () => {
    const response = await client.get('/settings');
    return response.data.data;
  });
}

export async function updateSettings(settings: Partial<{ bible_source: BibleSource; bible_version: string; notification_time: string; notifications_enabled: boolean }>): Promise<UserSettings> {
  const response = await client.put('/settings', settings);
  return response.data.data;
}

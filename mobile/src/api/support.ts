import client from './client';
import { SupportInfo } from '../types/api';

/**
 * Fetch the support contact served by the backend, so the number can change
 * without publishing a new app version.
 */
export async function getSupportInfo(): Promise<SupportInfo> {
  const { data } = await client.get('/support');
  return data.data;
}

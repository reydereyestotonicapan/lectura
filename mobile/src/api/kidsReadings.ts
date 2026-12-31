import axios from 'axios';
import client from './client';
import { KidsReading, PaginatedResponse } from '../types/api';
import { isNetworkError, readJson, withOfflineCopy, writeJson } from '../offline/store';

/**
 * Fetch paginated list of published kids readings
 * @param page - Page number (defaults to 1)
 * @returns Paginated response with kids readings
 */
export async function getKidsReadings(page = 1): Promise<PaginatedResponse<KidsReading>> {
  return withOfflineCopy(`kids:list:${page}`, async () => {
    const { data } = await client.get('/kids-readings', { params: { page } });
    return data;
  });
}

/**
 * Fetch a single kids reading by ID
 * @param id - Reading ID
 * @returns Kids reading details
 */
export async function getKidsReading(id: number): Promise<KidsReading> {
  try {
    const { data } = await client.get(`/kids-readings/${id}`);
    writeJson(`kids:reading:${id}`, data.data);
    return data.data;
  } catch (error) {
    if (!isNetworkError(error)) throw error;
    // Offline: as last opened, or as the kept current week / first page show it.
    const current = await readJson<KidsReading>('kids:current');
    const firstPage = await readJson<PaginatedResponse<KidsReading>>('kids:list:1');
    const kept =
      (await readJson<KidsReading>(`kids:reading:${id}`)) ??
      (current?.id === id ? current : undefined) ??
      firstPage?.data.find((r) => r.id === id);
    if (!kept) throw error;
    return kept;
  }
}

/**
 * Fetch the current week's kids reading
 * Returns null if no published readings exist (handles 404 gracefully)
 * @returns Current kids reading or null
 */
export async function getCurrentKidsReading(): Promise<KidsReading | null> {
  try {
    const { data } = await client.get('/kids-readings/current');
    writeJson('kids:current', data.data);
    return data.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    if (isNetworkError(error)) {
      const kept = await readJson<KidsReading>('kids:current');
      if (kept) return kept;
      // A kept list but no kept current week: show the list without it.
      if (await readJson('kids:list:1')) return null;
    }
    throw error;
  }
}

/**
 * Get the signed download URL for a kids reading's PDF
 * @param id - Reading ID
 * @returns Signed S3 URL for PDF download
 */
export async function getKidsReadingDownloadUrl(id: number): Promise<string> {
  const { data } = await client.get(`/kids-readings/${id}/download`);
  return data.url;
}

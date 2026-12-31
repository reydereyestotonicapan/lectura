import { Directory, File, Paths } from 'expo-file-system';
import { getKidsReadingDownloadUrl } from '../api/kidsReadings';
import { isNetworkError } from './store';

// Worksheets are kept on the phone as `<reading id>-<file name in S3>`. Each
// upload gets a new S3 name, so a replaced worksheet is downloaded again.
function folder(): Directory {
  const dir = new Directory(Paths.document, 'kids-pdf');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function keptFiles(id: number): File[] {
  return folder()
    .list()
    .filter((entry): entry is File => entry instanceof File && entry.name.startsWith(`${id}-`));
}

export function fileNameFromUrl(url: string): string {
  const name = url.split('?')[0].split('/').pop() ?? '';
  return decodeURIComponent(name) || 'hoja.pdf';
}

/**
 * Return a local file URI for the reading's worksheet, downloading it when it
 * is not kept yet or was replaced. Offline, the last kept copy is used.
 */
export async function keepKidsPdf(id: number): Promise<string> {
  const kept = keptFiles(id);

  let url: string;
  try {
    url = await getKidsReadingDownloadUrl(id);
  } catch (error) {
    if (isNetworkError(error) && kept.length > 0) return kept[0].uri;
    throw error;
  }

  const target = new File(folder(), `${id}-${fileNameFromUrl(url)}`);
  if (target.exists && target.size > 0) return target.uri;

  try {
    const file = await File.downloadFileAsync(url, target, { idempotent: true });
    for (const old of kept) {
      if (old.uri !== file.uri) old.delete();
    }
    return file.uri;
  } catch (error) {
    if (target.exists) target.delete();
    if (kept.length > 0) return kept[0].uri;
    throw error;
  }
}

/**
 * A copy of the kept worksheet named after the reading, so whoever saves or
 * receives it sees "La creación.pdf" instead of the S3 name.
 */
export function shareableCopy(uri: string, title: string): string {
  const name = title.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Hoja de trabajo';
  const copy = new File(Paths.cache, `${name}.pdf`);
  if (copy.exists) copy.delete();
  new File(uri).copy(copy);
  return copy.uri;
}

/** Whether the worksheet can be opened without a connection. */
export function hasKeptKidsPdf(id: number): boolean {
  try {
    return keptFiles(id).length > 0;
  } catch {
    return false;
  }
}

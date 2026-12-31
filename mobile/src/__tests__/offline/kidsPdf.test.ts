/**
 * Kids worksheets kept on the phone: downloaded once, downloaded again when
 * replaced in S3, and opened from the kept copy without a connection.
 * expo-file-system is replaced by an in-memory file system.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('axios', () => {
  const isAxiosError = (e: any) => !!e?.isAxiosError;
  return { __esModule: true, default: { isAxiosError }, isAxiosError };
});

const mockGet = jest.fn();
jest.mock('../../api/client', () => ({
  __esModule: true,
  default: { get: (...args: unknown[]) => mockGet(...args) },
}));

const mockFiles = new Map<string, number>();
const mockDownload = jest.fn();
jest.mock('expo-file-system', () => {
  class Directory {
    uri: string;
    constructor(...parts: any[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get exists() {
      return true;
    }
    create() {}
    list() {
      return [...mockFiles.keys()]
        .filter((uri) => uri.startsWith(this.uri + '/'))
        .map((uri) => new File(uri));
    }
  }
  class File {
    uri: string;
    constructor(...parts: any[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get name() {
      return this.uri.split('/').pop() as string;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    get size() {
      return mockFiles.get(this.uri) ?? 0;
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    copy(to: File) {
      mockFiles.set(to.uri, mockFiles.get(this.uri) ?? 0);
    }
    static async downloadFileAsync(url: string, target: File) {
      await mockDownload(url);
      mockFiles.set(target.uri, 100);
      return target;
    }
  }
  return { Directory, File, Paths: { document: { uri: 'doc' }, cache: { uri: 'cache' } } };
});

import { fileNameFromUrl, hasKeptKidsPdf, keepKidsPdf, shareableCopy } from '../../offline/kidsPdf';

const networkError = () => Object.assign(new Error('Network Error'), { isAxiosError: true });
const signed = (key: string) => ({
  data: { url: `https://bucket.s3.amazonaws.com/kids-readings/${key}?X-Amz-Signature=abc` },
});

beforeEach(() => {
  mockFiles.clear();
  mockGet.mockReset();
  mockDownload.mockReset();
});

it('takes the S3 file name from a signed URL', () => {
  expect(fileNameFromUrl('https://b.s3.amazonaws.com/kids-readings/01ABC.pdf?X-Amz-Expires=1800')).toBe('01ABC.pdf');
});

it('downloads the worksheet once and then opens the kept copy', async () => {
  mockGet.mockResolvedValue(signed('01ABC.pdf'));

  const first = await keepKidsPdf(7);
  const second = await keepKidsPdf(7);

  expect(first).toBe('doc/kids-pdf/7-01ABC.pdf');
  expect(second).toBe(first);
  expect(mockDownload).toHaveBeenCalledTimes(1);
  expect(hasKeptKidsPdf(7)).toBe(true);
  expect(hasKeptKidsPdf(8)).toBe(false);
});

it('downloads a replaced worksheet and removes the old copy', async () => {
  mockGet.mockResolvedValueOnce(signed('01OLD.pdf')).mockResolvedValueOnce(signed('01NEW.pdf'));

  await keepKidsPdf(7);
  const uri = await keepKidsPdf(7);

  expect(uri).toBe('doc/kids-pdf/7-01NEW.pdf');
  expect([...mockFiles.keys()]).toEqual(['doc/kids-pdf/7-01NEW.pdf']);
});

it('opens the kept copy without a connection', async () => {
  mockGet.mockResolvedValueOnce(signed('01ABC.pdf')).mockRejectedValueOnce(networkError());

  await keepKidsPdf(7);

  await expect(keepKidsPdf(7)).resolves.toBe('doc/kids-pdf/7-01ABC.pdf');
});

it('fails without a connection when nothing was kept', async () => {
  mockGet.mockRejectedValue(networkError());

  await expect(keepKidsPdf(7)).rejects.toThrow('Network Error');
});

it('does not keep a failed download', async () => {
  mockGet.mockResolvedValue(signed('01GONE.pdf'));
  mockDownload.mockRejectedValue(new Error('response has status: 404'));

  await expect(keepKidsPdf(7)).rejects.toThrow('404');
  expect(hasKeptKidsPdf(7)).toBe(false);
});

it('shares a copy named after the reading', async () => {
  mockGet.mockResolvedValue(signed('01ABC.pdf'));
  const uri = await keepKidsPdf(7);

  expect(shareableCopy(uri, 'La creación / Génesis 1')).toBe('cache/La creación Génesis 1.pdf');
  expect(mockFiles.has('cache/La creación Génesis 1.pdf')).toBe(true);
  expect(mockFiles.has(uri)).toBe(true);
});

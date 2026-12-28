import { describe, expect, it, vi } from 'vitest';

vi.mock('firebase/storage', () => ({
  getDownloadURL: vi.fn(),
  ref: vi.fn(),
  uploadBytes: vi.fn(),
}));

vi.mock('../firebase', () => ({
  storage: {},
}));

import { formatWriteErrorMessage, uploadBusinessProductImage } from '../productMediaService';

describe('formatWriteErrorMessage', () => {
  it('formats Firebase Storage authorization errors in English and Hindi', () => {
    const err = Object.assign(new Error('storage/unauthorized'), { code: 'storage/unauthorized' });
    expect(formatWriteErrorMessage(err, 'en')).toMatch(/Storage rules/i);
    expect(formatWriteErrorMessage(err, 'hi')).toMatch(/Storage rules/);
  });

  it('formats disabled or missing Storage bucket errors with https fallback hint', () => {
    const err = Object.assign(new Error('no bucket'), { code: 'storage/bucket-not-found' });
    expect(formatWriteErrorMessage(err, 'en')).toMatch(/not enabled/i);
    expect(formatWriteErrorMessage(err, 'en')).toMatch(/https:\/\//);
    expect(formatWriteErrorMessage(err, 'hi')).toMatch(/Firebase Storage/);
  });

  it('formats Firestore permission-denied and raw JSON errors without leaking JSON', () => {
    const permErr = Object.assign(new Error('Missing or insufficient permissions'), {
      code: 'permission-denied',
    });
    expect(formatWriteErrorMessage(permErr, 'en')).toMatch(/draft or pending/i);
    expect(formatWriteErrorMessage(permErr, 'hi')).toMatch(/Firestore/);

    const jsonErr = new Error('{"operationType":"create","path":"products/p1","error":"denied"}');
    const formatted = formatWriteErrorMessage(jsonErr, 'en');
    expect(formatted).not.toContain('operationType');
    expect(formatted).toMatch(/permission or validation error/i);
  });

  it('formats unauthenticated and canceled upload errors clearly', () => {
    expect(formatWriteErrorMessage({ code: 'unauthenticated' }, 'en')).toMatch(/sign in again/i);
    expect(formatWriteErrorMessage({ code: 'storage/canceled' }, 'en')).toMatch(/canceled/i);
  });
});

describe('uploadBusinessProductImage validation', () => {
  it('rejects invalid business IDs and unsupported MIME types before upload', async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' });
    await expect(
      uploadBusinessProductImage({
        businessId: '../bad',
        file: blob,
        mimeType: 'image/jpeg',
        lang: 'en',
      }),
    ).rejects.toThrow(/Invalid business profile ID/i);

    await expect(
      uploadBusinessProductImage({
        businessId: 'biz_123',
        file: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/gif' }),
        mimeType: 'image/gif',
        lang: 'en',
      }),
    ).rejects.toThrow(/Only JPEG or PNG/i);
  });
});

import { describe, expect, it } from 'vitest';
import { normalizeUpDistrict } from '../../data/upGiDirectory';
import { makeBatchCode, toPublicPassportDTO } from '../batchService';
import { deriveLegacyRole, normalizeCapabilities } from '../userService';

describe('passport projection & security invariants', () => {
  it('strips all private PII and internal order identifiers from public passport DTO', () => {
    const rawWithPii = {
      publicCode: 'KSB-BRA-TEST1234',
      productName: 'Moradabad Brass Diya',
      category: 'brass' as const,
      originDistrict: 'Moradabad',
      businessPublicName: 'Sample Workshop',
      buyerUid: 'secret-buyer-uid',
      ownerId: 'secret-owner-uid',
      orderId: 'ord-internal-999',
      phone: '+91-9999999999',
      email: 'private@example.com',
      address: '123 Secret Lane',
    } as Parameters<typeof toPublicPassportDTO>[0] & Record<string, unknown>;

    const dto = toPublicPassportDTO(rawWithPii) as unknown as Record<string, unknown>;
    expect(dto.publicCode).toBe('KSB-BRA-TEST1234');
    expect(dto.buyerUid).toBeUndefined();
    expect(dto.ownerId).toBeUndefined();
    expect(dto.orderId).toBeUndefined();
    expect(dto.phone).toBeUndefined();
    expect(dto.email).toBeUndefined();
    expect(dto.address).toBeUndefined();
  });

  it('generates non-guessable unique batch passport codes', () => {
    const codes = new Set(Array.from({ length: 50 }, () => makeBatchCode('brass')));
    expect(codes.size).toBe(50);
    for (const c of codes) {
      expect(c).toMatch(/^KSB-[A-Z]{3}-[A-Z0-9]{8,}$/);
    }
  });

  it('never escalates account capabilities or legacy role to admin', () => {
    const caps = normalizeCapabilities(['admin', 'superadmin', 'consumer', 'manufacturer'], 'buyer');
    expect(caps).toEqual(['consumer', 'manufacturer']);
    expect(caps.includes('admin' as never)).toBe(false);
    expect(deriveLegacyRole(caps)).toBe('artisan');
    expect(deriveLegacyRole(['consumer'])).toBe('buyer');
  });

  it('enforces UP-only district normalization and rejects non-UP districts', () => {
    expect(normalizeUpDistrict('Varanasi')).toBe('Varanasi');
    expect(normalizeUpDistrict('Khurja')).toBe('Bulandshahr');
    expect(normalizeUpDistrict('Jaipur')).toBeNull();
    expect(normalizeUpDistrict('Rajasthan')).toBeNull();
  });
});

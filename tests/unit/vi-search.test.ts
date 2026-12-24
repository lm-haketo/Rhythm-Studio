import { describe, expect, it } from 'vitest';
import {
  foldVietnamese,
  matchesAnyViField,
  matchesViQuery,
} from '../../src/shared/utils/viSearch';

describe('viSearch', () => {
  describe('foldVietnamese', () => {
    it('folds đ and Đ to d', () => {
      expect(foldVietnamese('Đường đời đi đâu')).toBe('duong doi di dau');
      expect(foldVietnamese('ĐÈN ĐỎ')).toBe('den do');
    });

    it('strips compound Vietnamese diacritics', () => {
      expect(foldVietnamese('ệ ử ẵ ồ ấ ữ ờ ậ')).toBe('e u a o a u o a');
      expect(foldVietnamese('Kỷ niệm tuổi trẻ')).toBe('ky niem tuoi tre');
    });

    it('normalizes NFD input identically to NFC', () => {
      const nfc = 'Hà Nội Mùa Đông';
      const nfd = nfc.normalize('NFD');
      expect(foldVietnamese(nfd)).toBe(foldVietnamese(nfc));
    });

    it('lowercases and collapses repeated whitespace', () => {
      expect(foldVietnamese('   Mưa   Đêm   Sài   Gòn  ')).toBe('mua dem sai gon');
    });
  });

  describe('matchesViQuery', () => {
    it('returns true for empty or whitespace-only queries', () => {
      expect(matchesViQuery('Hà Nội Mùa Đông', '')).toBe(true);
      expect(matchesViQuery('Hà Nội Mùa Đông', '   ')).toBe(true);
      expect(matchesViQuery('', '')).toBe(true);
    });

    it('supports multi-token unordered accent-insensitive matching', () => {
      expect(matchesViQuery('Hà Nội Mùa Đông', 'mua dong ha noi')).toBe(true);
      expect(matchesViQuery('Hà Nội Mùa Đông', 'ĐÔNG hà')).toBe(true);
      expect(matchesViQuery('Đường về phố cổ', 'duong co')).toBe(true);
    });

    it('returns false when any token is missing', () => {
      expect(matchesViQuery('Hà Nội Mùa Đông', 'ha noi mua he')).toBe(false);
    });
  });

  describe('matchesAnyViField', () => {
    it('returns true for empty query even with empty fields', () => {
      expect(matchesAnyViField([null, undefined, ''], '   ')).toBe(true);
    });

    it('matches across multiple fields ignoring null and undefined', () => {
      expect(
        matchesAnyViField(['Hà Nội', undefined, 'mùa đông lạnh', null], 'lanh ha noi'),
      ).toBe(true);
    });

    it('returns false when fields do not match query', () => {
      expect(matchesAnyViField([undefined, null, 'Sài Gòn'], 'da nang')).toBe(false);
    });
  });
});

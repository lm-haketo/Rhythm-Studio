import { describe, expect, it } from 'vitest';
import { analyzePhrase, analyzeSyllable, compareSyllables } from '../../src/engines/phonology';

describe('Vietnamese Phonology Engine — 5-component parser & edge cases', () => {
  it('phân tách chuẩn 5 thành phần âm tiết cơ bản và dấu thanh', () => {
    const a = analyzeSyllable('đêm');
    expect(a.isValidVietnamese).toBe(true);
    expect(a.orthographic.onset).toBe('đ');
    expect(a.orthographic.glide).toBe('');
    expect(a.orthographic.nucleus).toBe('ê');
    expect(a.orthographic.coda).toBe('m');
    expect(a.orthographic.codaClass).toBe('nasal');
    expect(a.orthographic.tone).toBe('ngang');
    expect(a.orthographic.toneGroup).toBe('bang');
    expect(a.orthographic.isChecked).toBe(false);

    const b = analyzeSyllable('khát');
    expect(b.isValidVietnamese).toBe(true);
    expect(b.orthographic.codaClass).toBe('stop');
    expect(b.orthographic.isChecked).toBe(true);
    expect(b.orthographic.tone).toBe('sac');
    expect(b.orthographic.toneGroup).toBe('trac');
  });

  it('hỗ trợ cả 2 chuẩn đặt dấu cũ & mới (hoà/hòa, thuỷ/thủy)', () => {
    const oldHoa = analyzeSyllable('hoà');
    const newHoa = analyzeSyllable('hòa');
    expect(oldHoa.isValidVietnamese).toBe(true);
    expect(newHoa.isValidVietnamese).toBe(true);
    expect(oldHoa.orthographic).toEqual(newHoa.orthographic);

    const oldThuy = analyzeSyllable('thuỷ');
    const newThuy = analyzeSyllable('thủy');
    expect(oldThuy.isValidVietnamese).toBe(true);
    expect(newThuy.isValidVietnamese).toBe(true);
    expect(oldThuy.orthographic).toEqual(newThuy.orthographic);
  });

  it('chuẩn hóa Unicode NFD thành NFC trước khi phân tích', () => {
    const nfcWord = 'tiếng'.normalize('NFC');
    const nfdWord = 'tiếng'.normalize('NFD');
    const a = analyzeSyllable(nfcWord);
    const b = analyzeSyllable(nfdWord);
    expect(a.isValidVietnamese).toBe(true);
    expect(b.isValidVietnamese).toBe(true);
    expect(b.normalized).toBe(nfcWord);
    expect(a.orthographic).toEqual(b.orthographic);
  });

  it('xử lý chính xác edge cases gi- (giếng/tiếng, giết/biết, gì/kì, gìn/nhìn)', () => {
    const gieng = analyzeSyllable('giếng');
    const tieng = analyzeSyllable('tiếng');
    expect(gieng.isValidVietnamese).toBe(true);
    expect(gieng.orthographic.nucleus).toBe('iə');
    expect(gieng.orthographic.coda).toBe(tieng.orthographic.coda);
    expect(compareSyllables(gieng, tieng, 'north').primaryType).toBe('perfect');

    const gi = analyzeSyllable('gì');
    const ki = analyzeSyllable('kì');
    expect(gi.isValidVietnamese).toBe(true);
    expect(gi.orthographic.nucleus).toBe('i');
    expect(compareSyllables(gi, ki, 'north').primaryType).toBe('perfect');

    const gin = analyzeSyllable('gìn');
    const nhin = analyzeSyllable('nhìn');
    expect(gin.isValidVietnamese).toBe(true);
    expect(gin.orthographic.nucleus).toBe('i');
    expect(compareSyllables(gin, nhin, 'north').primaryType).toBe('perfect');
  });

  it('xử lý chính xác glide w vs nguyên âm đôi (hoa ≠ mua, cua = mua, xoay/luật/xuân)', () => {
    const hoa = analyzeSyllable('hoa');
    const mua = analyzeSyllable('mua');
    const cua = analyzeSyllable('cua');
    expect(hoa.isValidVietnamese).toBe(true);
    expect(mua.isValidVietnamese).toBe(true);
    expect(cua.isValidVietnamese).toBe(true);

    expect(hoa.orthographic.glide).toBe('w');
    expect(hoa.orthographic.nucleus).toBe('a');
    expect(mua.orthographic.glide).toBe('');
    expect(mua.orthographic.nucleus).toBe('uə');
    expect(cua.orthographic.glide).toBe('');
    expect(cua.orthographic.nucleus).toBe('uə');

    expect(compareSyllables(hoa, mua, 'north').primaryType).not.toBe('perfect');
    expect(compareSyllables(cua, mua, 'north').primaryType).toBe('perfect');

    for (const w of ['xoay', 'xuân', 'luật', 'quỳnh', 'khuya']) {
      const res = analyzeSyllable(w);
      expect(res.isValidVietnamese, `Expected valid Vietnamese: ${w}`).toBe(true);
      expect(res.orthographic.glide, `Expected glide w for: ${w}`).toBe('w');
    }
  });

  it('nhận diện đúng nguyên âm đôi + bán nguyên âm cuối (tươi/người, nhiều/chiều)', () => {
    const tuoi = analyzeSyllable('tươi');
    const nguoi = analyzeSyllable('người');
    expect(tuoi.isValidVietnamese && nguoi.isValidVietnamese).toBe(true);
    expect(compareSyllables(tuoi, nguoi, 'north').primaryType).toBe('perfect');

    const nhieu = analyzeSyllable('nhiều');
    const chieu = analyzeSyllable('chiều');
    expect(nhieu.isValidVietnamese && chieu.isValidVietnamese).toBe(true);
    expect(compareSyllables(nhieu, chieu, 'north').primaryType).toBe('perfect');
  });

  it('không crash với từ tiếng Anh / ký tự không phải tiếng Việt', () => {
    for (const w of ['flow', 'chill', '123', '']) {
      const res = analyzeSyllable(w);
      expect(res.isValidVietnamese).toBe(false);
    }
    const phrase = analyzePhrase('đêm nay flow chill');
    expect(phrase).toHaveLength(4);
    expect(phrase[0].isValidVietnamese).toBe(true);
    expect(phrase[2].isValidVietnamese).toBe(false);
  });

  it('phân biệt phương ngữ Bắc / Trung / Nam (hỏi=ngã Nam, -n/-t -> -ng/-c Nam, -nh/-ch sau i/ê -> -n/-t Nam)', () => {
    const ban = analyzeSyllable('bạn');
    const mang = analyzeSyllable('mạng');
    const northCmp = compareSyllables(ban, mang, 'north');
    const southCmp = compareSyllables(ban, mang, 'south');
    expect(southCmp.phoneticScore).toBeGreaterThan(northCmp.phoneticScore);
    expect(southCmp.primaryType).toBe('perfect');

    const tinh = analyzeSyllable('tình');
    const tin = analyzeSyllable('tìn');
    expect(compareSyllables(tinh, tin, 'south').primaryType).toBe('perfect');

    const hoiWord = analyzeSyllable('ngủ');
    const ngaWord = analyzeSyllable('cũ');
    expect(hoiWord.phonemic.south.tone).toBe(ngaWord.phonemic.south.tone);
  });

  it('tách biệt orthographicScore và phoneticScore & phát hiện identical rhyme', () => {
    const a = analyzeSyllable('đêm');
    const b = analyzeSyllable('đêm');
    const cmp = compareSyllables(a, b, 'north');
    expect(cmp.isIdentical).toBe(true);
    expect(cmp.explanationVi.length).toBeGreaterThan(5);
  });

  it('phân biệt nguyên âm dài/ngắn -ai/-ay (ài vs ày) và -ao/-au (đao vs đau)', () => {
    const ai = analyzeSyllable('ài');
    const ay = analyzeSyllable('ày');
    const bai = analyzeSyllable('bài');
    const bay = analyzeSyllable('bày');
    expect(ai.orthographic.nucleus).toBe('a');
    expect(ay.orthographic.nucleus).toBe('ă');
    expect(compareSyllables(ai, bai, 'north').primaryType).toBe('perfect');
    expect(compareSyllables(ay, bay, 'north').primaryType).toBe('perfect');
    expect(compareSyllables(ai, ay, 'north').primaryType).not.toBe('perfect');

    const dao = analyzeSyllable('đao');
    const dau = analyzeSyllable('đau');
    expect(dao.orthographic.nucleus).toBe('a');
    expect(dau.orthographic.nucleus).toBe('ă');
    expect(compareSyllables(dao, dau, 'north').primaryType).not.toBe('perfect');
  });
});

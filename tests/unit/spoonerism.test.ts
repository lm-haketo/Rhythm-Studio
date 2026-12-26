import { describe, expect, it } from 'vitest';
import {
  composeVietnameseSyllable,
  generateSpoonerisms,
  parseOrthographicSyllable,
} from '../../src/engines/phonology';

describe('Vietnamese Spoonerism (Đảo vần / Nói lái) Engine', () => {
  it('tạo đủ 4 kiểu đảo vần cho "cá mè"', () => {
    const variants = generateSpoonerisms('cá mè');
    const byStyle = Object.fromEntries(variants.map((v) => [v.style, v.text]));
    expect(byStyle.rime_tone).toBe('kè má');
    expect(byStyle.rime_keep_tone).toBe('ké mà');
    expect(byStyle.tone_swap).toBe('mé cà');
    expect(byStyle.onset_swap).toBe('má kè');
  });

  it('tạo đủ 4 kiểu đảo vần cho "đầu tiên"', () => {
    const variants = generateSpoonerisms('đầu tiên');
    const byStyle = Object.fromEntries(variants.map((v) => [v.style, v.text]));
    expect(byStyle.rime_tone).toBe('điên tầu');
    expect(byStyle.rime_keep_tone).toBe('điền tâu');
    expect(byStyle.tone_swap).toBe('tiền đâu');
    expect(byStyle.onset_swap).toBe('tầu điên');
  });

  it('tự động chỉnh chính tả c/k, g/gh, ng/ngh, iê/yê khi ghép âm tiết', () => {
    expect(composeVietnameseSyllable('c', 'êm', 'ngang').text).toBe('kêm');
    expect(composeVietnameseSyllable('k', 'a', 'sac').text).toBe('cá');
    expect(composeVietnameseSyllable('g', 'iêng', 'sac').text).toBe('ghiếng');
    expect(composeVietnameseSyllable('gh', 'a', 'huyen').text).toBe('gà');
    expect(composeVietnameseSyllable('ng', 'e', 'ngang').text).toBe('nghe');
    expect(composeVietnameseSyllable('ngh', 'a', 'huyen').text).toBe('ngà');
    expect(composeVietnameseSyllable('', 'iêu', 'ngang').text).toBe('yêu');
    expect(composeVietnameseSyllable('t', 'yêu', 'ngang').text).toBe('tiêu');
    expect(composeVietnameseSyllable('qu', 'in', 'ngang').text).toBe('quyn');
    expect(composeVietnameseSyllable('gi', 'iêng', 'sac').text).toBe('giếng');
  });

  it('xử lý các từ có âm đầu gi, qu và nguyên âm đôi iê/yê', () => {
    const gieng = parseOrthographicSyllable('giếng');
    expect(gieng).toMatchObject({ onset: 'gi', rime: 'iêng', tone: 'sac' });

    const tinhYeu = generateSpoonerisms('tình yêu');
    const byStyle = Object.fromEntries(tinhYeu.map((v) => [v.style, v.text]));
    expect(byStyle.rime_tone).toBe('tiêu ình');
    expect(byStyle.rime_keep_tone).toBe('tiều inh');
    expect(byStyle.tone_swap).toBe('yều tinh');

    const quaMo = generateSpoonerisms('quả mơ');
    expect(quaMo.length).toBeGreaterThanOrEqual(3);
    expect(quaMo[0].text).toBe('quơ mả');

    const caKiem = generateSpoonerisms('cá kiếm');
    expect(caKiem.some((v) => v.style === 'rime_tone' && v.text === 'kiếm cá')).toBe(true);
  });

  it('tự động điều chỉnh dấu thanh hợp lệ cho vần khép (-c, -ch, -p, -t)', () => {
    const adapted = composeVietnameseSyllable('t', 'it', 'ngang');
    expect(adapted.toneAdjusted).toBe(true);
    expect(adapted.text).toBe('tít');

    const banhMiThit = generateSpoonerisms('bánh mì thịt', 'outer');
    expect(banhMiThit[0].text).toBe('bịt mì thánh');
    expect(banhMiThit[0].toneAdjusted).toBe(false);

    const nhacNhe = generateSpoonerisms('nhạc nhẹ');
    expect(nhacNhe.length).toBeGreaterThan(0);
    // Checked coda "-ạc" must only receive sắc or nặng tone (never ngang/huyền/hỏi/ngã).
    for (const v of nhacNhe) {
      for (const word of v.text.split(/\s+/)) {
        const parsed = parseOrthographicSyllable(word);
        if (parsed?.isChecked) {
          expect(['sac', 'nang']).toContain(parsed.tone);
        }
      }
    }
  });

  it('hỗ trợ 3 chế độ chọn cặp cho cụm từ >= 3 tiếng', () => {
    const outer = generateSpoonerisms('bánh mì thịt', 'outer');
    expect(outer[0].text).toBe('bịt mì thánh');

    const lastTwo = generateSpoonerisms('đi về nhà', 'last_two');
    expect(lastTwo[0].text).toBe('đi và nhề');

    const adjacent = generateSpoonerisms('cá mè một lứa', 'adjacent_pairs');
    expect(adjacent[0].text).toBe('kè má mứa lột');
  });

  it('giữ nguyên kiểu viết hoa và dấu câu xung quanh', () => {
    const titled = generateSpoonerisms('Đầu Tiên');
    expect(titled[0].text).toBe('Điên Tầu');

    const upper = generateSpoonerisms('CÁ MÈ');
    expect(upper[0].text).toBe('KÈ MÁ');

    const punct = generateSpoonerisms('cá mè,');
    expect(punct[0].text).toBe('kè má,');
  });

  it('trả về mảng rỗng với chuỗi trống hoặc chỉ có 1 từ', () => {
    expect(generateSpoonerisms('')).toEqual([]);
    expect(generateSpoonerisms('   ')).toEqual([]);
    expect(generateSpoonerisms('đêm')).toEqual([]);
  });
});

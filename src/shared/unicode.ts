// Chuẩn hóa Unicode & tiện ích chuỗi dùng chung. MỌI offset ký tự đều tính trên chuỗi đã NFC.

export function nfc(input: string): string {
  return input.normalize('NFC');
}

/** NFC + bỏ ký tự điều khiển (trừ \n, \t) — dùng trước khi lưu lyrics. */
export function sanitizeText(input: string, maxLen = 20000): string {
  // eslint-disable-next-line no-control-regex
  return nfc(input).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, maxLen);
}

export function removeDiacritics(input: string): string {
  return nfc(input)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function normalizeForSearch(input: string): string {
  return nfc(input).toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Đếm âm tiết thô (theo khoảng trắng) — chỉ dùng cho thống kê nhẹ; phân tích chuẩn nằm ở engine. */
export function roughWordCount(input: string): number {
  const t = input.trim();
  return t ? t.split(/\s+/).length : 0;
}

export function uid(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  return `${prefix}_${rand}`;
}

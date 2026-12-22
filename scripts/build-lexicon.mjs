import fs from 'node:fs/promises';
import path from 'node:path';

const SEED_PATH = path.resolve('public/data/vi-lexicon-seed.json');
const WORDLIST_URL = 'https://raw.githubusercontent.com/vntk/dictionary/master/data/Viet74K.txt';
const DICT_URL = 'https://raw.githubusercontent.com/vntk/dictionary/master/data/dictionary.json';

// Chỉ chấp nhận chữ cái tiếng Việt + khoảng trắng đơn, 1..4 âm tiết
const VI_PHRASE_RE = /^[\p{Script=Latin}]+(?:\s[\p{Script=Latin}]+){0,3}$/u;
// Loại bỏ từ có các ký tự Latin ngoại lai không thuộc bảng chữ cái tiếng Việt (f, j, w, z)
const NON_VI_CHAR_RE = /[fjwz]/iu;

function truncateMeaning(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/\s+/gu, ' ').trim();
  if (!cleaned) return '';
  if (cleaned.length <= 90) return cleaned;
  return `${cleaned.slice(0, 87).trimEnd()}...`;
}

function parseDefinitions(rawText) {
  const map = new Map();
  const trimmed = rawText.trim();
  if (!trimmed) return map;

  const parsed = JSON.parse(trimmed);
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    for (const [word, senses] of Object.entries(parsed)) {
      if (!Array.isArray(senses) || senses.length === 0) continue;
      const key = word.normalize('NFC').toLocaleLowerCase('vi').trim();
      if (map.has(key)) continue;
      const def = truncateMeaning(senses[0]?.definition ?? '');
      if (def) map.set(key, def);
    }
  }
  return map;
}

async function main() {
  console.log('Đang đọc seed curated hiện có...');
  const existingRaw = await fs.readFile(SEED_PATH, 'utf8');
  const existing = JSON.parse(existingRaw);
  const curated = Array.isArray(existing) ? existing.filter((x) => x && typeof x === 'object' && !Array.isArray(x) && x.id) : [];

  const seen = new Set();
  const output = [];

  for (const item of curated) {
    const norm = String(item.text).normalize('NFC').toLocaleLowerCase('vi').trim();
    if (!seen.has(norm)) {
      seen.add(norm);
      output.push(item);
    }
  }

  console.log('Đang tải Viet74K.txt (MIT License — vntk/dictionary)...');
  const wlRes = await fetch(WORDLIST_URL);
  if (!wlRes.ok) throw new Error(`HTTP ${wlRes.status} khi tải Viet74K.txt`);
  const wlText = await wlRes.text();

  console.log('Đang tải dictionary.json (MIT License — vntk/dictionary)...');
  let defMap = new Map();
  try {
    const dictRes = await fetch(DICT_URL);
    if (dictRes.ok) {
      const dictText = await dictRes.text();
      defMap = parseDefinitions(dictText);
      console.log(`Đã trích xuất ${defMap.size.toLocaleString('vi-VN')} định nghĩa.`);
    }
  } catch (err) {
    console.warn('Không tải được dictionary.json, tiếp tục với Viet74K:', err.message);
  }

  let added = 0;
  for (const rawLine of wlText.split(/\r?\n/u)) {
    const text = rawLine.normalize('NFC').replace(/\s+/gu, ' ').trim();
    if (!text) continue;
    const lower = text.toLocaleLowerCase('vi');
    if (seen.has(lower)) continue;
    if (!VI_PHRASE_RE.test(lower)) continue;
    if (NON_VI_CHAR_RE.test(lower)) continue;
    // Bỏ từ đơn dài bất thường (> 8 ký tự không khoảng trắng)
    const parts = lower.split(' ');
    if (parts.some((p) => p.length > 8)) continue;

    seen.add(lower);
    const meaning = defMap.get(lower);
    output.push(meaning ? [lower, meaning] : [lower]);
    added++;
  }

  await fs.writeFile(SEED_PATH, JSON.stringify(output), 'utf8');
  const stat = await fs.stat(SEED_PATH);
  console.log(
    `Hoàn tất! Tổng: ${output.length.toLocaleString('vi-VN')} mục (curated: ${curated.length}, bổ sung: ${added.toLocaleString('vi-VN')}), dung lượng: ${(stat.size / 1024 / 1024).toFixed(2)} MB.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

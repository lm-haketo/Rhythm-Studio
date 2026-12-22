// Bộ mẫu adlib dựng sẵn (tiếng Việt + rap chuẩn). Tự nhiên, ngắn gọn, không sáo rỗng.
import type { AdlibCategory, AdlibRelativePosition, AdlibTemplate } from '../../shared/types/adlib';

export const ADLIB_CATEGORY_ORDER: AdlibCategory[] = [
  'hype',
  'echo',
  'response',
  'emphasis',
  'background',
  'atmospheric',
  'breath_pause',
];

export const ADLIB_CATEGORY_LABEL: Record<AdlibCategory, string> = {
  hype: 'Hype',
  echo: 'Echo',
  response: 'Response',
  emphasis: 'Emphasis',
  background: 'Background',
  atmospheric: 'Atmospheric',
  breath_pause: 'Breath & Pause',
};

export const ADLIB_CATEGORY_DESC: Record<AdlibCategory, string> = {
  hype: 'Nâng năng lượng, mở Hook / Climax, đẩy nhịp.',
  echo: 'Nhắc lại 1–2 âm cuối của câu để tạo độ vang.',
  response: 'Đối đáp lại lời kể chính (call-and-response).',
  emphasis: 'Chốt từ khóa cảm xúc hoặc punchline.',
  background: 'Lớp bè nhẹ lấp khoảng trống, không át vocal.',
  atmospheric: 'Tạo không khí, bối cảnh cho Intro / Bridge / Outro.',
  breath_pause: 'Đánh dấu lấy hơi hoặc khoảng lặng chiến thuật.',
};

type Seed = [string, AdlibCategory, 'vi' | 'en' | 'symbol', AdlibRelativePosition, string[]];

const SEEDS: Seed[] = [
  // hype
  ['Yeah!', 'hype', 'en', 'after', ['rap']],
  ['Aye!', 'hype', 'en', 'before', ['rap']],
  ["Let's go!", 'hype', 'en', 'before', ['rap', 'mở hook']],
  ['Uh-huh!', 'hype', 'en', 'after', ['rap']],
  ['Đúng rồi!', 'hype', 'vi', 'after', ['tự nhiên']],
  ['Lên!', 'hype', 'vi', 'before', ['mở hook']],
  ['Đi tiếp!', 'hype', 'vi', 'after', ['chuyển đoạn']],
  ['Chuẩn!', 'hype', 'vi', 'after', ['tự nhiên']],
  // response
  ['Thật mà.', 'response', 'vi', 'after', ['đối đáp']],
  ['Tin không?', 'response', 'vi', 'after', ['câu hỏi']],
  ['Ai mà ngờ.', 'response', 'vi', 'after', ['bất ngờ']],
  ['Đúng vậy.', 'response', 'vi', 'after', ['đồng tình']],
  ['Chứ sao.', 'response', 'vi', 'after', ['đồng tình']],
  ['For real!', 'response', 'en', 'after', ['rap']],
  ['No cap.', 'response', 'en', 'after', ['rap']],
  // emphasis
  ['Nghe kỹ!', 'emphasis', 'vi', 'before', ['punchline']],
  ['Nhớ lấy!', 'emphasis', 'vi', 'after', ['thông điệp']],
  ['Chính nó!', 'emphasis', 'vi', 'after', ['từ khóa']],
  ['Đau đấy.', 'emphasis', 'vi', 'after', ['cảm xúc']],
  ['Thế mới biết.', 'emphasis', 'vi', 'after', ['bước ngoặt']],
  ['Fact!', 'emphasis', 'en', 'after', ['rap']],
  ['Straight up.', 'emphasis', 'en', 'after', ['rap']],
  // background
  ['Ừm...', 'background', 'vi', 'after', ['nhẹ']],
  ['À ha', 'background', 'vi', 'after', ['nhẹ']],
  ['Ôi...', 'background', 'vi', 'after', ['nhẹ', 'cảm xúc']],
  ['Thôi nào', 'background', 'vi', 'after', ['nhẹ']],
  ['Ooh', 'background', 'en', 'after', ['bè']],
  ['Hmm', 'background', 'en', 'after', ['bè']],
  ['Yeah-yeah', 'background', 'en', 'after', ['bè']],
  // atmospheric
  ['(tiếng thở dài)', 'atmospheric', 'vi', 'before', ['không khí']],
  ['(im lặng)', 'atmospheric', 'vi', 'after', ['không khí']],
  ['(gió)', 'atmospheric', 'vi', 'before', ['không khí', 'intro']],
  ['(cười nhạt)', 'atmospheric', 'vi', 'after', ['không khí']],
  ['Ngoài kia...', 'atmospheric', 'vi', 'before', ['intro', 'bối cảnh']],
  ['Hey...', 'atmospheric', 'en', 'before', ['intro']],
  ['Ah...', 'atmospheric', 'en', 'after', ['outro']],
  // breath_pause
  ['[lấy hơi]', 'breath_pause', 'symbol', 'after', ['hơi thở']],
  ['[ngắt nhịp]', 'breath_pause', 'symbol', 'after', ['nghỉ']],
  ['[lặng 1 phách]', 'breath_pause', 'symbol', 'after', ['nghỉ']],
  ['[nhịp rơi]', 'breath_pause', 'symbol', 'before', ['trước punchline']],
];

export const BUILTIN_ADLIB_TEMPLATES: AdlibTemplate[] = SEEDS.map(
  ([text, category, language, defaultPosition, tags], i) => ({
    id: `builtin_adlib_${i}`,
    text,
    category,
    language,
    defaultPosition,
    tags,
    isBuiltIn: true,
    usageCount: 0,
    createdAt: 0,
  }),
);

/** Echo là mẫu động — được sinh từ phần cuối của câu gốc, không có trong SEEDS. */
export function getBuiltinTemplates(category?: AdlibCategory): AdlibTemplate[] {
  return category
    ? BUILTIN_ADLIB_TEMPLATES.filter((t) => t.category === category)
    : BUILTIN_ADLIB_TEMPLATES.slice();
}

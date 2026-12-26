import type { Tone } from '../../shared/types/phonology';

export type SpoonerismStyle = 'rime_tone' | 'rime_keep_tone' | 'tone_swap' | 'onset_swap';
export type SpoonerismPairMode = 'outer' | 'last_two' | 'adjacent_pairs';

export interface SpoonerismSyllableParts {
  raw: string;
  onset: string;
  rime: string;
  tone: Tone;
  isChecked: boolean;
  capitalization: 'lower' | 'title' | 'upper';
}

export interface SpoonerismVariant {
  id: string;
  text: string;
  style: SpoonerismStyle;
  label: string;
  description: string;
  formula: string;
  toneAdjusted: boolean;
}

const TONE_FROM_MARK: Record<string, Tone> = {
  '\u0300': 'huyen',
  '\u0301': 'sac',
  '\u0309': 'hoi',
  '\u0303': 'nga',
  '\u0323': 'nang',
};

const MARK_FROM_TONE: Record<Tone, string> = {
  ngang: '',
  huyen: '\u0300',
  sac: '\u0301',
  hoi: '\u0309',
  nga: '\u0303',
  nang: '\u0323',
};

const ONSETS = [
  'ngh',
  'ch',
  'gh',
  'kh',
  'nh',
  'ng',
  'ph',
  'th',
  'tr',
  'gi',
  'qu',
  'b',
  'c',
  'd',
  'đ',
  'g',
  'h',
  'k',
  'l',
  'm',
  'n',
  'p',
  'q',
  'r',
  's',
  't',
  'v',
  'x',
];

const BARE_CODAS = new Set(['ng', 'nh', 'ch', 'c', 'k', 'm', 'n', 'p', 't', 'u', 'o']);
const VOWEL_RE = /[aăâeêioôơuưy]/u;
const DIACRITIC_VOWEL_RE = /[ăâêôơư]/u;
const CHECKED_CODA_RE = /(?:ch|c|k|p|t)$/u;
const CONSONANT_CODA_END_RE = /[cmnptgkh]$/u;

const STYLE_META: Record<SpoonerismStyle, { label: string; description: string }> = {
  rime_tone: {
    label: 'Đảo vần + thanh',
    description: 'Nói lái chuẩn: đổi nguyên phần vần và dấu thanh giữa hai âm tiết.',
  },
  rime_keep_tone: {
    label: 'Đảo vần giữ thanh',
    description: 'Đổi phần vần nhưng giữ nguyên vị trí dấu thanh gốc.',
  },
  tone_swap: {
    label: 'Đảo thanh ngược',
    description: 'Đổi dấu thanh giữa hai âm tiết, giữ nguyên phần vần và âm đầu tương ứng.',
  },
  onset_swap: {
    label: 'Đảo âm đầu',
    description: 'Hoán đổi phụ âm đầu giữa hai âm tiết, giữ nguyên vần và dấu thanh.',
  },
};

function detectCapitalization(word: string): 'lower' | 'title' | 'upper' {
  if (!word) return 'lower';
  const upper = word.toLocaleUpperCase('vi');
  const lower = word.toLocaleLowerCase('vi');
  if (word.length > 1 && word === upper && word !== lower) {
    return 'upper';
  }
  const first = word[0];
  if (first && first === first.toLocaleUpperCase('vi') && first !== first.toLocaleLowerCase('vi')) {
    return 'title';
  }
  return 'lower';
}

function applyCapitalization(text: string, cap: 'lower' | 'title' | 'upper'): string {
  if (!text) return text;
  if (cap === 'upper') return text.toLocaleUpperCase('vi');
  if (cap === 'title') {
    const first = text[0].toLocaleUpperCase('vi');
    return `${first}${text.slice(1)}`;
  }
  return text;
}

function extractTone(normalized: string): { plain: string; tone: Tone } {
  const decomposed = normalized.normalize('NFD');
  let tone: Tone = 'ngang';
  let plain = '';
  for (const ch of decomposed) {
    const found = TONE_FROM_MARK[ch];
    if (found) {
      tone = found;
    } else {
      plain += ch;
    }
  }
  return { plain: plain.normalize('NFC'), tone };
}

function canonicalOnset(onset: string): string {
  if (onset === 'k') return 'c';
  if (onset === 'gh') return 'g';
  if (onset === 'ngh') return 'ng';
  return onset;
}

export function parseOrthographicSyllable(word: string): SpoonerismSyllableParts | null {
  const raw = word.normalize('NFC').trim();
  if (!raw || /\s|[^\p{L}]/u.test(raw)) return null;

  const capitalization = detectCapitalization(raw);
  const lower = raw.toLocaleLowerCase('vi');
  const { plain, tone } = extractTone(lower);

  let onsetText = '';
  let rest = plain;
  for (const candidate of ONSETS) {
    if (plain.startsWith(candidate)) {
      onsetText = candidate;
      rest = plain.slice(candidate.length);
      break;
    }
  }

  // Handle "gi" edge cases (gì -> gi + i, gìn -> gi + in, giếng -> gi + iêng).
  if (onsetText === 'gi') {
    if (rest === '' || BARE_CODAS.has(rest) || rest.startsWith('ê')) {
      rest = `i${rest}`;
    }
  }

  // Reject syllables without a vowel nucleus in the rime.
  if (!rest || !VOWEL_RE.test(rest)) {
    return null;
  }

  const onset = canonicalOnset(onsetText);
  const rime = rest;
  const isChecked = CHECKED_CODA_RE.test(rime);

  return {
    raw,
    onset,
    rime,
    tone,
    isChecked,
    capitalization,
  };
}

function applyToneToRime(rime: string, tone: Tone): string {
  if (tone === 'ngang') return rime;
  const mark = MARK_FROM_TONE[tone];
  if (!mark) return rime;

  const vowelIndices: number[] = [];
  for (let i = 0; i < rime.length; i += 1) {
    if (VOWEL_RE.test(rime[i])) {
      vowelIndices.push(i);
    }
  }
  if (vowelIndices.length === 0) return rime;

  let targetIdx = vowelIndices[0];
  const uoIdx = rime.indexOf('ươ');
  if (uoIdx !== -1) {
    targetIdx = uoIdx + 1;
  } else {
    const diacriticIndices = vowelIndices.filter((idx) => DIACRITIC_VOWEL_RE.test(rime[idx]));
    if (diacriticIndices.length > 0) {
      targetIdx = diacriticIndices[diacriticIndices.length - 1];
    } else if (vowelIndices.length === 1) {
      targetIdx = vowelIndices[0];
    } else if (vowelIndices.length === 2) {
      const pair = rime.slice(vowelIndices[0], vowelIndices[1] + 1);
      if (
        CONSONANT_CODA_END_RE.test(rime) ||
        pair === 'oa' ||
        pair === 'oe' ||
        pair === 'uy'
      ) {
        targetIdx = vowelIndices[1];
      } else {
        targetIdx = vowelIndices[0];
      }
    } else {
      targetIdx = vowelIndices[1];
    }
  }

  return `${rime.slice(0, targetIdx)}${rime[targetIdx]}${mark}${rime.slice(targetIdx + 1)}`.normalize(
    'NFC',
  );
}

export function composeVietnameseSyllable(
  rawOnset: string,
  rawRime: string,
  rawTone: Tone,
  capitalization: 'lower' | 'title' | 'upper' = 'lower',
): { text: string; toneAdjusted: boolean } {
  let onset = canonicalOnset(rawOnset);
  let rime = rawRime;
  let tone = rawTone;
  let toneAdjusted = false;

  // Adapt i/y in diphthong rimes.
  if (onset === '' && rime.startsWith('iê')) {
    rime = `yê${rime.slice(2)}`;
  } else if (onset !== '' && onset !== 'qu' && rime.startsWith('yê')) {
    rime = `iê${rime.slice(2)}`;
  } else if (onset !== '' && onset !== 'qu' && rime.startsWith('ya')) {
    rime = `ia${rime.slice(2)}`;
  }

  // Adapt onset spelling to match Vietnamese orthography.
  if (onset === 'c') {
    onset = /^[eêiy]/u.test(rime) ? 'k' : 'c';
  } else if (onset === 'g') {
    onset = /^[eêi]/u.test(rime) ? 'gh' : 'g';
  } else if (onset === 'ng') {
    onset = /^[eêi]/u.test(rime) ? 'ngh' : 'ng';
  } else if (onset === 'gi') {
    if (rime.startsWith('i')) {
      onset = 'g';
    }
  } else if (onset === 'qu') {
    if (rime.startsWith('iê')) {
      rime = `yê${rime.slice(2)}`;
    } else if (rime === 'i' || /^i[nptc]/u.test(rime)) {
      rime = `y${rime.slice(1)}`;
    } else if (/^u[aăâeêioôơy]/u.test(rime)) {
      onset = 'q';
    } else if (/^[uoôư]/u.test(rime)) {
      onset = 'c';
    }
  }

  // Checked codas (-c, -ch, -k, -p, -t) only allow sắc or nặng tones.
  if (CHECKED_CODA_RE.test(rime)) {
    if (tone === 'ngang' || tone === 'hoi') {
      tone = 'sac';
      toneAdjusted = true;
    } else if (tone === 'huyen' || tone === 'nga') {
      tone = 'nang';
      toneAdjusted = true;
    }
  }

  const tonedRime = applyToneToRime(rime, tone);
  const combined = `${onset}${tonedRime}`.normalize('NFC');
  return {
    text: applyCapitalization(combined, capitalization),
    toneAdjusted,
  };
}

interface ParsedToken {
  lead: string;
  trail: string;
  parts: SpoonerismSyllableParts;
  wordIndex: number;
}

function tokenizePhrase(input: string): Array<{ raw: string; parsed: ParsedToken | null }> {
  const parts = input.normalize('NFC').split(/(\s+)/);
  let wordIndex = 0;
  return parts.map((chunk) => {
    if (!chunk || /^\s+$/u.test(chunk)) {
      return { raw: chunk, parsed: null };
    }
    const match = /^([^\p{L}]*)([\p{L}]+)([^\p{L}]*)$/u.exec(chunk);
    if (!match) {
      return { raw: chunk, parsed: null };
    }
    const [, lead, core, trail] = match;
    const syllables = parseOrthographicSyllable(core);
    if (!syllables) {
      return { raw: chunk, parsed: null };
    }
    const token: ParsedToken = {
      lead,
      trail,
      parts: syllables,
      wordIndex: wordIndex++,
    };
    return { raw: chunk, parsed: token };
  });
}

function getSwapPairs(count: number, pairMode: SpoonerismPairMode): Array<[number, number]> {
  if (count < 2) return [];
  if (count === 2) return [[0, 1]];
  if (pairMode === 'last_two') return [[count - 2, count - 1]];
  if (pairMode === 'adjacent_pairs') {
    const pairs: Array<[number, number]> = [];
    for (let i = 0; i + 1 < count; i += 2) {
      pairs.push([i, i + 1]);
    }
    return pairs;
  }
  return [[0, count - 1]];
}

function formatFormulaPart(onset: string, rime: string, tone: Tone): string {
  const toned = applyToneToRime(rime, tone);
  return onset ? `${onset}+${toned}` : toned;
}

export function generateSpoonerisms(
  input: string,
  pairMode: SpoonerismPairMode = 'outer',
): SpoonerismVariant[] {
  const trimmed = input.normalize('NFC').trim();
  if (!trimmed) return [];

  const tokens = tokenizePhrase(trimmed);
  const wordTokens = tokens.filter((t): t is { raw: string; parsed: ParsedToken } => t.parsed !== null);
  if (wordTokens.length < 2) return [];

  const pairs = getSwapPairs(wordTokens.length, pairMode);
  if (pairs.length === 0) return [];

  const styles: SpoonerismStyle[] = ['rime_tone', 'rime_keep_tone', 'tone_swap', 'onset_swap'];
  const originalLower = trimmed.toLocaleLowerCase('vi');
  const seen = new Set<string>([originalLower]);
  const variants: SpoonerismVariant[] = [];

  for (const style of styles) {
    const replacements = new Map<number, { text: string; toneAdjusted: boolean }>();
    let anyAdjusted = false;
    let formula = '';

    pairs.forEach(([idxA, idxB], pairIdx) => {
      const a = wordTokens[idxA].parsed.parts;
      const b = wordTokens[idxB].parsed.parts;

      let nextA: { onset: string; rime: string; tone: Tone };
      let nextB: { onset: string; rime: string; tone: Tone };

      switch (style) {
        case 'rime_tone':
          nextA = { onset: a.onset, rime: b.rime, tone: b.tone };
          nextB = { onset: b.onset, rime: a.rime, tone: a.tone };
          break;
        case 'rime_keep_tone':
          nextA = { onset: a.onset, rime: b.rime, tone: a.tone };
          nextB = { onset: b.onset, rime: a.rime, tone: b.tone };
          break;
        case 'tone_swap':
          nextA = { onset: b.onset, rime: b.rime, tone: a.tone };
          nextB = { onset: a.onset, rime: a.rime, tone: b.tone };
          break;
        case 'onset_swap':
          nextA = { onset: b.onset, rime: a.rime, tone: a.tone };
          nextB = { onset: a.onset, rime: b.rime, tone: b.tone };
          break;
      }

      const compA = composeVietnameseSyllable(nextA.onset, nextA.rime, nextA.tone, a.capitalization);
      const compB = composeVietnameseSyllable(nextB.onset, nextB.rime, nextB.tone, b.capitalization);
      if (compA.toneAdjusted || compB.toneAdjusted) anyAdjusted = true;

      replacements.set(idxA, compA);
      replacements.set(idxB, compB);

      if (pairIdx === 0) {
        formula = `${formatFormulaPart(nextA.onset, nextA.rime, nextA.tone)} · ${formatFormulaPart(
          nextB.onset,
          nextB.rime,
          nextB.tone,
        )}`;
      }
    });

    const out = tokens
      .map((t) => {
        if (!t.parsed) return t.raw;
        const rep = replacements.get(t.parsed.wordIndex);
        if (!rep) return t.raw;
        return `${t.parsed.lead}${rep.text}${t.parsed.trail}`;
      })
      .join('')
      .trim();

    const lowerOut = out.toLocaleLowerCase('vi');
    if (!out || seen.has(lowerOut)) continue;
    seen.add(lowerOut);

    const meta = STYLE_META[style];
    variants.push({
      id: `${style}-${pairMode}-${variants.length}`,
      text: out,
      style,
      label: meta.label,
      description: meta.description,
      formula,
      toneAdjusted: anyAdjusted,
    });
  }

  return variants;
}

import type {
  Dialect,
  IRhymeEngine,
  LexiconCoverageStats,
  LexiconEntry,
  RhymeMatchResult,
  RhymeSearchFilter,
  RhymeType,
  SyllableAnalysis,
} from '../../shared/types/phonology';
import type { LexiconStorePort } from '../../shared/types/engines';
import { analyzePhrase, analyzeSyllable } from './parser';
import { compareSyllables } from './scorer';

interface IndexedLexiconItem {
  entry: LexiconEntry;
  syllables: SyllableAnalysis[];
}

const NEAR_NUCLEUS: Record<string, string[]> = {
  a: ['ă', 'â'],
  ă: ['a', 'â'],
  â: ['a', 'ă'],
  e: ['ê'],
  ê: ['e'],
  o: ['ô', 'ơ'],
  ô: ['o', 'ơ'],
  ơ: ['o', 'ô'],
  u: ['ư'],
  ư: ['u'],
  iə: ['i', 'ê'],
  uə: ['u', 'ô'],
  ɯə: ['ư', 'ơ'],
};

const DIALECTS: readonly Dialect[] = ['north', 'central', 'south'];

export function createRhymeEngine(deps: { lexiconStore: LexiconStorePort; baseUrl: string }): IRhymeEngine {
  let builtinEntries: IndexedLexiconItem[] = [];
  let allItems: IndexedLexiconItem[] = [];
  let disposed = false;
  let rhymeIndex = new Map<string, IndexedLexiconItem[]>();

  const toIndexed = (entry: LexiconEntry): IndexedLexiconItem => ({
    entry,
    syllables: analyzePhrase(entry.text),
  });

  const rebuildIndex = () => {
    rhymeIndex = new Map();
    for (const item of allItems) {
      const last = item.syllables.at(-1);
      if (!last || !last.isValidVietnamese) continue;
      for (const dialect of DIALECTS) {
        const p = last.phonemic[dialect];
        const key = `${dialect}:${p.nucleus}|${p.codaClass}|${p.coda}`;
        let bucket = rhymeIndex.get(key);
        if (!bucket) {
          bucket = [];
          rhymeIndex.set(key, bucket);
        }
        bucket.push(item);
      }
    }
  };

  const fetchBuiltin = async (): Promise<IndexedLexiconItem[]> => {
    const response = await fetch(`${deps.baseUrl.replace(/\/$/u, '')}/data/vi-lexicon-seed.json`);
    if (!response.ok) throw new Error(`Không tải được từ điển khởi tạo (${response.status}).`);
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error('Dữ liệu từ điển không hợp lệ.');

    const result: IndexedLexiconItem[] = [];
    for (const raw of data) {
      let entry: LexiconEntry | null = null;
      if (Array.isArray(raw) && typeof raw[0] === 'string') {
        const text = raw[0].normalize('NFC');
        const normalizedText = text.toLocaleLowerCase('vi');
        const syllables = analyzePhrase(normalizedText);
        if (!syllables.length) continue;
        entry = {
          id: `builtin:${normalizedText}`,
          text,
          normalizedText,
          syllableCount: syllables.length,
          meaning: typeof raw[1] === 'string' ? raw[1] : undefined,
          domains: [],
          moods: [],
          frequencyRank: 3,
          source: 'builtin',
        };
        result.push({ entry, syllables });
      } else if (raw && typeof raw === 'object' && typeof (raw as LexiconEntry).text === 'string') {
        const obj = raw as Partial<LexiconEntry>;
        const text = obj.text!.normalize('NFC');
        const normalizedText = text.toLocaleLowerCase('vi');
        const syllables = analyzePhrase(normalizedText);
        if (!syllables.length) continue;
        entry = {
          id: obj.id || `builtin:${normalizedText}`,
          text,
          normalizedText,
          syllableCount: syllables.length,
          domains: obj.domains ?? [],
          moods: obj.moods ?? [],
          frequencyRank: obj.frequencyRank ?? 3,
          source: 'builtin',
          meaning: obj.meaning,
          usageHint: obj.usageHint,
          synonyms: obj.synonyms,
        };
        result.push({ entry, syllables });
      }
    }
    return result;
  };

  const rebuildWithCustom = async () => {
    const customRaw = await deps.lexiconStore.getAllCustom();
    const customItems = customRaw.map(toIndexed);
    allItems = [...builtinEntries, ...customItems];
    rebuildIndex();
  };

  const matchesToneFilter = (
    candLast: SyllableAnalysis,
    anchor: SyllableAnalysis,
    dialect: Dialect,
    toneFilter: RhymeSearchFilter['toneFilter'],
  ): boolean => {
    if (!toneFilter || toneFilter === 'any') return true;
    const candTone = candLast.phonemic[dialect].tone;
    const candGroup = candLast.phonemic[dialect].toneGroup;
    const anchorTone = anchor.phonemic[dialect].tone;
    const anchorGroup = anchor.phonemic[dialect].toneGroup;

    if (toneFilter === 'match_input') return candTone === anchorTone;
    if (toneFilter === 'match_group') return candGroup === anchorGroup;
    if (toneFilter === 'bang' || toneFilter === 'trac') return candGroup === toneFilter;
    return candTone === toneFilter;
  };

  return {
    async init(_dialect: Dialect): Promise<LexiconCoverageStats> {
      if (disposed) throw new Error('Rhyme engine đã dispose.');
      const version = 'seed-v2-vntk';
      if (builtinEntries.length === 0) {
        builtinEntries = await fetchBuiltin();
        deps.lexiconStore.setBuiltinSchemaVersion(version);
      }
      await rebuildWithCustom();

      const bySyllableCount: Record<number, number> = {};
      for (const item of allItems) {
        const count = item.entry.syllableCount;
        bySyllableCount[count] = (bySyllableCount[count] ?? 0) + 1;
      }
      return {
        builtinCount: builtinEntries.length,
        userCount: allItems.length - builtinEntries.length,
        bySyllableCount,
        licenseNotice:
          'Từ điển gồm 68.000+ mục từ @vntk/dictionary (MIT License) và tập mục tự biên soạn (CC0 1.0); xem DATA_LICENSE.md.',
        schemaVersion: version,
      };
    },

    async findRhymes(input: string, filter: RhymeSearchFilter): Promise<RhymeMatchResult[]> {
      if (disposed) return [];
      const query = analyzePhrase(input).filter((s) => s.isValidVietnamese);
      if (!query.length) return [];

      const anchor = query[query.length - 1]!;
      const anchorParts = anchor.phonemic[filter.dialect];

      const codaPairs: Array<{ codaClass: string; coda: string }> = [];
      if (anchorParts.codaClass === 'open') {
        codaPairs.push({ codaClass: 'open', coda: '' });
        codaPairs.push({ codaClass: 'semivowel', coda: 'j' });
        codaPairs.push({ codaClass: 'semivowel', coda: 'w' });
      } else if (anchorParts.codaClass === 'semivowel') {
        codaPairs.push({ codaClass: 'semivowel', coda: anchorParts.coda });
        codaPairs.push({ codaClass: 'open', coda: '' });
        codaPairs.push({
          codaClass: 'semivowel',
          coda: anchorParts.coda === 'j' ? 'w' : 'j',
        });
      } else if (anchorParts.codaClass === 'nasal') {
        codaPairs.push({ codaClass: 'nasal', coda: anchorParts.coda });
        for (const c of ['m', 'n', 'ŋ', 'ɲ']) {
          if (c !== anchorParts.coda) codaPairs.push({ codaClass: 'nasal', coda: c });
        }
      } else {
        codaPairs.push({ codaClass: 'stop', coda: anchorParts.coda });
        for (const c of ['p', 't', 'k', 'c']) {
          if (c !== anchorParts.coda) codaPairs.push({ codaClass: 'stop', coda: c });
        }
      }

      const nucleusVariants = [anchorParts.nucleus, ...(NEAR_NUCLEUS[anchorParts.nucleus] ?? [])];

      const indexed = new Map<string, IndexedLexiconItem>();
      for (const nucleus of nucleusVariants) {
        for (const pair of codaPairs) {
          const bucket = rhymeIndex.get(
            `${filter.dialect}:${nucleus}|${pair.codaClass}|${pair.coda}`,
          );
          if (!bucket) continue;
          for (const item of bucket) {
            indexed.set(item.entry.id, item);
          }
        }
      }

      const minScore = filter.minScore ?? 55;
      const excludeIdentical = filter.excludeIdentical ?? true;
      const scored: Array<{ result: RhymeMatchResult; sortScore: number }> = [];

      for (const item of indexed.values()) {
        const entry = item.entry;
        if (filter.syllableCount && filter.syllableCount !== 'any' && entry.syllableCount !== filter.syllableCount) {
          continue;
        }
        if (filter.domains?.length && !filter.domains.some((d) => entry.domains.includes(d))) {
          continue;
        }
        if (filter.moods?.length && !filter.moods.some((m) => entry.moods.includes(m))) {
          continue;
        }

        const candSyllables = item.syllables;
        const candLast = candSyllables.at(-1);
        if (!candLast || !candLast.isValidVietnamese) continue;
        if (!matchesToneFilter(candLast, anchor, filter.dialect, filter.toneFilter)) continue;

        const cmp = compareSyllables(anchor, candLast, filter.dialect);
        if (cmp.phoneticScore < minScore || (excludeIdentical && cmp.isIdentical)) continue;

        const rhymeTypes: RhymeType[] = [cmp.primaryType];
        let explanationVi = cmp.explanationVi;
        let finalPhoneticScore = cmp.phoneticScore;
        let multiBonus = 0;

        // So khớp vần đa âm tiết khi cả query và ứng viên đều >= 2 âm tiết
        if (query.length >= 2 && candSyllables.length >= 2) {
          const maxSpan = Math.min(query.length, candSyllables.length, 4);
          let matchedCount = 1;
          let scoreSum = cmp.phoneticScore;
          for (let offset = 2; offset <= maxSpan; offset++) {
            const qSyl = query[query.length - offset]!;
            const cSyl = candSyllables[candSyllables.length - offset]!;
            if (!cSyl.isValidVietnamese) break;
            const prevCmp = compareSyllables(qSyl, cSyl, filter.dialect);
            if (prevCmp.phoneticScore >= 60) {
              matchedCount++;
              scoreSum += prevCmp.phoneticScore;
            } else {
              break;
            }
          }
          if (matchedCount >= 2) {
            rhymeTypes.unshift('multisyllabic');
            const avgMulti = Math.round(scoreSum / matchedCount);
            finalPhoneticScore = Math.max(cmp.phoneticScore, avgMulti);
            multiBonus = (matchedCount - 1) * 10;
            const multiLabel =
              matchedCount === 2 ? 'Vần đôi' : matchedCount === 3 ? 'Vần ba' : `Vần ${matchedCount} âm tiết`;
            explanationVi = `${multiLabel} (${matchedCount} âm cuối khớp ${avgMulti}%). ${cmp.explanationVi}`;
          }
        }

        if (
          filter.rhymeTypes?.length &&
          !filter.rhymeTypes.some((t) => rhymeTypes.includes(t))
        ) {
          continue;
        }

        scored.push({
          sortScore: finalPhoneticScore + multiBonus + (entry.meaning ? 1.5 : 0) + (entry.source === 'user' ? 3 : 0),
          result: {
            entryId: entry.id,
            text: entry.text,
            syllableCount: entry.syllableCount,
            syllables: candSyllables,
            rhymeTypes,
            primaryType: cmp.primaryType,
            phoneticScore: finalPhoneticScore,
            orthographicScore: cmp.orthographicScore,
            isIdentical: cmp.isIdentical,
            isNaturalPhrase: entry.syllableCount > 1,
            explanationVi,
            meaning: entry.meaning,
            usageHint: entry.usageHint,
            domains: entry.domains,
            moods: entry.moods,
            source: entry.source,
          },
        });
      }

      scored.sort((a, b) => b.sortScore - a.sortScore || a.result.text.localeCompare(b.result.text, 'vi'));
      const naturalResults = scored.slice(0, filter.limit ?? 200).map((x) => x.result);

      // Nếu người dùng tìm vần đôi/vần ba (>= 2 âm tiết) mà cụm tự nhiên ít (< 15),
      // bổ sung cụm ghép gợi ý từ các âm tiết đơn khớp cao nhất (xếp sau cụm tự nhiên).
      const multiCount = naturalResults.filter((r) => r.rhymeTypes.includes('multisyllabic')).length;
      if (
        query.length >= 2 &&
        multiCount < 15 &&
        (!filter.syllableCount || filter.syllableCount === 'any' || filter.syllableCount === Math.min(3, query.length)) &&
        (!filter.rhymeTypes?.length || filter.rhymeTypes.includes('multisyllabic'))
      ) {
        const span = Math.min(3, query.length);
        const perSlotTop: Array<Array<{ item: IndexedLexiconItem; score: number }>> = [];

        for (let pos = query.length - span; pos < query.length; pos++) {
          const qSyl = query[pos]!;
          const qP = qSyl.phonemic[filter.dialect];
          const bucket =
            rhymeIndex.get(`${filter.dialect}:${qP.nucleus}|${qP.codaClass}|${qP.coda}`) ?? [];
          const slotMatches: Array<{ item: IndexedLexiconItem; score: number }> = [];
          for (const item of bucket) {
            if (item.entry.syllableCount !== 1) continue;
            const cSyl = item.syllables[0];
            if (!cSyl || !cSyl.isValidVietnamese) continue;
            if (pos === query.length - 1 && !matchesToneFilter(cSyl, anchor, filter.dialect, filter.toneFilter)) {
              continue;
            }
            const cmp = compareSyllables(qSyl, cSyl, filter.dialect);
            if (cmp.phoneticScore >= Math.max(minScore, 70) && (!excludeIdentical || !cmp.isIdentical)) {
              slotMatches.push({ item, score: cmp.phoneticScore });
            }
            if (slotMatches.length >= 40) break;
          }
          slotMatches.sort((a, b) => b.score - a.score);
          perSlotTop.push(slotMatches.slice(0, 6));
        }

        if (perSlotTop.every((s) => s.length > 0)) {
          const seenText = new Set(naturalResults.map((r) => r.text.toLocaleLowerCase('vi')));
          const synthetic: RhymeMatchResult[] = [];
          const label = span === 3 ? 'ghép vần ba' : 'ghép vần đôi';

          if (span === 2) {
            for (const a of perSlotTop[0]!) {
              for (const b of perSlotTop[1]!) {
                const phrase = `${a.item.entry.text} ${b.item.entry.text}`;
                if (seenText.has(phrase)) continue;
                seenText.add(phrase);
                const avg = Math.round((a.score + b.score) / 2);
                synthetic.push({
                  entryId: `combo:${phrase}`,
                  text: phrase,
                  syllableCount: 2,
                  syllables: [a.item.syllables[0]!, b.item.syllables[0]!],
                  rhymeTypes: ['multisyllabic', avg >= 90 ? 'perfect' : 'near'],
                  primaryType: avg >= 90 ? 'perfect' : 'near',
                  phoneticScore: avg,
                  orthographicScore: avg,
                  isIdentical: false,
                  isNaturalPhrase: false,
                  explanationVi: `Cụm ${label} gợi ý (${avg}%). Ghép từ "${a.item.entry.text}" + "${b.item.entry.text}".`,
                  domains: [],
                  moods: [],
                  source: 'builtin',
                });
                if (synthetic.length >= 24) break;
              }
              if (synthetic.length >= 24) break;
            }
          } else if (span === 3) {
            for (const a of perSlotTop[0]!.slice(0, 3)) {
              for (const b of perSlotTop[1]!.slice(0, 3)) {
                for (const c of perSlotTop[2]!.slice(0, 3)) {
                  const phrase = `${a.item.entry.text} ${b.item.entry.text} ${c.item.entry.text}`;
                  if (seenText.has(phrase)) continue;
                  seenText.add(phrase);
                  const avg = Math.round((a.score + b.score + c.score) / 3);
                  synthetic.push({
                    entryId: `combo:${phrase}`,
                    text: phrase,
                    syllableCount: 3,
                    syllables: [a.item.syllables[0]!, b.item.syllables[0]!, c.item.syllables[0]!],
                    rhymeTypes: ['multisyllabic', avg >= 90 ? 'perfect' : 'near'],
                    primaryType: avg >= 90 ? 'perfect' : 'near',
                    phoneticScore: avg,
                    orthographicScore: avg,
                    isIdentical: false,
                    isNaturalPhrase: false,
                    explanationVi: `Cụm ${label} gợi ý (${avg}%). Ghép từ 3 âm tiết khớp.`,
                    domains: [],
                    moods: [],
                    source: 'builtin',
                  });
                  if (synthetic.length >= 24) break;
                }
                if (synthetic.length >= 24) break;
              }
              if (synthetic.length >= 24) break;
            }
          }

          return [...naturalResults, ...synthetic].slice(0, filter.limit ?? 200);
        }
      }

      return naturalResults;
    },

    async findSynonyms(input: string) {
      const needle = input.normalize('NFC').toLocaleLowerCase('vi');
      return allItems
        .map((x) => x.entry)
        .filter(
          (e) =>
            e.normalizedText === needle ||
            e.synonyms?.some((s) => s.normalize('NFC').toLocaleLowerCase('vi') === needle),
        );
    },

    async analyzeLyrics(lines, dialect) {
      const lineTokens: Record<string, import('../../shared/types/phonology').TokenSpan[]> = {};
      const buckets = new Map<string, import('../../shared/types/phonology').TokenSpan[]>();
      for (const line of lines) {
        const spans: import('../../shared/types/phonology').TokenSpan[] = [];
        const regex = /[^\s]+/gu;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(line.text.normalize('NFC')))) {
          const text = match[0].replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
          if (!text) continue;
          const start = match.index + match[0].indexOf(text);
          const analysis = analyzeSyllable(text);
          const span = {
            lineId: line.id,
            tokenIndex: spans.length,
            charStart: start,
            charEnd: start + text.length,
            text,
            analysis,
          };
          spans.push(span);
          if (analysis.isValidVietnamese) {
            const key = analysis.rhymeFamilyId[dialect];
            buckets.set(key, [...(buckets.get(key) ?? []), span]);
          }
        }
        lineTokens[line.id] = spans;
      }
      const clusters: import('../../shared/types/phonology').RhymeCluster[] = [];
      let i = 0;
      for (const [key, spans] of buckets) {
        if (spans.length < 2) continue;
        clusters.push({
          clusterId: `rhyme:${i}`,
          colorSlot: i++ % 8,
          rhymeFamilyId: key,
          type: new Set(spans.map((s) => s.lineId)).size > 1 ? 'end' : 'internal',
          quality: 'perfect',
          avgScore: 100,
          spans,
        });
      }
      return { dialect, clusters, lineTokens };
    },

    async addUserEntry(input) {
      const normalizedText = input.text.normalize('NFC').toLocaleLowerCase('vi');
      const entry: LexiconEntry = {
        ...input,
        id: globalThis.crypto?.randomUUID?.() ?? `user:${Date.now()}`,
        normalizedText,
        syllableCount: analyzePhrase(normalizedText).length,
        source: 'user',
      };
      await deps.lexiconStore.putCustom(entry);
      await rebuildWithCustom();
      return entry;
    },

    async removeUserEntry(id) {
      await deps.lexiconStore.deleteCustom(id);
      await rebuildWithCustom();
    },

    dispose() {
      disposed = true;
      builtinEntries = [];
      allItems = [];
      rhymeIndex.clear();
    },
  };
}

export { analyzePhrase, analyzeSyllable, compareSyllables };
export type { SyllableAnalysis };

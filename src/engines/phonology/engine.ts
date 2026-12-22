import type { Dialect, IRhymeEngine, LexiconCoverageStats, LexiconEntry, RhymeMatchResult, RhymeSearchFilter, SyllableAnalysis } from '../../shared/types/phonology';
import type { LexiconStorePort } from '../../shared/types/engines';
import { analyzePhrase, analyzeSyllable } from './parser';
import { compareSyllables } from './scorer';

export function createRhymeEngine(deps: { lexiconStore: LexiconStorePort; baseUrl: string }): IRhymeEngine {
  let entries: LexiconEntry[] = []; let disposed = false;
  let rhymeIndex = new Map<string, LexiconEntry[]>();
  const signature = (entry: LexiconEntry, dialect: Dialect) => { const parts=analyzePhrase(entry.text); const last=parts.at(-1)?.phonemic[dialect]; return last ? `${last.nucleus}|${last.codaClass}|${last.coda}` : ''; };
  const rebuildIndex = () => { rhymeIndex = new Map(); for (const entry of entries) for (const dialect of ['north','central','south'] as const) { const key=`${dialect}:${signature(entry,dialect)}`; const bucket=rhymeIndex.get(key)??[]; bucket.push(entry); rhymeIndex.set(key,bucket); } };
  const fetchBuiltin = async (): Promise<LexiconEntry[]> => {
    const response = await fetch(`${deps.baseUrl.replace(/\/$/u,'')}/data/vi-lexicon-seed.json`);
    if (!response.ok) throw new Error(`Không tải được từ điển khởi tạo (${response.status}).`);
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error('Dữ liệu từ điển không hợp lệ.');
    const valid = data.filter((x): x is Partial<LexiconEntry> => !!x && typeof x === 'object' && typeof (x as LexiconEntry).text === 'string');
    const result: LexiconEntry[] = [];
    for (const item of valid) {
      const normalizedText = item.text!.normalize('NFC').toLocaleLowerCase('vi');
      const syllableCount = analyzePhrase(normalizedText).length;
      result.push({ id: item.id || `builtin:${normalizedText}`, text: item.text!, normalizedText, syllableCount, domains: item.domains ?? [], moods: item.moods ?? [], frequencyRank: item.frequencyRank ?? 3, source:'builtin', meaning:item.meaning, usageHint:item.usageHint, synonyms:item.synonyms });
    }
    return result;
  };
  const rebuild = async () => { entries = [...await deps.lexiconStore.getAllBuiltin(), ...await deps.lexiconStore.getAllCustom()]; rebuildIndex(); };
  return {
    async init(_dialect: Dialect): Promise<LexiconCoverageStats> {
      if (disposed) throw new Error('Rhyme engine đã dispose.');
      const version='seed-v1';
      if (deps.lexiconStore.getBuiltinSchemaVersion() !== version || (await deps.lexiconStore.countBuiltin()) === 0) {
        const seed=await fetchBuiltin(); await deps.lexiconStore.clearBuiltin();
        for(let i=0;i<seed.length;i+=500) await deps.lexiconStore.putBuiltinChunk(seed.slice(i,i+500));
        deps.lexiconStore.setBuiltinSchemaVersion(version);
      }
      await rebuild(); const bySyllableCount:Record<number,number>={};
      for(const e of entries) bySyllableCount[e.syllableCount]=(bySyllableCount[e.syllableCount]??0)+1;
      return {builtinCount:entries.filter(e=>e.source==='builtin').length,userCount:entries.filter(e=>e.source==='user').length,bySyllableCount,licenseNotice:'Từ điển MVP gồm dữ liệu tự biên soạn CC0; xem DATA_LICENSE.md để biết nguồn và phạm vi.',schemaVersion:version};
    },
    async findRhymes(input:string, filter:RhymeSearchFilter):Promise<RhymeMatchResult[]> {
      if(disposed) return []; const query=analyzePhrase(input); if(!query.length)return [];
      const anchor=query[query.length-1]!; const anchorParts=anchor.phonemic[filter.dialect];
      const codaVariants = anchorParts.coda ? [anchorParts.coda, ...(anchorParts.codaClass==='nasal'?['m','n','ŋ','ɲ']:anchorParts.codaClass==='stop'?['p','t','k','c']:[])] : ['', 'j', 'w'];
      const nucleusVariants = [anchorParts.nucleus, ...({a:['ă','â'],ă:['a','â'],e:['ê'],ê:['e'],o:['ô'],ô:['o'],u:['ư'],ư:['u']}[anchorParts.nucleus] ?? [])];
      const indexed = new Map<string,LexiconEntry>(); for(const nucleus of nucleusVariants) for(const coda of codaVariants) for(const entry of rhymeIndex.get(`${filter.dialect}:${nucleus}|${anchorParts.codaClass}|${coda}`)??[]) indexed.set(entry.id,entry);
      const candidates=[...indexed.values()].filter(e=>filter.syllableCount==='any'||!filter.syllableCount||e.syllableCount===filter.syllableCount).filter(e=>!filter.domains?.length||filter.domains.some(d=>e.domains.includes(d))).filter(e=>!filter.moods?.length||filter.moods.some(m=>e.moods.includes(m)));
      const results:RhymeMatchResult[]=[];
      for(const entry of candidates){const syllables=analyzePhrase(entry.text); if(!syllables.length)continue; const cmp=compareSyllables(anchor,syllables[syllables.length-1]!,filter.dialect); if(cmp.phoneticScore<(filter.minScore??55)||((filter.excludeIdentical??true)&&cmp.isIdentical))continue;
        results.push({entryId:entry.id,text:entry.text,syllableCount:entry.syllableCount,syllables,rhymeTypes:[cmp.primaryType],primaryType:cmp.primaryType,phoneticScore:cmp.phoneticScore,orthographicScore:cmp.orthographicScore,isIdentical:cmp.isIdentical,isNaturalPhrase:entry.syllableCount>1,explanationVi:cmp.explanationVi,meaning:entry.meaning,usageHint:entry.usageHint,domains:entry.domains,moods:entry.moods,source:entry.source});}
      return results.sort((a,b)=>b.phoneticScore-a.phoneticScore).slice(0,filter.limit??50);
    },
    async findSynonyms(input:string){const needle=input.normalize('NFC').toLocaleLowerCase('vi'); return entries.filter(e=>e.normalizedText===needle||e.synonyms?.some(s=>s.normalize('NFC').toLocaleLowerCase('vi')===needle));},
    async analyzeLyrics(lines,dialect){const lineTokens:Record<string,import('../../shared/types/phonology').TokenSpan[]>={}; const buckets=new Map<string,import('../../shared/types/phonology').TokenSpan[]>();
      for(const line of lines){const spans:import('../../shared/types/phonology').TokenSpan[]=[]; const regex=/[^\s]+/gu; let match:RegExpExecArray|null; while((match=regex.exec(line.text.normalize('NFC')))){const text=match[0].replace(/^[^\p{L}]+|[^\p{L}]+$/gu,'');if(!text)continue;const start=match.index+match[0].indexOf(text);const analysis=analyzeSyllable(text);const span={lineId:line.id,tokenIndex:spans.length,charStart:start,charEnd:start+text.length,text,analysis};spans.push(span);if(analysis.isValidVietnamese){const key=analysis.rhymeFamilyId[dialect];buckets.set(key,[...(buckets.get(key)??[]),span]);}}lineTokens[line.id]=spans;}
      const clusters:import('../../shared/types/phonology').RhymeCluster[]=[];let i=0;for(const [key,spans] of buckets){if(spans.length<2)continue;clusters.push({clusterId:`rhyme:${i}`,colorSlot:i++%8,rhymeFamilyId:key,type:new Set(spans.map(s=>s.lineId)).size>1?'end':'internal',quality:'perfect',avgScore:100,spans});}return {dialect,clusters,lineTokens};},
    async addUserEntry(input){const normalizedText=input.text.normalize('NFC').toLocaleLowerCase('vi');const entry:LexiconEntry={...input,id:globalThis.crypto?.randomUUID?.()??`user:${Date.now()}`,normalizedText,syllableCount:analyzePhrase(normalizedText).length,source:'user'};await deps.lexiconStore.putCustom(entry);await rebuild();return entry;},
    async removeUserEntry(id){await deps.lexiconStore.deleteCustom(id);await rebuild();},
    dispose(){disposed=true;entries=[];},
  };
}
export { analyzePhrase, analyzeSyllable, compareSyllables };
export type { SyllableAnalysis };

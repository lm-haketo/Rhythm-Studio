import type { Dialect, SyllableAnalysis, SyllableComponents, Tone, ToneGroup } from '../../shared/types/phonology';

const TONE_MARKS: Record<string, Tone> = { '\u0300': 'huyen', '\u0301': 'sac', '\u0309': 'hoi', '\u0303': 'nga', '\u0323': 'nang' };
const EMPTY = (tone: Tone = 'ngang'): SyllableComponents => ({ onset: '', glide: '', nucleus: '', coda: '', codaClass: 'open', tone, toneGroup: tone === 'ngang' || tone === 'huyen' ? 'bang' : 'trac', isChecked: false });
const INITIALS = ['ngh','ch','gh','kh','nh','ng','ph','th','tr','gi','qu','b','c','d','đ','g','h','k','l','m','n','p','q','r','s','t','v','x'];
const CODAS: Array<[string,string,string]> = [['ng','ŋ','nasal'],['nh','ɲ','nasal'],['ch','c','stop'],['c','k','stop'],['k','k','stop'],['m','m','nasal'],['n','n','nasal'],['p','p','stop'],['t','t','stop'],['i','j','semivowel'],['y','j','semivowel'],['o','w','semivowel'],['u','w','semivowel']];
const VOWELS = ['ươ','iê','yê','uô','ua','ưa','ia','ya','a','ă','â','e','ê','i','o','ô','ơ','u','ư','y'];
function extractTone(raw: string): { plain: string; tone: Tone } {
  const decomposed = raw.normalize('NFD'); let tone: Tone = 'ngang'; let plain = '';
  for (const ch of decomposed) { const t = TONE_MARKS[ch]; if (t) tone = t; else if (ch !== '\u031b') plain += ch; else plain += ch; }
  return { plain: plain.normalize('NFC'), tone };
}
function emptyFallback(raw: string, normalized: string): SyllableAnalysis {
  const c = EMPTY(); const phonemic = { north:c, central:c, south:c } satisfies Record<Dialect,SyllableComponents>;
  return { raw, normalized, isValidVietnamese:false, orthographic:c, phonemic, rhymeFamilyId:{north:'',central:'',south:''} };
}
export function analyzeSyllable(input: string): SyllableAnalysis {
  const raw = input; const normalized = input.normalize('NFC').toLocaleLowerCase('vi').trim();
  if (!normalized || /\s|[^\p{L}]/u.test(normalized)) return emptyFallback(raw, normalized);
  const { plain, tone } = extractTone(normalized); let rest = plain;
  let onset = ''; const onsetText = INITIALS.find(x => rest.startsWith(x));
  if (onsetText) { onset = onsetText; rest = rest.slice(onsetText.length); }
  if (onsetText === 'gi' && (rest === '' || CODAS.some(([spelling]) => rest === spelling))) rest = `i${rest}`;
  let coda = ''; let codaClass: SyllableComponents['codaClass'] = 'open';
  const codaMatch = CODAS.find(([spelling]) => rest.length > spelling.length && rest.endsWith(spelling));
  if (codaMatch) { const [spelling, phoneme, kind] = codaMatch; rest = rest.slice(0, -spelling.length); coda = phoneme; codaClass = kind as SyllableComponents['codaClass']; }
  let glide: ''|'w' = '';
  // q-u is always an onset glide; otherwise o/u is medial only in productive combinations.
  if (onsetText === 'qu' || onsetText === 'q') { onset = 'k'; glide = 'w'; if (rest.startsWith('u')) rest = rest.slice(1); }
  else if ((rest.startsWith('u') || rest.startsWith('o')) && !rest.startsWith('ua') && !rest.startsWith('uô')) {
    const following = rest.slice(1);
    if (/^(?:a|ă|â|e|ê|i|y|ơ|â|yê)/u.test(following)) { glide = 'w'; rest = following; }
  }
  // gi + ê is iê; zero remainder after removing coda represents the i nucleus (gì/gìn).
  if (onsetText === 'gi' && rest.startsWith('ê')) rest = `i${rest}`;
  else if (onsetText === 'gi' && rest === '') rest = 'i';
  const nucleusText = VOWELS.find(v => rest.startsWith(v));
  if (!nucleusText || rest !== nucleusText) return emptyFallback(raw, normalized);
  let nucleus = ({ia:'iə',ya:'iə',iê:'iə',yê:'iə',ua:'uə',uô:'uə',ưa:'ɯə',ươ:'ɯə'} as Record<string,string>)[nucleusText] ?? nucleusText;
  if (nucleusText === 'a' && (codaMatch?.[0] === 'y' || codaMatch?.[0] === 'u')) {
    nucleus = 'ă';
  }
  if (codaClass === 'stop' && tone !== 'sac' && tone !== 'nang') return emptyFallback(raw, normalized);
  const component: SyllableComponents = { onset: ({c:'k',k:'k',q:'k',g:'ɣ',gh:'ɣ',ng:'ŋ',ngh:'ŋ'} as Record<string,string>)[onsetText ?? ''] ?? (onsetText === 'gi' ? 'gi' : onset), glide, nucleus, coda, codaClass, tone, toneGroup: tone === 'ngang' || tone === 'huyen' ? 'bang' : 'trac', isChecked: codaClass === 'stop' };
  const south = { ...component, tone: tone === 'nga' ? 'hoi' as Tone : tone, onset: ['d','gi','r','v'].includes(onsetText ?? '') ? 'j' : component.onset };
  if (['i','e','ê'].includes(nucleusText[0]) && coda === 'ɲ') south.coda = 'n';
  if (['i','e','ê'].includes(nucleusText[0]) && coda === 'c') south.coda = 't';
  // Common Southern Vietnamese final shifts: -n/-t become velar after non-front vowel nuclei.
  if (!['i','y','e','ê','iê','yê'].includes(nucleusText) && coda === 'n') south.coda = 'ŋ';
  if (!['i','y','e','ê','iê','yê'].includes(nucleusText) && coda === 't') south.coda = 'k';
  const phonemic: Record<Dialect,SyllableComponents> = { north:component, central:{...component}, south };
  const family = (x:SyllableComponents) => `${x.glide}${x.nucleus}:${x.coda}:${x.toneGroup}`;
  return { raw, normalized, isValidVietnamese:true, orthographic:component, phonemic, rhymeFamilyId:{north:family(component),central:family(component),south:family(south)} };
}
export function analyzePhrase(text: string): SyllableAnalysis[] { return text.normalize('NFC').match(/[^\s]+/gu)?.map(analyzeSyllable) ?? []; }

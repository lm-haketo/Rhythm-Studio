import type { Dialect, PhoneticRhymeType, SyllableAnalysis } from '../../shared/types/phonology';
const VOWEL_NEAR: Record<string,string[]> = { a:['ă','â'],ă:['a','â'],â:['ă','ơ'],i:['y','iə'],y:['i','iə'],e:['ê','ɛ'],ê:['e','iə'],o:['ô','ɔ'],ô:['o','uə'],u:['ư','uə'],ư:['u','ɯə'],iə:['i','ê'],uə:['u','ô'],ɯə:['ư','ơ'] };
function sim(a:string,b:string):number { if(a===b)return 1; if((VOWEL_NEAR[a]??[]).includes(b)||(VOWEL_NEAR[b]??[]).includes(a))return .68; return .18; }
function codaSim(a:string,b:string):number { if(a===b)return 1; if(!a||!b)return .2; const group=(x:string)=>'mnŋɲ'.includes(x)?'nasal':'ptkc'.includes(x)?'stop':'semivowel'; return group(a)===group(b)?.68:.1; }
export function compareSyllables(a:SyllableAnalysis,b:SyllableAnalysis,dialect:Dialect) {
 const x=a.phonemic[dialect], y=b.phonemic[dialect];
 const nucleus=sim(x.nucleus,y.nucleus), coda=codaSim(x.coda,y.coda), tone=x.tone===y.tone?1:x.toneGroup===y.toneGroup?.7:.3, glide=x.glide===y.glide?1:.55;
 const phoneticScore=Math.round(100*(.45*nucleus+.3*coda+.15*tone+.1*glide));
 const orthographicScore=Math.round(100*(a.normalized.slice(-3)===b.normalized.slice(-3)?1:.45));
 const isIdentical=a.normalized===b.normalized;
 const primaryType:PhoneticRhymeType=nucleus>=.9&&coda<.7?'assonance':coda===1&&nucleus<.7?'consonance':phoneticScore>=88?'perfect':phoneticScore>=72?'near':'slant';
 const explanationVi=`${dialect==='north'?'Miền Bắc':dialect==='central'?'Miền Trung':'Miền Nam'}: ${nucleus===1?'khớp nguyên âm':'nguyên âm gần'}, ${coda===1?'khớp âm cuối':'âm cuối '+(coda>=.68?'cùng nhóm':'khác nhóm')}, ${x.toneGroup===y.toneGroup?'cùng nhóm thanh':'khác nhóm thanh'}.`;
 return {phoneticScore,orthographicScore,primaryType,explanationVi,isIdentical};
}

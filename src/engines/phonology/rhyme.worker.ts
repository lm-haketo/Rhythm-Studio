import { analyzePhrase, analyzeSyllable, compareSyllables } from './engine';
import type { Dialect } from '../../shared/types/phonology';

// Thin RPC worker for deterministic pure phonology operations. Lexicon persistence is injected by the UI-thread engine.
type Request = { id:number; method:'analyzeSyllable'; args:[string] } | {id:number;method:'analyzePhrase';args:[string]} | {id:number;method:'compare';args:[ReturnType<typeof analyzeSyllable>,ReturnType<typeof analyzeSyllable>,Dialect]};
self.addEventListener('message',(event:MessageEvent<Request>)=>{
 const {id,method,args}=event.data;
 try { const value = method==='analyzeSyllable' ? analyzeSyllable(args[0]) : method==='analyzePhrase' ? analyzePhrase(args[0]) : compareSyllables(args[0],args[1],args[2]); self.postMessage({id,ok:true,value}); }
 catch(error){ self.postMessage({id,ok:false,error:error instanceof Error?error.message:'Phonology worker error'}); }
});
export {};

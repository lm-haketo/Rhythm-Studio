import { useMemo, useState } from 'react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useAdlibStore } from '../../state/useAdlibStore';
import { useProjectStore } from '../../state/useProjectStore';
import { ADLIB_CATEGORY_LABEL, acceptAdlibSuggestion } from '../../engines/adlib';
import { uid } from '../../shared/unicode';
import type { AdlibCategory, AdlibEntry, AdlibTemplate } from '../../shared/types';

const CATEGORIES: AdlibCategory[] = ['hype','echo','response','emphasis','background','atmospheric','breath_pause'];
const COLORS: Record<AdlibCategory,string> = { hype:'border-amber-400/60 text-amber-300', echo:'border-sky-400/60 text-sky-300', response:'border-violet-400/60 text-violet-300', emphasis:'border-rose-400/60 text-rose-300', background:'border-slate-400/60 text-slate-300', atmospheric:'border-teal-400/60 text-teal-300', breath_pause:'border-slate-500 border-dashed text-slate-300' };

export function AdlibStudioPage() {
  const project = useProjectStore((s) => s.getActiveProject());
  const mutate = useProjectStore((s) => s.mutateActiveProject);
  const library = useAdlibStore((s) => s.library);
  const suggestions = useAdlibStore((s) => s.suggestions);
  const dismissed = useAdlibStore((s) => s.dismissedIds);
  const density = useAdlibStore((s) => s.densityPreset);
  const setDensity = useAdlibStore((s) => s.setDensityPreset);
  const compute = useAdlibStore((s) => s.computeSuggestions);
  const dismiss = useAdlibStore((s) => s.dismissSuggestion);
  const addEntry = useAdlibStore((s) => s.addAdlibToProject);
  const removeEntry = useAdlibStore((s) => s.removeAdlibFromProject);
  const saveTemplate = useAdlibStore((s) => s.saveTemplate);
  const [filter, setFilter] = useState<AdlibCategory | 'all'>('all');
  const [newText, setNewText] = useState('');
  const [newCategory, setNewCategory] = useState<AdlibCategory>('hype');
  const [message, setMessage] = useState('');
  const entries = project?.adlibs ?? [];
  const visibleEntries = useMemo(() => entries.filter((a) => filter === 'all' || a.category === filter).slice().sort((a,b) => a.startTick-b.startTick), [entries,filter]);
  if (!project) return <div className="p-8 text-ink-2">Chọn project để mở Adlib Studio.</div>;

  const accept = async (id: string) => {
    const suggestion = suggestions.find((s) => s.id === id);
    if (!suggestion) return;
    await addEntry(acceptAdlibSuggestion(suggestion, project.id));
    dismiss(id);
  };
  const addManual = async () => {
    const text = newText.trim();
    if (!text) return;
    const firstSection = project.sections[0];
    const firstLine = firstSection?.lines[0];
    if (!firstSection || !firstLine) { setMessage('Thêm section và dòng rap trước khi đặt adlib.'); return; }
    const now = Date.now();
    const entry: AdlibEntry = { id:uid('adlib'),projectId:project.id,sectionId:firstSection.id,lineId:firstLine.id,text,category:newCategory,relativePosition:'after',startTick:Math.round(firstLine.barStart*384)+384,durationTicks:24,followLine:true,intensity:1,source:'manual',createdAt:now,updatedAt:now };
    await addEntry(entry);
    setNewText('');
    setMessage('Đã thêm adlib vào timeline.');
  };
  const saveAsTemplate = async (entry: AdlibEntry) => {
    const template: AdlibTemplate = { id:uid('adlib_tpl'),text:entry.text,category:entry.category,language:/\p{Script=Latin}/u.test(entry.text)?'vi':'symbol',defaultPosition:entry.relativePosition,tags:['cá nhân'],isBuiltIn:false,usageCount:0,createdAt:Date.now() };
    await saveTemplate(template);
    setMessage('Đã lưu vào thư viện cá nhân.');
  };
  return <main className="min-h-full bg-canvas text-ink">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3"><div><h1 className="text-lg font-semibold">Adlib Studio</h1><p className="text-xs text-ink-3">Gợi ý để thử — không tự chèn vào lyrics gốc.</p></div><div className="flex items-center gap-2"><label className="text-xs text-ink-2">Mật độ<select className="ml-2 rounded bg-elevated px-2 py-1" value={density} onChange={(e)=>setDensity(e.target.value as typeof density)}><option value="minimal">Tối giản</option><option value="balanced">Cân bằng</option><option value="energetic">Năng lượng</option></select></label><Button size="sm" onClick={()=>compute(project)}><Sparkles size={14}/> Phân tích</Button></div></header>
    <div className="grid gap-4 p-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="min-w-0"><div className="mb-3 flex flex-wrap gap-1" role="group" aria-label="Lọc loại adlib"><button className={`rounded px-2 py-1 text-xs ${filter==='all'?'bg-beat/15 text-beat':'bg-panel text-ink-2'}`} onClick={()=>setFilter('all')}>Tất cả</button>{CATEGORIES.map((c)=><button key={c} className={`rounded px-2 py-1 text-xs ${filter===c?'bg-beat/15 text-beat':'bg-panel text-ink-2'}`} onClick={()=>setFilter(c)}>{ADLIB_CATEGORY_LABEL[c]}</button>)}</div>
        <div className="mb-4 rounded-lg border border-line bg-panel p-3"><h2 className="mb-2 text-sm font-semibold">Gợi ý theo dòng</h2>{suggestions.length? <ul className="space-y-2">{suggestions.map((s)=><li key={s.id} className="flex flex-wrap items-start gap-2 rounded-md border border-line bg-surface p-3"><Badge className={COLORS[s.category]}>{ADLIB_CATEGORY_LABEL[s.category]}</Badge><div className="min-w-[160px] flex-1"><p className="font-medium">{s.suggestedText}</p><p className="mt-1 text-xs text-ink-2">{s.reason}</p><p className="mt-1 text-[10px] text-ink-3">{s.relativePosition} · bar {Math.floor(s.startTick/384)+1} · tin cậy {Math.round(s.confidence*100)}%</p></div><Button size="sm" onClick={()=>void accept(s.id)}>Đưa vào timeline</Button><Button size="sm" variant="ghost" aria-label="Bỏ qua gợi ý" onClick={()=>dismiss(s.id)}>Bỏ qua</Button></li>)}</ul> : <p className="text-xs text-ink-3">Chưa có gợi ý. Chọn “Phân tích” để đánh giá dấu câu, từ khóa, Story Structure và mật độ.</p>}</div>
        <div className="overflow-hidden rounded-lg border border-line bg-panel"><div className="flex items-center justify-between border-b border-line p-3"><h2 className="text-sm font-semibold">Adlib Timeline</h2><span className="text-xs text-ink-3">{entries.length} cue · tick PPQ 96</span></div>{visibleEntries.length ? <div className="divide-y divide-line">{visibleEntries.map((entry)=><div key={entry.id} className="grid grid-cols-[64px_minmax(0,1fr)_100px_auto] items-center gap-2 p-2 text-sm"><span className="font-mono text-xs text-ink-3">{Math.floor(entry.startTick/384)+1}.{Math.floor((entry.startTick%384)/96)+1}</span><input aria-label="Nội dung adlib" className="min-w-0 bg-transparent outline-none" value={entry.text} onChange={(e)=>void useAdlibStore.getState().updateAdlibInProject(entry.id,{text:e.target.value})}/><select aria-label="Loại adlib" className={`rounded border bg-surface px-1 py-1 text-[10px] ${COLORS[entry.category]}`} value={entry.category} onChange={(e)=>void useAdlibStore.getState().updateAdlibInProject(entry.id,{category:e.target.value as AdlibCategory})}>{CATEGORIES.map((c)=><option key={c} value={c}>{ADLIB_CATEGORY_LABEL[c]}</option>)}</select><div className="flex gap-1"><Button size="sm" aria-label="Lưu mẫu vào thư viện" onClick={()=>void saveAsTemplate(entry)}>Lưu mẫu</Button><Button size="icon" variant="ghost" aria-label="Xóa adlib" onClick={()=>void removeEntry(entry.id)}><Trash2 size={14}/></Button></div></div>)}</div> : <p className="p-5 text-center text-xs text-ink-3">Timeline đang trống. Thêm adlib thủ công hoặc áp dụng một gợi ý.</p>}</div>
      </section>
      <aside className="space-y-3"><section className="rounded-lg border border-line bg-panel p-3"><h2 className="mb-2 text-sm font-semibold">Thêm thủ công</h2><label className="mb-2 block text-xs text-ink-2">Nội dung<input className="mt-1 h-9 w-full rounded border border-line bg-surface px-2 text-sm" value={newText} onChange={(e)=>setNewText(e.target.value)} placeholder="vd: Đúng rồi!"/></label><label className="mb-3 block text-xs text-ink-2">Loại<select className="mt-1 h-9 w-full rounded border border-line bg-surface px-2" value={newCategory} onChange={(e)=>setNewCategory(e.target.value as AdlibCategory)}>{CATEGORIES.map((c)=><option key={c} value={c}>{ADLIB_CATEGORY_LABEL[c]}</option>)}</select></label><Button size="sm" onClick={()=>void addManual()}><Plus size={14}/> Thêm adlib</Button>{message&&<p role="status" className="mt-2 text-xs text-ok">{message}</p>}</section>
        <section className="rounded-lg border border-line bg-panel p-3"><h2 className="mb-2 text-sm font-semibold">Thư viện cá nhân</h2>{library.filter((x)=>!x.isBuiltIn).slice(0,8).map((item)=><button key={item.id} className="mb-1 flex w-full items-center justify-between rounded bg-surface px-2 py-1.5 text-left text-xs hover:bg-hover" onClick={()=>{setNewText(item.text);setNewCategory(item.category)}}><span>{item.text}</span><span className="text-ink-3">{ADLIB_CATEGORY_LABEL[item.category]}</span></button>)}{!library.some((x)=>!x.isBuiltIn)&&<p className="text-xs text-ink-3">Lưu cue từ Timeline để tạo thư viện riêng.</p>}</section></aside>
    </div>
  </main>;
}

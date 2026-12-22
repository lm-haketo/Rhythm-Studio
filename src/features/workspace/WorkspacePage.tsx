import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock3, Plus, Save, Sparkles } from 'lucide-react';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { useRhymeStore } from '../../state/useRhymeStore';
import { useAdlibStore } from '../../state/useAdlibStore';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { diffVersionPayloads } from '../../engines/story';
import { uid } from '../../shared/unicode';
import type { LyricLine, LyricSection, StoryBeat } from '../../shared/types';

const SECTION_TYPES = ['intro', 'verse', 'pre_hook', 'hook', 'bridge', 'outro', 'skit'] as const;
const SECTION_LABEL: Record<string, string> = { intro: 'Intro', verse: 'Verse', pre_hook: 'Pre-hook', hook: 'Hook', bridge: 'Bridge', outro: 'Outro', skit: 'Skit' };

export function WorkspacePage() {
  const project = useProjectStore((s) => s.getActiveProject());
  const activeSectionId = useProjectStore((s) => s.activeSectionId);
  const activeLineId = useProjectStore((s) => s.activeLineId);
  const saveStatus = useProjectStore((s) => s.saveStatus);
  const mutate = useProjectStore((s) => s.mutateActiveProject);
  const focus = useProjectStore((s) => s.setActiveFocus);
  const saveVersion = useProjectStore((s) => s.saveVersion);
  const versions = useProjectStore((s) => s.versions);
  const restoreVersion = useProjectStore((s) => s.restoreVersion);
  const setView = useUiStore((s) => s.setView);
  const [showOutline, setShowOutline] = useState(true);
  const [diffIds, setDiffIds] = useState<[string, string] | null>(null);
  const [lastDraft, setLastDraft] = useState('');
  const sections = project?.sections ?? [];
  const activeSection = sections.find((s) => s.id === activeSectionId) ?? sections[0];
  const activeLine = activeSection?.lines.find((l) => l.id === activeLineId) ?? activeSection?.lines[0];
  const diff = useMemo(() => {
    if (!diffIds) return [];
    const left = versions.find((v) => v.id === diffIds[0]);
    const right = versions.find((v) => v.id === diffIds[1]);
    return left && right ? diffVersionPayloads(left.payload, right.payload) : [];
  }, [diffIds, versions]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void useProjectStore.getState().saveVersion('auto', 'Tự lưu điểm kiểm tra');
    }, 180_000);
    return () => window.clearTimeout(timer);
  }, [project?.updatedAt]);

  if (!project) return <div className="p-8 text-ink-2">Chọn hoặc tạo project để bắt đầu viết.</div>;

  const updateSection = async (sectionId: string, updater: (s: LyricSection) => LyricSection) => {
    await mutate((p) => ({ ...p, sections: p.sections.map((s) => s.id === sectionId ? updater(s) : s) }));
  };
  const updateLine = async (lineId: string, text: string) => {
    if (!activeSection) return;
    await updateSection(activeSection.id, (s) => ({ ...s, lines: s.lines.map((l) => l.id === lineId ? { ...l, text: text.normalize('NFC') } : l) }));
  };
  const addSection = async () => {
    const type = SECTION_TYPES.find((t) => t === 'verse') ?? 'verse';
    const line: LyricLine = { id: uid('line'), text: '', barStart: 0, barSpan: 1, notes: '' };
    const section: LyricSection = { id: uid('section'), type, title: `${SECTION_LABEL[type]} ${sections.filter((s) => s.type === type).length + 1}`, order: sections.length, notes: '', lines: [line] };
    await mutate((p) => ({ ...p, sections: [...p.sections, section] }));
    focus(section.id, line.id);
  };
  const addLine = async () => {
    if (!activeSection) return;
    const line: LyricLine = { id: uid('line'), text: '', barStart: activeSection.lines.length, barSpan: 1, notes: '' };
    await updateSection(activeSection.id, (s) => ({ ...s, lines: [...s.lines, line] }));
    focus(activeSection.id, line.id);
  };
  const changeStoryBeat = async (beatId: string, patch: Partial<StoryBeat>) => {
    await mutate((p) => ({ ...p, storyBeats: p.storyBeats.map((b) => b.id === beatId ? { ...b, ...patch } : b) }));
  };
  const selectVersion = (id: string) => setDiffIds((old) => old ? [old[1], id] : [id, id]);
  const saveManual = async () => {
    await saveVersion('manual', `Phiên bản ${new Date().toLocaleString('vi-VN')}`);
  };

  return <div className="flex h-full min-h-0 flex-col bg-canvas text-ink">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
      <div><h1 className="text-lg font-semibold">Phòng viết</h1><p className="text-xs text-ink-3">{project.title} · Storytelling Workspace</p></div>
      <div className="flex items-center gap-2"><Badge tone={saveStatus === 'error' ? 'danger' : saveStatus === 'saving' ? 'warn' : 'ok'}>{saveStatus === 'saving' ? 'Đang lưu…' : saveStatus === 'error' ? 'Lỗi lưu' : 'Đã lưu cục bộ'}</Badge><Button size="sm" onClick={() => void saveManual()}><Save size={14}/> Lưu phiên bản</Button></div>
    </header>
    <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)_260px]">
      <aside className={`${showOutline ? 'block' : 'hidden'} border-b border-line bg-panel p-3 lg:block lg:overflow-y-auto lg:border-b-0 lg:border-r`}>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Mạch truyện</h2><button aria-label="Thu gọn dàn ý" className="text-xs text-ink-3 lg:hidden" onClick={() => setShowOutline(false)}>Ẩn</button></div>
        <p className="mb-3 text-xs text-ink-3">Khung tham khảo — bạn có thể bỏ qua, đổi thứ tự hoặc ghi lại theo cách riêng.</p>
        <ol className="space-y-2">{project.storyBeats.slice().sort((a,b) => a.order-b.order).map((beat) => <li key={beat.id} className="studio-card rounded-lg p-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={beat.enabled} onChange={(e) => void changeStoryBeat(beat.id,{enabled:e.target.checked})}/><input aria-label="Tên phần truyện" className="min-w-0 flex-1 bg-transparent font-medium outline-none" value={beat.label} onChange={(e) => void changeStoryBeat(beat.id,{label:e.target.value})}/></label>
          <textarea aria-label={`Ghi chú ${beat.label}`} className="mt-2 w-full resize-y bg-transparent text-xs text-ink-2 outline-none" rows={2} placeholder="Ghi chú ý tưởng…" value={beat.promptNote} onChange={(e) => void changeStoryBeat(beat.id,{promptNote:e.target.value})}/>
          <div className="mt-1 flex flex-wrap gap-1">{sections.map((s) => <button key={s.id} aria-pressed={beat.linkedSectionIds.includes(s.id)} className={`rounded px-1.5 py-0.5 text-[10px] ${beat.linkedSectionIds.includes(s.id) ? 'bg-beat/20 text-beat' : 'bg-elevated text-ink-3'}`} onClick={() => void changeStoryBeat(beat.id,{linkedSectionIds:beat.linkedSectionIds.includes(s.id) ? beat.linkedSectionIds.filter((id) => id!==s.id) : [...beat.linkedSectionIds,s.id]})}>{s.title}</button>)}</div>
        </li>)}</ol>
      </aside>
      <section className="studio-card flex min-h-0 flex-col overflow-hidden">
        <nav aria-label="Sections" className="flex gap-1 overflow-x-auto border-b border-line bg-panel px-3 py-2">{sections.map((s) => <button key={s.id} onClick={() => focus(s.id,s.lines[0]?.id)} className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs ${activeSection?.id===s.id ? 'bg-beat/15 text-beat' : 'text-ink-2 hover:bg-hover'}`}>{s.title}</button>)}<button aria-label="Thêm section" onClick={() => void addSection()} className="rounded-md px-2 text-ink-2 hover:bg-hover"><Plus size={15}/></button></nav>
        {!activeSection ? <div className="m-auto text-ink-3">Chưa có section.</div> : <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-8">
          <div className="mb-5"><div className="flex items-center gap-2"><select aria-label="Loại section" className="rounded bg-elevated px-2 py-1 text-xs" value={activeSection.type} onChange={(e) => void updateSection(activeSection.id,(s) => ({...s,type:e.target.value as LyricSection['type']}))}>{SECTION_TYPES.map((t) => <option key={t} value={t}>{SECTION_LABEL[t]}</option>)}</select><input aria-label="Tiêu đề section" className="min-w-0 flex-1 bg-transparent text-xl font-semibold outline-none" value={activeSection.title} onChange={(e) => void updateSection(activeSection.id,(s) => ({...s,title:e.target.value}))}/></div><textarea aria-label="Ghi chú section" className="mt-2 w-full resize-y bg-transparent text-sm text-ink-3 outline-none" rows={1} placeholder="Ghi chú về cảm xúc, bối cảnh…" value={activeSection.notes} onChange={(e) => void updateSection(activeSection.id,(s) => ({...s,notes:e.target.value}))}/></div>
          <div className="space-y-1">{activeSection.lines.map((line,i) => <div key={line.id} onFocus={() => focus(activeSection.id,line.id)} className={`group flex gap-3 rounded-md px-2 py-2 ${activeLine?.id===line.id ? 'bg-surface' : ''}`}><span className="w-8 pt-2 text-right font-mono text-xs text-ink-3">{String(line.barStart+1).padStart(2,'0')}</span><textarea aria-label={`Bar ${line.barStart+1} lyrics`} rows={1} className="min-h-10 flex-1 resize-y border-b border-line/60 bg-transparent py-1 text-base leading-[1.8] outline-none focus:border-beat focus-visible:ring-2 focus-visible:ring-beat/50" placeholder="Viết một dòng…" value={line.text} onChange={(e) => void updateLine(line.id,e.target.value)} onSelect={(e) => { const t=e.currentTarget; const value=t.value.slice(t.selectionStart,t.selectionEnd); useProjectStore.getState().setSelection(value ? {sectionId:activeSection.id,lineId:line.id,selectedText:value,charStart:t.selectionStart,charEnd:t.selectionEnd} : null); }}/><span className="pt-2 text-[10px] text-ink-3">{line.text.trim() ? line.text.trim().split(/\s+/).length : 0} âm tiết</span></div>)}</div>
          <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" onClick={() => void addLine()}><Plus size={14}/> Thêm dòng</Button><Button size="sm" variant="ghost" onClick={() => { useProjectStore.getState().handoffToFlowLab(activeSection.id,activeLine?.id); }}><ArrowRight size={14}/> Thử flow</Button></div>
        </div>}
      </section>
      <aside className="hidden min-h-0 overflow-y-auto border-l border-line bg-panel p-3 lg:block">
        <ContextualSuggestionsPanel onDraft={(value) => setLastDraft(value)}/>
        <div className="mt-6 border-t border-line pt-4"><h2 className="studio-label mb-2 flex items-center gap-2 text-sm font-semibold"><Clock3 size={15}/> Phiên bản & takes</h2><p className="mb-2 text-xs text-ink-3">Chọn hai mốc để xem khác biệt. Khôi phục sẽ tạo bản an toàn trước.</p><div className="space-y-1">{versions.slice(0,12).map((v) => <div key={v.id} className="flex items-center gap-2 rounded bg-surface p-2 text-xs"><button className="min-w-0 flex-1 truncate text-left" onClick={() => selectVersion(v.id)}>{v.label}</button><Badge tone={v.kind==='manual'?'beat':'neutral'}>{v.kind}</Badge><Button size="sm" onClick={() => void restoreVersion(v.id)}>Khôi phục</Button></div>)}</div>{diffIds && <div className="mt-3 space-y-1 border-t border-line pt-3" aria-label="So sánh phiên bản">{diff.map((item,i)=><div key={i} className="text-xs">{item.status==='removed' && <del className="text-danger">{item.oldLine}</del>}{item.status==='added' && <ins className="text-ok no-underline">{item.newLine}</ins>}{item.status==='modified' && <span>{item.wordDiffs?.map((w,j)=><span key={j} className={w.type==='del'?'bg-danger/20 text-danger':w.type==='add'?'bg-ok/20 text-ok':''}>{w.value}</span>)}</span>}</div>)}</div>}</div>
      </aside>
    </div>
    {lastDraft && <div className="studio-glass fixed bottom-4 right-4 max-w-sm rounded-lg border border-line p-3 shadow-lg"><button className="float-right text-xs" onClick={()=>setLastDraft('')}>Đóng</button><p className="text-xs text-ink-2">Gợi ý nối ý (không phải lời viết sẵn)</p><p className="mt-1 text-sm">{lastDraft}</p></div>}
  </div>;
}

export function ContextualSuggestionsPanel({ onDraft }: { onDraft?: (value: string) => void }) {
  const selection = useProjectStore((s) => s.selection);
  const project = useProjectStore((s) => s.getActiveProject());
  const handoff = useProjectStore((s) => s.handoffToFlowLab);
  const setSelection = useProjectStore((s) => s.setSelection);
  const setView = useUiStore((s) => s.setView);
  const searchRhymes = useRhymeStore((s) => s.searchRhymes);
  const saveGroup = useRhymeStore((s) => s.saveRhymeBankGroup);
  const compute = useAdlibStore((s) => s.computeSuggestions);
  const [results, setResults] = useState<string[]>([]);
  const selected = selection?.selectedText ?? '';
  const linkedBeat = project?.storyBeats.find((b) => b.linkedSectionIds.includes(selection?.sectionId ?? ''));
  const nextBeat = linkedBeat ? project?.storyBeats.find((b) => b.enabled && b.order > linkedBeat.order) : undefined;
  return <section aria-label="Gợi ý theo vùng chọn"><h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Sparkles size={15}/> Trợ lý ngữ cảnh</h2>{selected ? <><p className="mb-2 line-clamp-2 text-xs text-ink-2">“{selected}”</p><div className="grid grid-cols-2 gap-1"><Button size="sm" onClick={async()=>{const found=await searchRhymes(selected); setResults(found.slice(0,6).map((r)=>`${r.text} — ${r.phoneticScore}% · ${r.explanationVi}`));}}>Tìm vần</Button><Button size="sm" onClick={async()=>{if(!project)return; await saveGroup({id:uid('rhyme'),projectId:project.id,title:`Vần quanh “${selected}”`,anchorWord:selected,dialect:project.dialect,items:[{id:uid('rhyme_item'),text:selected,rhymeTypes:[],phoneticScore:100,linkedLineId:selection?.lineId,addedAt:Date.now()}],updatedAt:Date.now()}); setResults(['Đã lưu cụm neo vào Kho vần.']);}}>Lưu vào kho vần</Button><Button size="sm" onClick={()=>{const from=linkedBeat?.label ?? 'đoạn trước'; const prompt=`Gợi ý nối ý: nhặt lại một chi tiết từ “${from}” rồi đổi góc nhìn.`; const connectors=nextBeat?.type==='turning_point'?'“nhưng rồi”, “mãi đến khi”, “cũng chính lúc ấy”':'“sau đó”, “vậy nên”, “đến cuối cùng”'; onDraft?.(prompt); setResults([prompt,`Từ nối tham khảo: ${connectors}.`]);}}>Nối ý</Button><Button size="sm" onClick={()=>{if(project)compute(project); setView('adlib-studio');}}>Gợi ý adlib</Button><Button size="sm" onClick={()=>{if(selection)handoff(selection.sectionId,selection.lineId);}}>Flow Lab</Button><Button size="sm" onClick={()=>setSelection(null)}>Bỏ chọn</Button></div><div className="mt-2 space-y-1">{results.map((r,i)=><p key={i} className="rounded bg-surface p-2 text-xs">{r}</p>)}</div></>:<p className="text-xs text-ink-3">Bôi đen từ hoặc cụm từ trong lyrics để xem công cụ tìm vần, lưu kho, gợi ý nối ý và adlib.</p>}</section>;
}

import { useEffect } from 'react';
import { Bookmark, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useRhymeStore } from '../../state/useRhymeStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';

export function RhymeBankPanel(){
 const projectId=useProjectStore(s=>s.activeProjectId);const banks=useRhymeStore(s=>s.rhymeBanks);const load=useRhymeStore(s=>s.loadRhymeBanks);const remove=useRhymeStore(s=>s.deleteRhymeBankGroup);const notify=useUiStore(s=>s.showToast);
 useEffect(()=>{void load(projectId);},[load,projectId]);
 if(!banks.length)return <section className="studio-card rounded-2xl p-4"><h2 className="flex items-center gap-2 font-semibold"><Bookmark className="h-4 w-4 text-beat" aria-hidden="true"/>Rhyme Bank</h2><p className="mt-3 text-sm text-ink-3">Chưa có nhóm vần trong dự án này. Từ màn Tìm vần, lưu những âm/cụm đáng giữ lại để quay về sau.</p></section>;
 return <section className="space-y-3"><header className="flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold"><Bookmark className="h-4 w-4 text-beat" aria-hidden="true"/>Kho vần <span className="studio-readout text-[10px] text-ink-2">{banks.length} nhóm</span></h2></header>{banks.map(group=><article key={group.id} className="studio-card rounded-2xl p-4"><header className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="studio-label">Âm neo</p><h3 className="mt-1 break-words text-lg font-semibold tracking-tight">{group.anchorWord}</h3><p className="mt-1 text-xs text-ink-3">{group.title} · {group.dialect==='north'?'Bắc':group.dialect==='central'?'Trung':'Nam'}</p></div><Button variant="ghost" size="icon" aria-label={`Xóa nhóm ${group.title}`} onClick={()=>{if(window.confirm(`Xóa nhóm “${group.title}”?`))void remove(group.id,group.projectId).then(()=>notify('Đã xóa nhóm vần.','ok'));}}><Trash2 className="h-4 w-4 text-danger" aria-hidden="true"/></Button></header><ul className="mt-4 grid min-w-0 gap-2 sm:grid-cols-2">{group.items.map(item=><li key={item.id} className="studio-well flex min-w-0 items-center justify-between gap-3 rounded-xl px-3 py-2.5"><div className="min-w-0"><span className="block truncate text-sm font-medium text-ink">{item.text}</span><span className="text-[10px] text-ink-3">{item.rhymeTypes.join(' · ')}</span></div><span className="studio-readout shrink-0 text-xs text-beat">{item.phoneticScore}%</span></li>)}</ul></article>)}</section>;
}
export default RhymeBankPanel;

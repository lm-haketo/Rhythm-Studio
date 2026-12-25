import { useState, type FormEvent } from 'react';
import { DIALECT_LABEL, MOODS, STARTER_TEMPLATES } from '../../shared/defaults';
import { clampBpm } from '../../shared/timing';
import type { Dialect } from '../../shared/types/phonology';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { Button, Modal } from '../../components/ui';

const TIME_SIGS: Array<{ label: string; n: 2 | 3 | 4 | 6; d: 4 | 8 }> = [
  { label: '4/4 (Chuẩn)', n: 4, d: 4 },
  { label: '3/4 (Waltz)', n: 3, d: 4 },
  { label: '6/8 (Nhịp kép)', n: 6, d: 8 },
  { label: '2/4 (Nhịp đôi)', n: 2, d: 4 },
];

export function NewProjectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const defaultDialect = useUiStore((s) => s.prefs.defaultDialect);
  const setView = useUiStore((s) => s.setView);
  const showToast = useUiStore((s) => s.showToast);
  const createProject = useProjectStore((s) => s.createProject);

  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState('');
  const [mood, setMood] = useState<string>('Tự sự');
  const [dialect, setDialect] = useState<Dialect>(defaultDialect);
  const [bpm, setBpm] = useState(90);
  const [sigIdx, setSigIdx] = useState(0);
  const [storyEnabled, setStoryEnabled] = useState(true);
  const [templateId, setTemplateId] = useState<string>('');

  const handleSelectTemplate = (id: string) => {
    setTemplateId(id);
    const tpl = STARTER_TEMPLATES.find((t) => t.id === id);
    if (!tpl) return;
    setTitle(tpl.name);
    setTheme(tpl.theme);
    setMood(tpl.mood);
    setDialect(tpl.dialect);
    setBpm(tpl.bpm);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const sig = TIME_SIGS[sigIdx] ?? TIME_SIGS[0];
    const project = await createProject({
      title: title.trim() || 'Bài mới chưa đặt tên',
      theme,
      mood,
      dialect,
      bpm: clampBpm(bpm),
      numerator: sig.n,
      denominator: sig.d,
      storyEnabled,
      templateId: templateId || undefined,
    });
    setTitle('');
    setTheme('');
    setTemplateId('');
    onClose();
    setView('workspace');
    showToast(`Đã tạo dự án "${project.title}"`, 'ok');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tạo dự án mới"
      subtitle="Lưu cục bộ trên thiết bị — có thể đổi mọi thiết lập bất cứ lúc nào."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="new-prj-template" className="studio-label mb-1.5 block">
            Mẫu khởi đầu nhanh (tùy chọn)
          </label>
          <select
            id="new-prj-template"
            value={templateId}
            onChange={(e) => handleSelectTemplate(e.target.value)}
            className="studio-input"
          >
            <option value="">Dự án trống (tự viết từ đầu)</option>
            {STARTER_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name} ({tpl.bpm} BPM)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="new-prj-title" className="studio-label mb-1.5 block">
            Tên bài hát / dự án
          </label>
          <input
            id="new-prj-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Đêm Sài Gòn không ngủ..."
            autoFocus
            className="studio-input"
          />
        </div>

        <div>
          <label htmlFor="new-prj-theme" className="studio-label mb-1.5 block">
            Chủ đề / ý tưởng cốt lõi (tùy chọn)
          </label>
          <input
            id="new-prj-theme"
            type="text"
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            placeholder="Kể về hành trình đi xa nhà, giữ lửa ước mơ..."
            className="studio-input"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="new-prj-mood" className="studio-label mb-1.5 block">
              Tông cảm xúc
            </label>
            <select
              id="new-prj-mood"
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              className="studio-input"
            >
              {MOODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="new-prj-dialect" className="studio-label mb-1.5 block">
              Phương ngữ gieo vần
            </label>
            <select
              id="new-prj-dialect"
              value={dialect}
              onChange={(e) => setDialect(e.target.value as Dialect)}
              className="studio-input"
            >
              {(['north', 'central', 'south'] as Dialect[]).map((d) => (
                <option key={d} value={d}>
                  {DIALECT_LABEL[d]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="new-prj-bpm" className="studio-label mb-1.5 block">
              BPM (60–200)
            </label>
            <input
              id="new-prj-bpm"
              type="number"
              min={60}
              max={200}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="studio-input font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="new-prj-sig" className="studio-label mb-1.5 block">
              Nhịp (Time Signature)
            </label>
            <select
              id="new-prj-sig"
              value={sigIdx}
              onChange={(e) => setSigIdx(Number(e.target.value))}
              className="studio-input font-mono"
            >
              {TIME_SIGS.map((s, i) => (
                <option key={s.label} value={i}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="studio-well flex cursor-pointer items-start gap-2.5 rounded-lg p-3.5 transition-colors hover:border-beat/40">
          <input
            type="checkbox"
            checked={storyEnabled}
            onChange={(e) => setStoryEnabled(e.target.checked)}
            className="mt-0.5 accent-beat"
          />
          <span className="text-xs leading-relaxed text-ink-2">
            <strong className="text-ink">Bật khung Story Structure 8 phần tham khảo</strong>
            <br />
            Mở đầu → Nhân vật → Bối cảnh → Xung đột → Phát triển → Bước ngoặt → Cao trào → Kết (có thể tùy chỉnh hoặc tắt sau).
          </span>
        </label>

        <div className="flex justify-end gap-2 border-t border-line pt-3">
          <Button variant="ghost" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" variant="primary">
            Tạo & Mở phòng viết
          </Button>
        </div>
      </form>
    </Modal>
  );
}

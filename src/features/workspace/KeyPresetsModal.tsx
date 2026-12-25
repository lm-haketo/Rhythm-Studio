import { useEffect, useState } from 'react';
import { ArrowRightLeft, Music, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { getSemitoneDelta, isValidChord } from '../../engines/chord';
import { LIMITS } from '../../shared/limits';
import { uid } from '../../shared/unicode';
import type { KeyVariantPreset } from '../../shared/types';

export interface KeyPresetsModalProps {
  open: boolean;
  onClose: () => void;
  currentKey?: string;
  keyVariants: KeyVariantPreset[];
  onUpdateKey: (nextKey: string) => void | Promise<void>;
  onSaveVariants: (variants: KeyVariantPreset[]) => void | Promise<void>;
  onApplyPreset: (preset: KeyVariantPreset, semitoneDelta: number) => void | Promise<void>;
}

export function formatSemitoneDelta(delta: number): string {
  if (delta === 0) return 'Cùng giọng (0)';
  return `${delta > 0 ? '+' : ''}${delta} bán cung`;
}

function isValidKeySignature(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return trimmed
    .split('->')
    .every((part) => isValidChord(part.trim()));
}

export function KeyPresetsModal({
  open,
  onClose,
  currentKey,
  keyVariants,
  onUpdateKey,
  onSaveVariants,
  onApplyPreset,
}: KeyPresetsModalProps) {
  const [baseKeyInput, setBaseKeyInput] = useState(currentKey ?? '');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [labelInput, setLabelInput] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [noteInput, setNoteInput] = useState('');

  useEffect(() => {
    if (open) {
      setBaseKeyInput(currentKey ?? '');
    }
  }, [open, currentKey]);

  const resetForm = () => {
    setEditingId(null);
    setLabelInput('');
    setKeyInput('');
    setNoteInput('');
  };

  const handleSaveBaseKey = async () => {
    const normalized = baseKeyInput.normalize('NFC').trim().slice(0, LIMITS.MAX_KEY_CHARS);
    await onUpdateKey(normalized);
  };

  const handleEditStart = (preset: KeyVariantPreset) => {
    setEditingId(preset.id);
    setLabelInput(preset.label);
    setKeyInput(preset.key);
    setNoteInput(preset.note ?? '');
  };

  const handleDelete = async (id: string) => {
    const next = keyVariants.filter((v) => v.id !== id);
    await onSaveVariants(next);
    if (editingId === id) resetForm();
  };

  const handleSubmitPreset = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = labelInput.normalize('NFC').trim().slice(0, 60);
    const key = keyInput.normalize('NFC').trim().slice(0, LIMITS.MAX_KEY_CHARS);
    const note = noteInput.normalize('NFC').trim().slice(0, 200);
    if (!label || !key) return;

    if (editingId) {
      const next = keyVariants.map((v) =>
        v.id === editingId
          ? { ...v, label, key, ...(note ? { note } : { note: undefined }) }
          : v,
      );
      await onSaveVariants(next);
      resetForm();
      return;
    }

    if (keyVariants.length >= LIMITS.MAX_KEY_VARIANTS) return;

    const created: KeyVariantPreset = {
      id: uid('kv'),
      label,
      key,
      ...(note ? { note } : {}),
    };
    await onSaveVariants([...keyVariants, created]);
    resetForm();
  };

  const previewDelta =
    currentKey && keyInput.trim() && isValidKeySignature(currentKey) && isValidKeySignature(keyInput)
      ? getSemitoneDelta(currentKey, keyInput.trim())
      : null;

  const atLimit = !editingId && keyVariants.length >= LIMITS.MAX_KEY_VARIANTS;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Giọng bài & Preset chuyển giọng"
      subtitle="Quản lý giọng gốc và các phương án biểu diễn (feat, acoustic, nâng/hạ tông)."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        {/* Giọng hiện tại của bài */}
        <section className="rounded-xl border border-line bg-well p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-ink-2">Giọng hiện tại của bài</p>
              <p className="text-[11px] text-ink-3">
                Hỗ trợ giọng đơn (Am, C#, Bb) hoặc chuyển giọng (Fm -&gt; Dm).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label="Giọng gốc của bài"
                maxLength={LIMITS.MAX_KEY_CHARS}
                placeholder="VD: Am"
                value={baseKeyInput}
                onChange={(e) => setBaseKeyInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSaveBaseKey();
                  }
                }}
                className="studio-input h-8 w-32 px-2.5 font-mono text-xs"
              />
              <Button size="sm" variant="secondary" onClick={() => void handleSaveBaseKey()}>
                Lưu giọng
              </Button>
            </div>
          </div>
        </section>

        {/* Danh sách preset đã lưu */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-2">
              <Music className="h-3.5 w-3.5 text-beat" aria-hidden="true" />
              Preset đã lưu ({keyVariants.length}/{LIMITS.MAX_KEY_VARIANTS})
            </h3>
          </div>

          {keyVariants.length === 0 ? (
            <p className="rounded-lg border border-line bg-panel/60 px-4 py-5 text-center text-xs text-ink-3">
              Chưa có preset nào. Thêm phiên bản giọng cho ca sĩ khách mời hoặc bản acoustic bên dưới.
            </p>
          ) : (
            <ul className="space-y-2">
              {keyVariants.map((preset) => {
                const delta = currentKey ? getSemitoneDelta(currentKey, preset.key) : 0;
                const isSameKey =
                  Boolean(currentKey) &&
                  currentKey?.trim().toLowerCase() === preset.key.trim().toLowerCase();
                return (
                  <li
                    key={preset.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-panel px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-ink">
                          {preset.label}
                        </span>
                        <span className="rounded-md border border-amber-500/35 bg-amber-500/15 px-1.5 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-200">
                          {preset.key}
                        </span>
                        {currentKey && (
                          <span className="font-mono text-[11px] text-ink-3">
                            {formatSemitoneDelta(delta)}
                          </span>
                        )}
                      </div>
                      {preset.note && (
                        <p className="mt-1 truncate text-xs text-ink-3">{preset.note}</p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        size="sm"
                        variant={isSameKey ? 'secondary' : 'primary'}
                        onClick={() => void onApplyPreset(preset, delta)}
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        Chuyển giọng
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Sửa preset ${preset.label}`}
                        onClick={() => handleEditStart(preset)}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Xóa preset ${preset.label}`}
                        onClick={() => void handleDelete(preset.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Form thêm / sửa preset */}
        <form
          onSubmit={(e) => void handleSubmitPreset(e)}
          className="space-y-3 rounded-xl border border-line bg-well p-3.5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-ink">
              {editingId ? 'Chỉnh sửa preset' : 'Thêm preset mới'}
            </h3>
            {editingId && (
              <button
                type="button"
                className="text-xs text-ink-3 hover:text-ink"
                onClick={resetForm}
              >
                Hủy sửa
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="space-y-1 text-xs text-ink-2">
              <span>Tên phiên bản</span>
              <input
                type="text"
                aria-label="Tên preset"
                maxLength={60}
                placeholder="VD: Feat. Ca sĩ nữ"
                value={labelInput}
                onChange={(e) => setLabelInput(e.target.value)}
                className="studio-input h-8 w-full px-2.5 text-xs"
              />
            </label>
            <label className="space-y-1 text-xs text-ink-2">
              <span className="flex items-center justify-between">
                <span>Giọng đích</span>
                {previewDelta !== null && (
                  <span className="font-mono text-[10px] text-amber-600 dark:text-amber-300">
                    {formatSemitoneDelta(previewDelta)}
                  </span>
                )}
              </span>
              <input
                type="text"
                aria-label="Giọng đích của preset"
                maxLength={LIMITS.MAX_KEY_CHARS}
                placeholder="VD: Cm hoặc Fm -> Dm"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                className="studio-input h-8 w-full px-2.5 font-mono text-xs"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs text-ink-2">
            <span>Ghi chú (tuỳ chọn)</span>
            <input
              type="text"
              aria-label="Ghi chú preset"
              maxLength={200}
              placeholder="VD: Capo ngăn 3, hát nhẹ đoạn verse 1…"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="studio-input h-8 w-full px-2.5 text-xs"
            />
          </label>

          <div className="flex items-center justify-between gap-2 pt-1">
            {atLimit ? (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                Đã đạt tối đa {LIMITS.MAX_KEY_VARIANTS} preset cho dự án này.
              </p>
            ) : (
              <span className="text-[11px] text-ink-3">
                Bấm “Chuyển giọng” để tự động dịch toàn bộ hợp âm trong bài.
              </span>
            )}
            <Button
              type="submit"
              size="sm"
              variant="primary"
              disabled={!labelInput.trim() || !keyInput.trim() || atLimit}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {editingId ? 'Cập nhật' : 'Thêm preset'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

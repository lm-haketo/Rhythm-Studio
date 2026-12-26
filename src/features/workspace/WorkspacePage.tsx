import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  CopyPlus,
  Download,
  Globe,
  GripVertical,
  HelpCircle,
  Highlighter,
  Link2,
  Lock,
  Maximize2,
  Music,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuthStore } from '../../state/useAuthStore';
import { useProjectStore } from '../../state/useProjectStore';
import { useUiStore } from '../../state/useUiStore';
import { useRhymeStore } from '../../state/useRhymeStore';
import { useAdlibStore } from '../../state/useAdlibStore';
import { useFlowStore } from '../../state/useFlowStore';
import { Modal, MorphActionButton } from '../../components/ui';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { safeHttpsUrl } from '../../storage/validate';
import { diffVersionPayloads } from '../../engines/story';
import { generateSpoonerisms } from '../../engines/phonology';
import {
  getDiatonicChords,
  playChordPreview,
  stripChordsForPhonology,
  transposeKeySignature,
} from '../../engines/chord';
import { clampBpm } from '../../shared/timing';
import { uid } from '../../shared/unicode';
import type { KeyVariantPreset, LyricLine, LyricSection, StoryBeat } from '../../shared/types';
import { ChordInlineText, hasChordsOrCues, transposeSections } from './ChordInlineText';
import { KeyPresetsModal } from './KeyPresetsModal';
import { computeSectionRhymeTokens } from './rhymeHighlight';
import { TeleprompterModal } from './TeleprompterModal';

const SECTION_TYPES = ['intro', 'verse', 'pre_hook', 'hook', 'bridge', 'outro', 'skit'] as const;
const SECTION_LABEL: Record<string, string> = {
  intro: 'Intro',
  verse: 'Verse',
  pre_hook: 'Pre-hook',
  hook: 'Hook',
  bridge: 'Bridge',
  outro: 'Outro',
  skit: 'Skit',
};

const SECTION_BADGE_CLASS: Record<string, string> = {
  intro: 'border border-sky-500/25 bg-sky-500/[0.12] text-sky-700 dark:text-sky-300',
  verse: 'border border-emerald-500/25 bg-emerald-500/[0.12] text-emerald-700 dark:text-emerald-300',
  pre_hook: 'border border-amber-500/25 bg-amber-500/[0.12] text-amber-700 dark:text-amber-300',
  hook: 'border border-rose-500/25 bg-rose-500/[0.12] text-rose-700 dark:text-rose-300',
  bridge: 'border border-violet-500/25 bg-violet-500/[0.12] text-violet-700 dark:text-violet-300',
  outro: 'border border-slate-500/25 bg-slate-500/[0.12] text-slate-700 dark:text-slate-300',
  skit: 'border border-cyan-500/25 bg-cyan-500/[0.12] text-cyan-700 dark:text-cyan-300',
};

interface LyricLineTextareaProps {
  lineId: string;
  barNumber: number;
  value: string;
  fontSize: number;
  rhymeHighlight: boolean;
  registerRef: (id: string, el: HTMLTextAreaElement | null) => void;
  onChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onSelect: (e: React.SyntheticEvent<HTMLTextAreaElement>) => void;
}

const LyricLineTextarea = memo(function LyricLineTextarea({
  lineId,
  barNumber,
  value,
  fontSize,
  rhymeHighlight,
  registerRef,
  onChange,
  onKeyDown,
  onSelect,
}: LyricLineTextareaProps) {
  const localRef = useRef<HTMLTextAreaElement | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = localRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const nextWidth = Math.round(entries[0]?.contentRect.width ?? 0);
      setWidth((prev) => (prev === nextWidth ? prev : nextWidth));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = localRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value, fontSize, width]);

  return (
    <textarea
      rows={1}
      ref={(el) => {
        localRef.current = el;
        registerRef(lineId, el);
      }}
      aria-label={`Bar ${barNumber} lyrics`}
      style={{ fontSize: `${fontSize}px` }}
      className={`relative block w-full resize-none overflow-hidden whitespace-pre-wrap break-words bg-transparent py-1.5 leading-[1.8] outline-none placeholder:text-ink-3/45 ${
        rhymeHighlight && value ? 'text-transparent caret-ink' : 'text-ink'
      }`}
      placeholder="Viết lời bài hát tại đây (nhấn Enter để xuống bar mới)…"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      onSelect={onSelect}
    />
  );
});

export function WorkspacePage() {
  const project = useProjectStore((s) => s.getActiveProject());
  const createProject = useProjectStore((s) => s.createProject);
  const setProjectPublicFlag = useProjectStore((s) => s.setProjectPublicFlag);
  const user = useAuthStore((s) => s.user);
  const setProjectVisibility = useAuthStore((s) => s.setProjectVisibility);
  const activeSectionId = useProjectStore((s) => s.activeSectionId);
  const activeLineId = useProjectStore((s) => s.activeLineId);
  const mutate = useProjectStore((s) => s.mutateActiveProject);
  const focus = useProjectStore((s) => s.setActiveFocus);
  const versions = useProjectStore((s) => s.versions);
  const restoreVersion = useProjectStore((s) => s.restoreVersion);
  const setView = useUiStore((s) => s.setView);
  const showToast = useUiStore((s) => s.showToast);
  const editorFontSize = useUiStore((s) => s.prefs.editorFontSize);
  const lineRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const drawerRef = useRef<HTMLElement | null>(null);
  const hintsRef = useRef<HTMLDivElement | null>(null);
  const sectionNavRef = useRef<HTMLElement | null>(null);
  const sectionTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [drawer, setDrawer] = useState<'none' | 'story' | 'versions'>('none');
  const [diffIds, setDiffIds] = useState<[string, string] | null>(null);
  const [rhymeHighlight, setRhymeHighlight] = useState(true);
  const [showChordOverlay, setShowChordOverlay] = useState(true);
  const [showQuickChordBar, setShowQuickChordBar] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [teleprompterOpen, setTeleprompterOpen] = useState(false);
  const [keyPresetsOpen, setKeyPresetsOpen] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishDemoUrl, setPublishDemoUrl] = useState('');
  const [publishDemoError, setPublishDemoError] = useState<string | null>(null);
  const [unpublishing, setUnpublishing] = useState(false);
  const [canScrollSectionsLeft, setCanScrollSectionsLeft] = useState(false);
  const [canScrollSectionsRight, setCanScrollSectionsRight] = useState(false);
  const [dragSectionId, setDragSectionId] = useState<string | null>(null);
  const [dragOverSectionId, setDragOverSectionId] = useState<string | null>(null);

  const sections = project?.sections ?? [];
  const activeSection = sections.find((s) => s.id === activeSectionId) ?? sections[0];
  const activeSectionIndex = activeSection
    ? sections.findIndex((s) => s.id === activeSection.id)
    : -1;
  const activeLine =
    activeSection?.lines.find((l) => l.id === activeLineId) ?? activeSection?.lines[0];

  const diff = useMemo(() => {
    if (!diffIds) return [];
    const left = versions.find((v) => v.id === diffIds[0]);
    const right = versions.find((v) => v.id === diffIds[1]);
    return left && right ? diffVersionPayloads(left.payload, right.payload) : [];
  }, [diffIds, versions]);

  const rhymeTokensByLine = useMemo(() => {
    if (!rhymeHighlight || !activeSection) return null;
    return computeSectionRhymeTokens(activeSection.lines);
  }, [rhymeHighlight, activeSection]);

  const quickDiatonicChords = useMemo(
    () => getDiatonicChords(project?.musicalKey),
    [project?.musicalKey],
  );

  const sectionSyllableTotal = useMemo(() => {
    if (!activeSection) return 0;
    return activeSection.lines.reduce((acc, l) => {
      const stripped = stripChordsForPhonology(l.text);
      return acc + (stripped ? stripped.split(/\s+/).length : 0);
    }, 0);
  }, [activeSection]);

  const projectId = project?.id;

  useEffect(() => {
    if (!projectId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setRhymeHighlight((v) => !v);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setTeleprompterOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;
    const timer = window.setTimeout(() => {
      void useProjectStore.getState().saveVersion('auto', 'Tự lưu điểm kiểm tra');
    }, 180_000);
    return () => window.clearTimeout(timer);
  }, [projectId]);

  useEffect(() => {
    if (drawer !== 'none') {
      drawerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [drawer]);

  useEffect(() => {
    if (showHints) {
      hintsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [showHints]);

  const syncSectionScrollState = () => {
    const el = sectionNavRef.current;
    if (!el) {
      setCanScrollSectionsLeft(false);
      setCanScrollSectionsRight(false);
      return;
    }
    setCanScrollSectionsLeft(el.scrollLeft > 2);
    setCanScrollSectionsRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };

  useEffect(() => {
    const el = sectionNavRef.current;
    if (!el) return;
    syncSectionScrollState();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      syncSectionScrollState();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [projectId, sections.length]);

  useEffect(() => {
    if (!activeSection?.id) return;
    sectionTabRefs.current[activeSection.id]?.scrollIntoView?.({
      behavior: 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
    const timer = window.setTimeout(syncSectionScrollState, 180);
    return () => window.clearTimeout(timer);
  }, [activeSection?.id]);

  if (!project) {
    return (
      <div className="mx-auto max-w-2xl p-6 sm:p-10">
        <EmptyState
          title="Chưa có dự án nào đang mở"
          description="Tạo nhanh một bản nháp để bắt đầu viết lời, dò vần và thử nhịp ngay."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                variant="primary"
                onClick={async () => {
                  await createProject({ title: 'Bản nháp mới', dialect: 'north' });
                  showToast('Đã tạo bản nháp mới.', 'ok');
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Viết ngay bản nháp mới
              </Button>
              <Button variant="secondary" onClick={() => setView('projects')}>
                Mở dự án có sẵn
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const updateSection = async (sectionId: string, updater: (s: LyricSection) => LyricSection) => {
    await mutate((p) => ({
      ...p,
      sections: p.sections.map((s) => (s.id === sectionId ? updater(s) : s)),
    }));
  };

  const updateLine = async (lineId: string, text: string) => {
    if (!activeSection) return;
    await updateSection(activeSection.id, (s) => ({
      ...s,
      lines: s.lines.map((l) => (l.id === lineId ? { ...l, text: text.normalize('NFC') } : l)),
    }));
  };

  const addSection = async () => {
    const type = 'verse';
    const line: LyricLine = { id: uid('line'), text: '', barStart: 0, barSpan: 1, notes: '' };
    const section: LyricSection = {
      id: uid('section'),
      type,
      title: `Verse ${sections.filter((s) => s.type === type).length + 1}`,
      order: sections.length,
      notes: '',
      lines: [line],
    };
    await mutate((p) => ({ ...p, sections: [...p.sections, section] }));
    focus(section.id, line.id);
  };

  const duplicateSection = async (sectionId: string) => {
    const srcIdx = sections.findIndex((s) => s.id === sectionId);
    const src = srcIdx >= 0 ? sections[srcIdx] : null;
    if (!src) return;
    const clonedLines: LyricLine[] = src.lines.map((l, idx) => ({
      ...l,
      id: uid('line'),
      barStart: idx,
    }));
    const clone: LyricSection = {
      ...src,
      id: uid('section'),
      title: `${src.title} (bản sao)`,
      lines: clonedLines,
    };
    await mutate((p) => {
      const next = [...p.sections];
      next.splice(srcIdx + 1, 0, clone);
      return {
        ...p,
        sections: next.map((item, idx) => ({ ...item, order: idx })),
      };
    });
    focus(clone.id, clonedLines[0]?.id ?? null);
    showToast(`Đã nhân bản "${src.title}".`, 'ok');
  };

  const reorderSections = async (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= sections.length ||
      toIndex >= sections.length
    ) {
      return;
    }
    await mutate((p) => {
      const next = [...p.sections];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return p;
      next.splice(toIndex, 0, moved);
      return {
        ...p,
        sections: next.map((item, idx) => ({ ...item, order: idx })),
      };
    });
  };

  const moveActiveSection = async (delta: -1 | 1) => {
    if (activeSectionIndex < 0) return;
    await reorderSections(activeSectionIndex, activeSectionIndex + delta);
  };

  const removeSection = async (sectionId: string) => {
    if (sections.length <= 1) return;
    const idx = sections.findIndex((s) => s.id === sectionId);
    if (idx < 0) return;
    const target = sections[idx];
    const nextFocus = idx > 0 ? sections[idx - 1] : sections[idx + 1];
    await mutate((p) => {
      const next = p.sections.filter((item) => item.id !== sectionId);
      return {
        ...p,
        sections: next.map((item, order) => ({ ...item, order })),
      };
    });
    if (nextFocus) {
      focus(nextFocus.id, nextFocus.lines[0]?.id ?? null);
    }
    showToast(`Đã xóa đoạn "${target.title}".`, 'ok');
  };

  const scrollSectionsBy = (delta: number) => {
    sectionNavRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const addLineAfter = async (afterIndex?: number) => {
    if (!activeSection) return;
    const insertAt = afterIndex !== undefined ? afterIndex + 1 : activeSection.lines.length;
    const line: LyricLine = {
      id: uid('line'),
      text: '',
      barStart: insertAt,
      barSpan: 1,
      notes: '',
    };
    await updateSection(activeSection.id, (s) => {
      const next = [...s.lines];
      next.splice(insertAt, 0, line);
      return {
        ...s,
        lines: next.map((item, idx) => ({ ...item, barStart: idx })),
      };
    });
    focus(activeSection.id, line.id);
    window.requestAnimationFrame(() => {
      lineRefs.current[line.id]?.focus();
    });
  };

  const addSectionTemplate = async (type: LyricSection['type'], barCount: number) => {
    const count = sections.filter((s) => s.type === type).length + 1;
    const lines: LyricLine[] = Array.from({ length: barCount }, (_, idx) => ({
      id: uid('line'),
      text: '',
      barStart: idx,
      barSpan: 1,
      notes: '',
    }));
    const section: LyricSection = {
      id: uid('section'),
      type,
      title: `${SECTION_LABEL[type] ?? type} ${count}`,
      order: sections.length,
      notes: '',
      lines,
    };
    await mutate((p) => ({ ...p, sections: [...p.sections, section] }));
    focus(section.id, lines[0].id);
  };

  const duplicateLineAfter = async (index: number) => {
    if (!activeSection) return;
    const source = activeSection.lines[index];
    if (!source) return;
    const copy: LyricLine = {
      ...source,
      id: uid('line'),
      barStart: index + 1,
    };
    await updateSection(activeSection.id, (s) => {
      const next = [...s.lines];
      next.splice(index + 1, 0, copy);
      return {
        ...s,
        lines: next.map((item, idx) => ({ ...item, barStart: idx })),
      };
    });
    focus(activeSection.id, copy.id);
    window.requestAnimationFrame(() => {
      lineRefs.current[copy.id]?.focus();
    });
  };

  const removeLineAt = async (index: number) => {
    if (!activeSection || activeSection.lines.length <= 1) return;
    const nextFocusLine =
      index > 0 ? activeSection.lines[index - 1] : activeSection.lines[1];
    await updateSection(activeSection.id, (s) => {
      const next = s.lines.filter((_, idx) => idx !== index);
      return {
        ...s,
        lines: next.map((item, idx) => ({ ...item, barStart: idx })),
      };
    });
    if (nextFocusLine) {
      focus(activeSection.id, nextFocusLine.id);
      window.requestAnimationFrame(() => {
        lineRefs.current[nextFocusLine.id]?.focus();
      });
    }
  };

  const formatLyrics = (markdown: boolean) =>
    sections
      .map((s) => {
        const header = markdown ? `## [${SECTION_LABEL[s.type] ?? s.type}] ${s.title}` : `[${s.title}]`;
        const body = s.lines.map((l) => l.text).join('\n');
        return `${header}\n${body}`;
      })
      .join('\n\n');

  const exportFile = (ext: 'txt' | 'md') => {
    const content = formatLyrics(ext === 'md');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'lyrics'}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Đã xuất file .${ext}`, 'ok');
  };

  const copyFormattedLyrics = async () => {
    try {
      await navigator.clipboard.writeText(formatLyrics(false));
      showToast('Đã sao chép toàn bộ lyrics.', 'ok');
    } catch {
      showToast('Không thể truy cập clipboard.', 'danger');
    }
  };

  const changeStoryBeat = async (beatId: string, patch: Partial<StoryBeat>) => {
    await mutate((p) => ({
      ...p,
      storyBeats: p.storyBeats.map((b) => (b.id === beatId ? { ...b, ...patch } : b)),
    }));
  };

  const selectVersion = (id: string) =>
    setDiffIds((old) => (old ? [old[1], id] : [id, id]));

  const applyTransposeToProject = async (semitones: number, targetKey?: string) => {
    if (semitones === 0 && targetKey === undefined) return;
    await mutate((p) => {
      const nextSections =
        semitones !== 0 ? transposeSections(p.sections, semitones) : p.sections;
      const nextKey =
        targetKey !== undefined
          ? targetKey
          : p.musicalKey && semitones !== 0
            ? transposeKeySignature(p.musicalKey, semitones)
            : p.musicalKey;
      return {
        ...p,
        sections: nextSections,
        musicalKey: nextKey || undefined,
      };
    });
    if (targetKey) {
      showToast(
        semitones !== 0
          ? `Đã chuyển sang giọng ${targetKey} (${semitones > 0 ? `+${semitones}` : semitones} bán cung).`
          : `Đã chuyển giọng bài sang ${targetKey}.`,
        'ok',
      );
    } else if (semitones !== 0) {
      showToast(
        `Đã dịch toàn bộ hợp âm ${semitones > 0 ? `+${semitones}` : semitones} bán cung.`,
        'ok',
      );
    }
  };

  const handleUpdateKey = async (nextKey: string) => {
    await mutate((p) => ({ ...p, musicalKey: nextKey || undefined }));
    showToast(nextKey ? `Đã đặt giọng bài: ${nextKey}.` : 'Đã xóa giọng bài.', 'ok');
  };

  const handleSaveKeyVariants = async (variants: KeyVariantPreset[]) => {
    await mutate((p) => ({ ...p, keyVariants: variants }));
  };

  const handleApplyKeyPreset = async (preset: KeyVariantPreset, semitoneDelta: number) => {
    await applyTransposeToProject(semitoneDelta, preset.key);
    setKeyPresetsOpen(false);
  };

  const handleUpdateStageBpm = (bpm: number) => {
    const clamped = clampBpm(bpm);
    const nextGrid = { ...project.beatGrid, bpm: clamped };
    useFlowStore.getState().syncBeatGrid(nextGrid);
    void mutate((p) => ({ ...p, beatGrid: { ...p.beatGrid, bpm: clamped } }));
  };

  const openPublishModal = () => {
    setPublishDemoUrl(project.demoUrl ?? '');
    setPublishDemoError(null);
    setPublishModalOpen(true);
  };

  const shareUrl = `${window.location.origin}${window.location.pathname}#/community?id=${project.id}`;

  const handlePublish = async (): Promise<boolean> => {
    if (!user) return false;
    const rawDemo = publishDemoUrl.trim();
    let cleanDemoUrl: string | undefined;
    if (rawDemo) {
      cleanDemoUrl = safeHttpsUrl(rawDemo);
      if (!cleanDemoUrl) {
        setPublishDemoError('Link demo không hợp lệ — chỉ chấp nhận URL bắt đầu bằng https:// (tối đa 300 ký tự).');
        return false;
      }
    }
    setPublishDemoError(null);

    const wasPublic = Boolean(project.isPublic);
    await mutate((p) => ({ ...p, demoUrl: cleanDemoUrl }));
    const updated = await setProjectPublicFlag(project.id, true);
    if (!updated) {
      showToast('Không thể cập nhật trạng thái dự án.', 'danger');
      return false;
    }
    const payload = { ...updated, demoUrl: cleanDemoUrl };
    const ok = await setProjectVisibility(payload, true);
    if (!ok) {
      await setProjectPublicFlag(project.id, wasPublic);
      showToast('Không thể đồng bộ bản công khai lên Cloud DB.', 'danger');
      return false;
    }
    setPublishDemoUrl(cleanDemoUrl ?? '');
    showToast(
      wasPublic
        ? 'Đã cập nhật bản công khai trên Cộng đồng.'
        : 'Đã xuất bản lên Web — mọi người có thể xem qua link chia sẻ.',
      'ok',
    );
    return true;
  };

  const handleUnpublish = async () => {
    if (!user || unpublishing || !project.isPublic) return;
    setUnpublishing(true);
    try {
      const updated = await setProjectPublicFlag(project.id, false);
      if (!updated) {
        showToast('Không thể cập nhật trạng thái dự án.', 'danger');
        return;
      }
      const ok = await setProjectVisibility(updated, false);
      if (!ok) {
        await setProjectPublicFlag(project.id, true);
        showToast('Không thể chuyển về Riêng tư trên Cloud DB.', 'danger');
        return;
      }
      showToast('Đã chuyển dự án về Riêng tư.', 'ok');
    } finally {
      setUnpublishing(false);
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Đã sao chép link chia sẻ.', 'ok');
    } catch {
      showToast('Không thể truy cập clipboard.', 'danger');
    }
  };

  const handleQuickInsertChord = async (chord: string) => {
    playChordPreview(chord);
    if (!activeSection || !activeLine) return;
    const token = `[${chord}]`;
    const textarea = lineRefs.current[activeLine.id];
    const start = textarea?.selectionStart;
    const end = textarea?.selectionEnd;

    let nextText: string;
    if (
      textarea &&
      typeof start === 'number' &&
      typeof end === 'number' &&
      document.activeElement === textarea
    ) {
      nextText = `${activeLine.text.slice(0, start)}${token}${activeLine.text.slice(end)}`;
    } else {
      const prefix =
        activeLine.text.length > 0 && !activeLine.text.endsWith(' ') ? ' ' : '';
      nextText = `${activeLine.text}${prefix}${token} `;
    }
    await updateLine(activeLine.id, nextText);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas text-ink">
      {/* Studio Workspace Console: Section Strip + Structured Tool Clusters */}
      <div className="border-b border-line bg-panel">
        {/* Tier 1: Section Navigation Rail (scrollable + drag-and-drop reorder + clone/move) */}
        <div className="flex items-center gap-1.5 border-b border-line/70 px-2 py-1.5 sm:px-3">
          {canScrollSectionsLeft && (
            <button
              type="button"
              aria-label="Cuộn section sang trái"
              title="Cuộn sang trái"
              onClick={() => scrollSectionsBy(-220)}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line bg-well text-ink-2 transition-colors hover:bg-hover hover:text-ink"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <nav
            ref={sectionNavRef}
            aria-label="Sections"
            onScroll={syncSectionScrollState}
            onWheel={(e) => {
              const el = sectionNavRef.current;
              if (!el || el.scrollWidth <= el.clientWidth) return;
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                el.scrollLeft += e.deltaY;
              }
            }}
            className="flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto scroll-smooth no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {sections.map((s, idx) => {
              const isActive = activeSection?.id === s.id;
              const isDragging = dragSectionId === s.id;
              const isDragOver = dragOverSectionId === s.id && dragSectionId !== s.id;
              return (
                <button
                  key={s.id}
                  ref={(el) => {
                    if (el) sectionTabRefs.current[s.id] = el;
                    else delete sectionTabRefs.current[s.id];
                  }}
                  type="button"
                  draggable={sections.length > 1}
                  title="Bấm để mở · Kéo thả để đổi vị trí"
                  onDragStart={(e) => {
                    setDragSectionId(s.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', s.id);
                  }}
                  onDragOver={(e) => {
                    if (!dragSectionId || dragSectionId === s.id) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverSectionId !== s.id) setDragOverSectionId(s.id);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const draggedId = dragSectionId || e.dataTransfer.getData('text/plain');
                    const fromIdx = sections.findIndex((item) => item.id === draggedId);
                    setDragSectionId(null);
                    setDragOverSectionId(null);
                    if (fromIdx >= 0 && fromIdx !== idx) {
                      void reorderSections(fromIdx, idx);
                    }
                  }}
                  onDragEnd={() => {
                    setDragSectionId(null);
                    setDragOverSectionId(null);
                  }}
                  onClick={() => focus(s.id, s.lines[0]?.id)}
                  className={`group relative flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat ${
                    isActive
                      ? 'border border-line bg-elevated font-semibold text-ink'
                      : 'border border-transparent font-medium text-ink-3 hover:bg-hover hover:text-ink-2'
                  } ${isDragging ? 'opacity-50' : ''} ${isDragOver ? 'ring-2 ring-beat' : ''}`}
                >
                  {sections.length > 1 && (
                    <GripVertical
                      className={`h-3 w-3 shrink-0 cursor-grab text-ink-3 transition-opacity ${
                        isActive ? 'opacity-60' : 'opacity-0 group-hover:opacity-60'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase leading-none ${
                      SECTION_BADGE_CLASS[s.type] ??
                      'border border-line bg-panel text-ink-3'
                    }`}
                  >
                    {SECTION_LABEL[s.type] ?? s.type}
                  </span>
                  <span>{s.title}</span>
                  <span className="font-mono text-[10px] tabular-nums text-ink-3">
                    {s.lines.length}b
                  </span>
                  {isActive && (
                    <span
                      className="absolute inset-x-2 bottom-0 h-[2px] rounded-t bg-beat"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>
          {canScrollSectionsRight && (
            <button
              type="button"
              aria-label="Cuộn section sang phải"
              title="Cuộn sang phải"
              onClick={() => scrollSectionsBy(220)}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line bg-well text-ink-2 transition-colors hover:bg-hover hover:text-ink"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <div className="flex shrink-0 items-center gap-0.5 border-l border-line/70 pl-1.5">
            {activeSection && sections.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Di chuyển đoạn sang trái"
                  title="Di chuyển đoạn sang trái"
                  disabled={activeSectionIndex <= 0}
                  onClick={() => void moveActiveSection(-1)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Di chuyển đoạn sang phải"
                  title="Di chuyển đoạn sang phải"
                  disabled={activeSectionIndex >= sections.length - 1}
                  onClick={() => void moveActiveSection(1)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            )}
            {activeSection && (
              <button
                type="button"
                aria-label="Nhân bản đoạn này"
                title="Nhân bản đoạn này"
                onClick={() => void duplicateSection(activeSection.id)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-hover hover:text-ink"
              >
                <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {activeSection && sections.length > 1 && (
              <button
                type="button"
                aria-label="Xóa đoạn này"
                title="Xóa đoạn này"
                onClick={() => void removeSection(activeSection.id)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-danger/10 hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              aria-label="Thêm section"
              title="Thêm đoạn mới"
              onClick={() => void addSection()}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-transparent text-ink-3 transition-colors hover:border-line hover:bg-hover hover:text-ink"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Tier 2: Compact Primary Action Strip + Collapsible Secondary Tools on Mobile */}
        <div className="flex flex-col gap-1.5 bg-well/45 px-2.5 py-1.5 sm:px-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-2">
          {/* Primary Action Strip (always visible) */}
          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setKeyPresetsOpen(true)}
              title="Quản lý giọng bài & preset chuyển giọng"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-panel px-2 font-mono text-xs font-semibold text-amber-700 transition-colors hover:bg-hover dark:text-amber-300"
            >
              <Music className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="max-w-[92px] truncate sm:max-w-none">
                {project.musicalKey || 'Giọng'}
              </span>
            </button>

            <Button
              size="sm"
              variant={rhymeHighlight ? 'secondary' : 'ghost'}
              aria-pressed={rhymeHighlight}
              title="Tô màu vần (Ctrl+Shift+R)"
              onClick={() => setRhymeHighlight((v) => !v)}
            >
              <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
              Vần
            </Button>

            <Button
              size="sm"
              variant="ghost"
              title="Chế độ Sân khấu / Teleprompter (Ctrl+Shift+P)"
              onClick={() => setTeleprompterOpen(true)}
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sân khấu</span>
              <span className="sr-only"> Teleprompter</span>
            </Button>

            <Button
              size="sm"
              variant={drawer === 'story' ? 'secondary' : 'ghost'}
              aria-pressed={drawer === 'story'}
              onClick={() => setDrawer((d) => (d === 'story' ? 'none' : 'story'))}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Mạch truyện
            </Button>

            <Button
              size="sm"
              variant={mobileToolsOpen ? 'secondary' : 'ghost'}
              aria-expanded={mobileToolsOpen}
              onClick={() => setMobileToolsOpen((v) => !v)}
              className="ml-auto md:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Công cụ
            </Button>
          </div>

          {/* Secondary Controls: collapsed on < md behind "Công cụ", always visible on md+ */}
          <div
            className={
              mobileToolsOpen
                ? 'flex flex-wrap items-center gap-1.5 border-t border-line/60 pt-1.5 md:border-t-0 md:pt-0'
                : 'hidden md:flex md:flex-wrap md:items-center md:gap-1.5'
            }
          >
            {/* Transpose controls */}
            <div className="flex items-center gap-0.5 rounded-lg border border-line bg-panel px-1 py-0.5">
              <button
                type="button"
                aria-label="Hạ giọng toàn bài 1 bán cung"
                title="Hạ toàn bộ hợp âm 1 bán cung"
                onClick={() => void applyTransposeToProject(-1)}
                className="rounded p-1 text-ink-2 transition-colors hover:bg-hover hover:text-ink"
              >
                <ArrowDown className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Tăng giọng toàn bài 1 bán cung"
                title="Tăng toàn bộ hợp âm 1 bán cung"
                onClick={() => void applyTransposeToProject(1)}
                className="rounded p-1 text-ink-2 transition-colors hover:bg-hover hover:text-ink"
              >
                <ArrowUp className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>

            <Button
              size="sm"
              variant={showChordOverlay ? 'secondary' : 'ghost'}
              aria-pressed={showChordOverlay}
              title="Hiển thị thẻ hợp âm & cue ngay trên dòng lời"
              onClick={() => setShowChordOverlay((v) => !v)}
            >
              <Music className="h-3.5 w-3.5" aria-hidden="true" />
              Hợp âm
            </Button>
            <Button
              size="sm"
              variant={showQuickChordBar ? 'secondary' : 'ghost'}
              aria-pressed={showQuickChordBar}
              title="Bật/tắt thanh chèn nhanh 7 hợp âm theo giọng bài"
              onClick={() => setShowQuickChordBar((v) => !v)}
            >
              <Music className="h-3.5 w-3.5" aria-hidden="true" />
              Thanh hợp âm
            </Button>

            <Button
              size="sm"
              variant={showHints ? 'secondary' : 'ghost'}
              aria-pressed={showHints}
              onClick={() => setShowHints((v) => !v)}
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Gợi ý
            </Button>

            <Button
              size="sm"
              variant={drawer === 'versions' ? 'secondary' : 'ghost'}
              aria-pressed={drawer === 'versions'}
              onClick={() => setDrawer((d) => (d === 'versions' ? 'none' : 'versions'))}
            >
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              Phiên bản ({versions.length})
            </Button>

            <button
              type="button"
              aria-pressed={Boolean(project.isPublic)}
              onClick={openPublishModal}
              title={
                project.isPublic
                  ? 'Đang Công khai — bấm để quản lý bản xuất bản & link chia sẻ'
                  : 'Đang Riêng tư — bấm để xuất bản lên Web'
              }
              className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-xs font-semibold transition-colors ${
                project.isPublic
                  ? 'border-emerald-500/35 bg-emerald-500/[0.12] text-emerald-700 hover:bg-emerald-500/20 dark:border-emerald-400/35 dark:text-emerald-300 dark:hover:bg-emerald-400/20'
                  : 'border-line bg-panel text-ink-3 hover:bg-hover hover:text-ink-2'
              }`}
            >
              {project.isPublic ? (
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{project.isPublic ? 'Công khai' : 'Riêng tư'}</span>
            </button>

            <span className="mx-0.5 hidden h-4 w-px bg-line sm:inline-block" aria-hidden="true" />

            <div className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-panel p-0.5">
              <button
                type="button"
                aria-label="Sao chép lyrics"
                title="Sao chép lyrics"
                onClick={() => void copyFormattedLyrics()}
                className="inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                title="Xuất .txt"
                onClick={() => exportFile('txt')}
                className="inline-flex h-6 items-center gap-1 rounded-md px-2 font-mono text-[11px] font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                .txt
              </button>
              <button
                type="button"
                title="Xuất .md"
                onClick={() => exportFile('md')}
                className="inline-flex h-6 items-center rounded-md px-2 font-mono text-[11px] font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink"
              >
                .md
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Thanh chèn nhanh 7 hợp âm diatonic theo giọng bài */}
      {showQuickChordBar && (
        <div
          data-testid="quick-chord-bar"
          className="border-b border-line bg-panel/75 px-4 py-2 text-xs text-ink-2"
        >
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                Giọng {project.musicalKey || 'C'}:
              </span>
              {quickDiatonicChords.map((item) => (
                <button
                  key={`${item.degree}-${item.chord}`}
                  type="button"
                  data-quick-chord={item.chord}
                  title={`${item.functionVi} — Bấm để nghe & chèn [${item.chord}]`}
                  onClick={() => void handleQuickInsertChord(item.chord)}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/[0.12] px-2 py-1 font-mono text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/25 dark:border-amber-400/30 dark:text-amber-200 dark:hover:bg-amber-400/25"
                >
                  <span>{item.chord}</span>
                  <span className="text-[10px] font-normal opacity-75">{item.degree}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setView('chord-studio')}
              className="text-[11px] font-medium text-ink-3 transition-colors hover:text-ink"
            >
              Mở Chord Studio →
            </button>
          </div>
        </div>
      )}

      {/* Thanh gợi ý sáng tác + mẫu section nhanh */}
      {showHints && (
        <div ref={hintsRef} className="border-b border-line bg-panel/60 px-4 py-2 text-xs text-ink-2">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span>
                <strong className="text-ink">Độ dài gợi ý:</strong> 8–14 âm tiết / bar
              </span>
              <span className="text-ink-3">·</span>
              <span>
                <strong className="text-ink">Kiểu vần:</strong> AABB, ABAB, Vần đa âm
              </span>
              <span className="text-ink-3">·</span>
              <span className="font-mono text-[11px] text-ink-3">
                Ctrl+D nhân đôi · Ctrl+S snapshot · Ctrl+Shift+R vần
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 text-ink-3">Chèn mẫu:</span>
              {(
                [
                  ['intro', 4, 'Intro (4b)'],
                  ['verse', 16, 'Verse (16b)'],
                  ['hook', 8, 'Hook (8b)'],
                  ['bridge', 4, 'Bridge (4b)'],
                ] as const
              ).map(([type, bars, label]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => void addSectionTemplate(type, bars)}
                  className="rounded-md border border-line bg-well px-2 py-0.5 font-mono text-[11px] text-ink-2 transition-colors hover:border-beat/45 hover:bg-elevated hover:text-ink"
                >
                  + {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Studio Lyric Manuscript Sheet + Optional Contextual Drawer */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <section className="min-w-0 flex-1 overflow-y-auto px-2.5 py-3 sm:px-5 sm:py-4 lg:px-14">
          {!activeSection ? (
            <div className="py-12 text-center text-sm text-ink-3">Chưa có section nào.</div>
          ) : (
            <div className="mx-auto max-w-3xl">
              {/* Manuscript Header & Telemetry Strip */}
              <div className="mb-5 border-b border-line pb-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-ink-3">
                  <span className="truncate uppercase tracking-[0.08em]">
                    BẢN THẢO · {project.title}
                  </span>
                  <span>
                    {activeSection.lines.length} BAR · {sectionSyllableTotal} ÂM ·{' '}
                    {project.beatGrid.bpm} BPM · {project.beatGrid.timeSignature.numerator}/
                    {project.beatGrid.timeSignature.denominator}
                    {project.musicalKey ? ` · ${project.musicalKey}` : ''}
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <select
                    aria-label="Loại section"
                    className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold uppercase outline-none transition-colors focus-visible:ring-2 focus-visible:ring-beat ${
                      SECTION_BADGE_CLASS[activeSection.type] ??
                      'border border-line bg-panel text-ink-2'
                    }`}
                    value={activeSection.type}
                    onChange={(e) =>
                      void updateSection(activeSection.id, (s) => ({
                        ...s,
                        type: e.target.value as LyricSection['type'],
                      }))
                    }
                  >
                    {SECTION_TYPES.map((t) => (
                      <option key={t} value={t} className="bg-panel text-ink">
                        {SECTION_LABEL[t]}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Tiêu đề section"
                    className="min-w-0 flex-1 bg-transparent text-2xl font-bold tracking-tight text-ink outline-none placeholder:text-ink-3/50"
                    value={activeSection.title}
                    onChange={(e) =>
                      void updateSection(activeSection.id, (s) => ({ ...s, title: e.target.value }))
                    }
                  />
                </div>
                <input
                  aria-label="Ghi chú section"
                  className="mt-2 w-full bg-transparent text-xs text-ink-3 outline-none placeholder:text-ink-3/65"
                  placeholder="Ghi chú cảm xúc, flow cue hoặc ý đồ kể chuyện cho đoạn này…"
                  value={activeSection.notes}
                  onChange={(e) =>
                    void updateSection(activeSection.id, (s) => ({ ...s, notes: e.target.value }))
                  }
                />
              </div>

              {/* Authentic Studio Lyric Manuscript — Gutter + Ruled Sheet (Zero Box-Inside-Box) */}
              <div className="relative">
                {activeSection.lines.map((line, i) => {
                  const strippedText = stripChordsForPhonology(line.text);
                  const syllableCount = strippedText ? strippedText.split(/\s+/).length : 0;
                  const isFocused = activeLine?.id === line.id;
                  const tokens = rhymeTokensByLine?.get(line.id);
                  const lineHasChords = showChordOverlay && hasChordsOrCues(line.text);
                  const isFourBarBoundary =
                    (i + 1) % 4 === 0 && i < activeSection.lines.length - 1;

                  return (
                    <div
                      key={line.id}
                      onFocus={() => focus(activeSection.id, line.id)}
                      className={`group relative flex items-baseline transition-colors duration-100 ${
                        isFocused ? 'bg-panel/80' : 'hover:bg-panel/35'
                      } ${isFourBarBoundary ? 'mb-2 border-b border-line/70 pb-2' : ''}`}
                    >
                      {/* Left Active Tally Indicator */}
                      {isFocused && (
                        <span
                          className="absolute bottom-1 left-0 top-1 w-[2px] bg-beat"
                          aria-hidden="true"
                        />
                      )}

                      {/* Manuscript Bar-Number Gutter */}
                      <span
                        className={`w-6 shrink-0 select-none border-r border-line/70 py-1.5 pr-1.5 text-right font-mono text-[10px] tabular-nums transition-colors sm:w-8 sm:pr-2 sm:text-[11px] ${
                          isFocused
                            ? 'font-semibold text-beat'
                            : 'text-ink-3 group-hover:text-ink-2'
                        }`}
                      >
                        {String(line.barStart + 1).padStart(2, '0')}
                      </span>

                      {/* Lyric Column */}
                      <div className="min-w-0 flex-1 pl-2 pr-1.5 sm:pl-4 sm:pr-2">
                        {lineHasChords && (
                          <div className="pt-1 text-xs leading-snug text-ink-2">
                            <ChordInlineText text={line.text} compact />
                          </div>
                        )}
                        <div className="relative min-w-0">
                          {rhymeHighlight && tokens && line.text && (
                            <div
                              aria-hidden="true"
                              style={{ fontSize: `${editorFontSize}px` }}
                              className="pointer-events-none absolute inset-0 whitespace-pre-wrap break-words py-1.5 leading-[1.8] text-ink"
                            >
                              {tokens.map((tok, idx) =>
                                tok.colorClass ? (
                                  <span key={idx} className={tok.colorClass}>
                                    {tok.text}
                                  </span>
                                ) : (
                                  <span key={idx}>{tok.text}</span>
                                ),
                              )}
                            </div>
                          )}
                          <LyricLineTextarea
                            lineId={line.id}
                            barNumber={line.barStart + 1}
                            value={line.text}
                            fontSize={editorFontSize}
                            rhymeHighlight={rhymeHighlight}
                            registerRef={(id, el) => {
                              if (el) lineRefs.current[id] = el;
                              else delete lineRefs.current[id];
                            }}
                            onChange={(val) => {
                              void updateLine(line.id, val);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                void addLineAfter(i);
                              } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
                                e.preventDefault();
                                void duplicateLineAfter(i);
                              } else if (e.key === 'ArrowUp' && i > 0) {
                                e.preventDefault();
                                const prev = activeSection.lines[i - 1];
                                if (prev) {
                                  focus(activeSection.id, prev.id);
                                  lineRefs.current[prev.id]?.focus();
                                }
                              } else if (e.key === 'ArrowDown' && i < activeSection.lines.length - 1) {
                                e.preventDefault();
                                const next = activeSection.lines[i + 1];
                                if (next) {
                                  focus(activeSection.id, next.id);
                                  lineRefs.current[next.id]?.focus();
                                }
                              } else if (
                                e.key === 'Backspace' &&
                                line.text === '' &&
                                activeSection.lines.length > 1
                              ) {
                                e.preventDefault();
                                void removeLineAt(i);
                              }
                            }}
                            onSelect={(e) => {
                              const t = e.currentTarget;
                              const value = t.value.slice(
                                t.selectionStart ?? 0,
                                t.selectionEnd ?? 0,
                              );
                              useProjectStore.getState().setSelection(
                                value
                                  ? {
                                      sectionId: activeSection.id,
                                      lineId: line.id,
                                      selectedText: value,
                                      charStart: t.selectionStart ?? 0,
                                      charEnd: t.selectionEnd ?? 0,
                                    }
                                  : null,
                              );
                            }}
                          />
                        </div>
                      </div>

                      {/* Right Margin Syllable Counter & Delete Action */}
                      <div className="flex shrink-0 items-center justify-end gap-1 pr-1.5 sm:pr-2">
                        <span className="w-10 select-none text-right font-mono text-[10px] tabular-nums text-ink-3 sm:w-12 sm:text-[11px]">
                          {syllableCount > 0 ? `${syllableCount} âm` : ''}
                        </span>
                        {activeSection.lines.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Xóa dòng ${line.barStart + 1}`}
                            title="Xóa dòng này"
                            onClick={() => void removeLineAt(i)}
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-ink-3 transition-all hover:bg-danger/10 hover:text-danger focus-visible:opacity-100 ${
                              isFocused
                                ? 'opacity-100'
                                : 'opacity-50 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                            }`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Manuscript Footer Actions */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => void addLineAfter()}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Thêm dòng
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      useProjectStore.getState().handoffToFlowLab(activeSection.id, activeLine?.id);
                    }}
                  >
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    Đẩy sang Flow Lab
                  </Button>
                </div>
                <span className="hidden font-mono text-[11px] text-ink-3 sm:inline">
                  Enter: thêm bar · Ctrl+D: nhân đôi · Backspace: xóa bar trống
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Drawer phụ bên phải: Mạch truyện (8-beat) hoặc Lịch sử phiên bản */}
        {drawer !== 'none' && (
          <aside
            ref={drawerRef}
            className="absolute inset-y-0 right-0 z-20 w-[min(340px,92vw)] shrink-0 overflow-y-auto border-l border-line bg-panel p-4 shadow-studio lg:static lg:z-auto lg:w-80 lg:shadow-none"
          >
            {drawer === 'story' && (
              <div>
                <div className="mb-2 flex items-center justify-between border-b border-line pb-2.5">
                  <h2 className="text-sm font-semibold text-ink">Mạch truyện (8 phần)</h2>
                  <button
                    type="button"
                    className="text-xs text-ink-3 transition-colors hover:text-ink"
                    onClick={() => setDrawer('none')}
                  >
                    Đóng
                  </button>
                </div>
                <p className="mb-3 text-xs text-ink-3">
                  Khung tham khảo — tùy chỉnh, bật/tắt hoặc liên kết với section.
                </p>
                <ol className="divide-y divide-line border-y border-line">
                  {project.storyBeats
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((beat, idx) => (
                      <li key={beat.id} className="py-3">
                        <label className="flex items-center gap-2 text-xs font-medium text-ink">
                          <span className="w-5 font-mono text-[10px] tabular-nums text-ink-3">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <input
                            type="checkbox"
                            className="accent-amber-500"
                            checked={beat.enabled}
                            onChange={(e) =>
                              void changeStoryBeat(beat.id, { enabled: e.target.checked })
                            }
                          />
                          <input
                            aria-label="Tên phần truyện"
                            className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
                            value={beat.label}
                            onChange={(e) =>
                              void changeStoryBeat(beat.id, { label: e.target.value })
                            }
                          />
                        </label>
                        <textarea
                          aria-label={`Ghi chú ${beat.label}`}
                          className="mt-1.5 w-full resize-y rounded-md border border-line/60 bg-well/60 px-2 py-1.5 text-xs text-ink-2 outline-none placeholder:text-ink-3 focus:border-beat/60"
                          rows={2}
                          placeholder="Ghi chú ý tưởng…"
                          value={beat.promptNote}
                          onChange={(e) =>
                            void changeStoryBeat(beat.id, { promptNote: e.target.value })
                          }
                        />
                        <div className="mt-2 flex flex-wrap gap-1">
                          {sections.map((s) => {
                            const linked = beat.linkedSectionIds.includes(s.id);
                            return (
                              <button
                                key={s.id}
                                type="button"
                                aria-pressed={linked}
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                                  linked
                                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                                    : 'border-line bg-elevated text-ink-3 hover:text-ink-2'
                                }`}
                                onClick={() =>
                                  void changeStoryBeat(beat.id, {
                                    linkedSectionIds: linked
                                      ? beat.linkedSectionIds.filter((id) => id !== s.id)
                                      : [...beat.linkedSectionIds, s.id],
                                  })
                                }
                              >
                                {s.title}
                              </button>
                            );
                          })}
                        </div>
                      </li>
                    ))}
                </ol>
              </div>
            )}

            {drawer === 'versions' && (
              <div>
                <div className="mb-2 flex items-center justify-between border-b border-line pb-2.5">
                  <h2 className="text-sm font-semibold text-ink">Lịch sử phiên bản</h2>
                  <button
                    type="button"
                    className="text-xs text-ink-3 transition-colors hover:text-ink"
                    onClick={() => setDrawer('none')}
                  >
                    Đóng
                  </button>
                </div>
                <p className="mb-3 text-xs text-ink-3">
                  Chọn 2 mốc để đối chiếu khác biệt. Khôi phục sẽ tự tạo bản sao an toàn trước.
                </p>
                {versions.length === 0 ? (
                  <p className="rounded-lg border border-line bg-well/60 px-3 py-4 text-center text-xs text-ink-3">
                    Chưa có bản lưu nào. Bấm Ctrl+S hoặc nút Lưu bản trên thanh công cụ.
                  </p>
                ) : (
                  <div className="divide-y divide-line border-y border-line">
                    {versions.slice(0, 15).map((v) => {
                      const isSelected = diffIds?.includes(v.id) ?? false;
                      return (
                        <div
                          key={v.id}
                          className={`flex items-center gap-2 py-2 text-xs transition-colors ${
                            isSelected ? 'bg-beat/10 px-1.5' : ''
                          }`}
                        >
                          <button
                            type="button"
                            className="min-w-0 flex-1 truncate text-left font-medium text-ink-2 hover:text-ink"
                            onClick={() => selectVersion(v.id)}
                          >
                            {v.label}
                          </button>
                          <Badge tone={v.kind === 'manual' ? 'beat' : 'neutral'}>{v.kind}</Badge>
                          <Button size="sm" onClick={() => void restoreVersion(v.id)}>
                            Khôi phục
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
                {diffIds && (
                  <div
                    className="mt-4 space-y-1 border-t border-line pt-3"
                    aria-label="So sánh phiên bản"
                  >
                    {diff.map((item, i) => (
                      <div key={i} className="text-xs">
                        {item.status === 'removed' && (
                          <del className="text-danger">{item.oldLine}</del>
                        )}
                        {item.status === 'added' && (
                          <ins className="text-ok no-underline">{item.newLine}</ins>
                        )}
                        {item.status === 'modified' && (
                          <span>
                            {item.wordDiffs?.map((w, j) => (
                              <span
                                key={j}
                                className={
                                  w.type === 'del'
                                    ? 'bg-danger/20 text-danger'
                                    : w.type === 'add'
                                      ? 'bg-ok/20 text-ok'
                                      : ''
                                }
                              >
                                {w.value}
                              </span>
                            ))}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {teleprompterOpen && (
        <TeleprompterModal
          title={project.title}
          beatGrid={project.beatGrid}
          musicalKey={project.musicalKey}
          sections={sections}
          sectionLabel={SECTION_LABEL}
          onClose={() => setTeleprompterOpen(false)}
          onUpdateBpm={handleUpdateStageBpm}
          onApplyTranspose={(semitones) => applyTransposeToProject(semitones)}
          onOpenKeyPresets={() => setKeyPresetsOpen(true)}
          disableEscapeClose={keyPresetsOpen}
        />
      )}
      <KeyPresetsModal
        open={keyPresetsOpen}
        onClose={() => setKeyPresetsOpen(false)}
        currentKey={project.musicalKey}
        keyVariants={project.keyVariants ?? []}
        onUpdateKey={handleUpdateKey}
        onSaveVariants={handleSaveKeyVariants}
        onApplyPreset={handleApplyKeyPreset}
      />
      <Modal
        open={publishModalOpen}
        onClose={() => setPublishModalOpen(false)}
        title="Xuất bản lên Web"
        subtitle="Chia sẻ lời bài hát, hợp âm và BPM lên Cộng đồng miễn phí (audio luôn ở lại trên thiết bị)."
      >
        {!user ? (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-ink-2">
              Đăng nhập tài khoản để xuất bản bài hát lên Cloud DB miễn phí, lấy link chia sẻ công
              khai và cập nhật bất kỳ lúc nào. Khách chưa đăng nhập vẫn sáng tác và lưu offline bình
              thường trên trình duyệt.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
              <Button variant="ghost" onClick={() => setPublishModalOpen(false)}>
                Để sau
              </Button>
              <a
                href="./signin.html"
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-beat px-4 text-sm font-semibold text-white transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat"
              >
                Đăng nhập để xuất bản
              </a>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-well/60 px-3 py-2.5">
              <span className="text-xs font-medium text-ink-2">Trạng thái hiện tại</span>
              <Badge tone={project.isPublic ? 'ok' : 'neutral'}>
                {project.isPublic ? (
                  <>
                    <Globe className="h-3 w-3" aria-hidden="true" />
                    Công khai
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Riêng tư
                  </>
                )}
              </Badge>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="publish-demo-url"
                className="block text-xs font-semibold text-ink-2"
              >
                Link bản demo (tùy chọn)
              </label>
              <input
                id="publish-demo-url"
                type="url"
                inputMode="url"
                maxLength={300}
                placeholder="https://youtube.com/... , SoundCloud, Spotify"
                value={publishDemoUrl}
                onChange={(e) => {
                  setPublishDemoUrl(e.target.value);
                  if (publishDemoError) setPublishDemoError(null);
                }}
                className="w-full rounded-lg border border-line bg-well px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-3/65 focus:border-beat"
              />
              {publishDemoError ? (
                <p className="text-xs text-danger" role="alert">
                  {publishDemoError}
                </p>
              ) : (
                <p className="text-[11px] text-ink-3">
                  Chỉ chấp nhận liên kết https://. Để trống nếu chỉ chia sẻ lời và hợp âm.
                </p>
              )}
            </div>

            <div className="rounded-lg border border-line bg-well/40 px-3 py-2.5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-2">Link chia sẻ</span>
                <Button size="sm" variant="ghost" onClick={() => void handleCopyShareLink()}>
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Sao chép link chia sẻ
                </Button>
              </div>
              <p className="break-all font-mono text-[11px] text-ink-3">{shareUrl}</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              {project.isPublic ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={unpublishing}
                  onClick={() => void handleUnpublish()}
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  {unpublishing ? 'Đang chuyển…' : 'Chuyển về Riêng tư'}
                </Button>
              ) : (
                <span />
              )}
              <MorphActionButton
                label={project.isPublic ? 'Cập nhật bản công khai' : 'Xuất bản lên Web'}
                busyLabel={project.isPublic ? 'Đang cập nhật…' : 'Đang xuất bản…'}
                okLabel={project.isPublic ? 'Đã cập nhật' : 'Đã xuất bản'}
                onAction={handlePublish}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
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
  const spoonerisms = useMemo(() => generateSpoonerisms(selected), [selected]);
  const linkedBeat = project?.storyBeats.find((b) =>
    b.linkedSectionIds.includes(selection?.sectionId ?? ''),
  );
  const runRhymes = async () => {
    if (!selected.trim()) return;
    const list = await searchRhymes(selected);
    setResults(list.slice(0, 8).map((r) => r.text));
  };
  return (
    <section className="space-y-3 p-3">
      <div className="flex items-center justify-between border-b border-line pb-2">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-ink-2">
          <Sparkles className="h-3.5 w-3.5 text-beat" aria-hidden="true" />
          Trợ lý ngữ cảnh
        </h3>
        {selected && (
          <button
            type="button"
            className="text-xs text-ink-3 hover:text-ink"
            onClick={() => setSelection(null)}
          >
            Bỏ chọn
          </button>
        )}
      </div>
      {!selected ? (
        <p className="text-xs leading-relaxed text-ink-3">
          Bôi đen một từ hoặc cụm từ trong lời để tìm vần, gợi ý nối ý, adlib hoặc đẩy sang Flow Lab.
        </p>
      ) : (
        <div className="space-y-2.5">
          <div className="rounded-lg border border-line bg-well px-3 py-2 text-xs">
            <span className="text-ink-3">Đang chọn: </span>
            <strong className="text-ink">{selected}</strong>
            {linkedBeat && <span className="ml-2 text-ink-3">· {linkedBeat.label}</span>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" onClick={() => void runRhymes()}>
              Tìm vần
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const draft = `Ý chuyển tiếp (${linkedBeat?.label ?? 'câu sau'}): thử đối lập hình ảnh với "${selected}".`;
                onDraft?.(draft);
                useUiStore.getState().showToast(draft, 'info');
              }}
            >
              Gợi ý nối câu
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (project) {
                  compute(project);
                  setView('adlib-studio');
                }
              }}
            >
              Gợi ý adlib
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (selection) handoff(selection.sectionId, selection.lineId);
              }}
            >
              Flow Lab
            </Button>
          </div>
          {spoonerisms.length > 0 && (
            <div className="space-y-1.5 border-t border-line/70 pt-2">
              <p className="text-[11px] font-medium text-ink-3">Đảo vần nhanh (bấm để chép)</p>
              <div className="flex flex-wrap gap-1.5">
                {spoonerisms.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    title={variant.label}
                    onClick={() => {
                      void navigator.clipboard?.writeText(variant.text);
                      useUiStore
                        .getState()
                        .showToast(`Đã sao chép đảo vần "${variant.text}"`, 'ok');
                    }}
                    className="rounded-full border border-line bg-well px-2.5 py-1 text-xs font-medium text-ink-2 transition-colors hover:border-ink-3/60 hover:bg-elevated hover:text-ink"
                  >
                    {variant.text}
                  </button>
                ))}
              </div>
            </div>
          )}
          {results.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {results.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() =>
                    void saveGroup({
                      id: uid('rb'),
                      projectId: project?.id ?? null,
                      title: `Nhóm ${selected}`,
                      anchorWord: selected,
                      dialect: project?.dialect ?? 'north',
                      items: [
                        {
                          id: uid('rbi'),
                          text: item,
                          rhymeTypes: ['near'],
                          phoneticScore: 80,
                          addedAt: Date.now(),
                        },
                      ],
                      updatedAt: Date.now(),
                    })
                  }
                  className="rounded-md border border-line bg-panel px-2.5 py-1 text-xs text-ink-2 transition-colors hover:border-beat/45 hover:bg-elevated hover:text-ink"
                >
                  {item}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

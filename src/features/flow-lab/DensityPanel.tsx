import { AlertTriangle, ArrowRightToLine } from 'lucide-react';
import { Badge, Button } from '../../components/ui';
import { analyzeLineDensity } from '../../engines/flow-audio';
import type { BeatGridConfig, DensityLevel } from '../../shared/types/flow';
import type { LyricSection } from '../../shared/types/story';

const DENSITY_BADGE: Record<DensityLevel, { label: string; tone: 'info' | 'ok' | 'warn' | 'danger' }> = {
  sparse: { label: 'Thoáng', tone: 'info' },
  balanced: { label: 'Cân bằng', tone: 'ok' },
  dense: { label: 'Dày', tone: 'warn' },
  overloaded: { label: 'Quá dày', tone: 'danger' },
};

export function DensityPanel({
  section,
  grid,
  onLoadSectionToTimeline,
}: {
  section: LyricSection | undefined;
  grid: BeatGridConfig;
  onLoadSectionToTimeline: (section: LyricSection) => void;
}) {
  if (!section) return null;

  const nonEmptyLines = section.lines.filter((l) => l.text.trim().length > 0);

  return (
    <div className="rounded-studio border border-line bg-panel p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            Phân tích mật độ chữ — {section.title}
          </h3>
          <p className="text-xs text-ink-3">
            Số âm tiết KHÔNG đồng nghĩa với số beat. Cảnh báo chỉ mang tính tham khảo lấy hơi.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          disabled={nonEmptyLines.length === 0}
          onClick={() => onLoadSectionToTimeline(section)}
        >
          <ArrowRightToLine className="h-3.5 w-3.5" />
          Nạp lời section vào Flow Timeline
        </Button>
      </div>

      {nonEmptyLines.length === 0 ? (
        <p className="text-xs text-ink-3">
          Section này chưa có lời. Hãy viết lyrics ở Workspace để phân tích mật độ âm tiết.
        </p>
      ) : (
        <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
          {nonEmptyLines.map((line, idx) => {
            const report = analyzeLineDensity(
              line.id,
              line.text,
              line.barSpan || 1,
              grid,
            );
            const meta = DENSITY_BADGE[report.level];
            return (
              <div
                key={line.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line/70 bg-canvas/70 px-3 py-1.5 text-xs"
              >
                <div className="min-w-0 flex-1 truncate text-ink">
                  <span className="mr-2 font-mono text-[11px] text-ink-3">
                    #{idx + 1}
                  </span>
                  {line.text}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[11px] text-ink-2 tabular-nums">
                    {report.syllableCount} âm / {report.allocatedBars} bar ({report.syllablesPerSecond} âm/s)
                  </span>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                  {report.hasBreathWarning && (
                    <span
                      className="inline-flex items-center gap-1 text-[11px] text-warn"
                      title="Chuỗi âm tiết dài không có khoảng nghỉ — nên chèn dấu lấy hơi"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Hơi
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

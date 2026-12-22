import { AlertTriangle, ArrowRightToLine } from 'lucide-react';
import { Badge, Button } from '../../components/ui';
import { analyzeLineDensity } from '../../engines/flow-audio';
import { DENSITY_COLORS } from '../../shared/tokens';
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
    <section className="studio-card rounded-studio p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <span className="studio-label block">Telemetry &amp; Mật độ âm tiết</span>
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
          <ArrowRightToLine className="h-3.5 w-3.5" aria-hidden="true" />
          Nạp lời section vào Flow Timeline
        </Button>
      </div>

      {nonEmptyLines.length === 0 ? (
        <div className="studio-well rounded-xl px-4 py-5 text-center text-xs text-ink-3">
          Section này chưa có lời. Hãy viết lyrics ở Phòng viết lời để phân tích mật độ âm tiết.
        </div>
      ) : (
        <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
          {nonEmptyLines.map((line, idx) => {
            const report = analyzeLineDensity(
              line.id,
              line.text,
              line.barSpan || 1,
              grid,
            );
            const meta = DENSITY_BADGE[report.level];
            const barPct = Math.min(100, Math.round((report.syllablesPerSecond / 10) * 100));
            return (
              <div
                key={line.id}
                className="studio-well flex flex-wrap items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="truncate text-ink">
                    <span className="mr-2 font-mono text-[11px] text-ink-3">
                      #{idx + 1}
                    </span>
                    {line.text}
                  </div>
                  <div className="h-1 w-full max-w-[220px] overflow-hidden rounded-full bg-elevated">
                    <div
                      className="h-full rounded-full transition-all duration-150"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: DENSITY_COLORS[report.level],
                      }}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="studio-readout rounded px-2 py-0.5 text-[11px] text-ink-2">
                    {report.syllableCount} âm / {report.allocatedBars} bar · {report.syllablesPerSecond} âm/s
                  </span>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                  {report.hasBreathWarning && (
                    <span
                      className="inline-flex items-center gap-1 rounded-md border border-warn/40 bg-warn/10 px-2 py-0.5 text-[11px] text-warn"
                      title="Chuỗi âm tiết dài không có khoảng nghỉ — nên chèn dấu lấy hơi"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      Hơi
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

import React, { type ReactNode } from 'react';
import { ArrowLeft, Disc3, ShieldCheck } from 'lucide-react';
import { ThemeRevealToggle } from '../../components/layout/ThemeRevealToggle';
import { CanvasGridBeamHero } from '../../components/ui/CanvasGridBeamHero';

interface AuthSplitShellProps {
  children: ReactNode;
  footerNote: string;
}

const STUDIO_CAPABILITIES: ReadonlyArray<{
  code: string;
  title: string;
  spec: string;
}> = [
  {
    code: '01',
    title: 'Bản thảo Lyrics & Hòa thanh',
    spec: 'Viết lời theo bar, khung tự sự 8 đoạn, vòng hợp âm 24 giọng & lịch sử phiên bản.',
  },
  {
    code: '02',
    title: 'Ngữ âm Tiếng Việt 3 Miền',
    spec: 'Tách 5 thành phần âm vị, đối chiếu Bắc · Trung · Nam & tra vần đơn, đôi, ba.',
  },
  {
    code: '03',
    title: 'Flow Lab & Tách Stem',
    spec: 'Khóa âm tiết trên lưới phách 4/4, máy đếm nhịp chính xác & thu nháp trực tiếp.',
  },
  {
    code: '04',
    title: 'Adlib Cue & Xuất bản mở',
    spec: 'Bảng cue 7 nhóm adlib thực chiến, xuất lời TXT & sao lưu JSON không khóa định dạng.',
  },
];

export const AuthSplitShell: React.FC<AuthSplitShellProps> = ({ children, footerNote }) => {
  return (
    <div
      className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-[1fr_minmax(440px,510px)]"
      style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
    >
      {/* Left column: Editorial Vietnamese Rap & Songwriting Studio Spec Sheet */}
      <aside className="hidden min-w-0 p-4 lg:flex">
        <CanvasGridBeamHero className="flex h-full min-h-[calc(100vh-2rem)] w-full flex-col justify-between rounded-[14px] p-6 xl:p-8">
          <div className="flex h-full flex-col justify-between gap-5">
            {/* Top Studio Nameplate */}
            <div className="flex items-center justify-between gap-4">
              <div className="inline-flex items-center gap-2.5">
                <span
                  className="inline-grid h-7 w-7 place-items-center rounded-md"
                  style={{
                    border: '1px solid rgb(var(--c-beat) / 0.4)',
                    background: 'rgb(var(--c-beat) / 0.14)',
                    color: 'rgb(var(--c-beat))',
                  }}
                  aria-hidden="true"
                >
                  <Disc3 size={15} />
                </span>
                <span
                  className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em]"
                  style={{ color: 'var(--ux-ink-2)' }}
                >
                  Rhythm Studio · Bàn sáng tác Nhạc Việt
                </span>
              </div>
              <span
                className="font-mono text-[10px] uppercase tracking-[0.14em]"
                style={{ color: 'var(--ux-ink-3)' }}
              >
                LOCAL-FIRST · V2
              </span>
            </div>

            {/* Editorial Headline & Hairline Capability Spec Sheet */}
            <div className="my-auto max-w-xl space-y-7 py-4">
              <div className="space-y-3">
                <p
                  className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em]"
                  style={{ color: 'rgb(var(--c-beat))' }}
                >
                  Hồ sơ kỹ thuật phòng thu
                </p>
                <h2
                  className="text-3xl font-bold leading-[1.16] tracking-[-0.03em] xl:text-[34px]"
                  style={{ color: 'var(--ux-ink)' }}
                >
                  Viết lời theo khuôn nhịp, dò vần 3 miền và dựng hòa thanh trên một mặt bàn.
                </h2>
                <p
                  className="text-sm leading-relaxed"
                  style={{ color: 'var(--ux-ink-2)' }}
                >
                  Không gian làm việc chuyên biệt cho nhạc sĩ, ca sĩ và người viết lời Việt: loại bỏ sự
                  rời rạc giữa sổ tay viết lời, từ điển vần, vòng hợp âm và lưới beat.
                </p>
              </div>

              <dl
                className="divide-y border-y"
                style={{
                  borderColor: 'var(--ux-line-2)',
                }}
              >
                {STUDIO_CAPABILITIES.map((item) => (
                  <div
                    key={item.code}
                    className="grid grid-cols-[2.25rem_1fr] items-baseline gap-3 py-3"
                    style={{ borderColor: 'var(--ux-line)' }}
                  >
                    <dt
                      className="font-mono text-xs font-semibold tabular-nums"
                      style={{ color: 'rgb(var(--c-beat))' }}
                    >
                      {item.code}
                    </dt>
                    <dd className="min-w-0">
                      <div
                        className="text-xs font-semibold tracking-tight"
                        style={{ color: 'var(--ux-ink)' }}
                      >
                        {item.title}
                      </div>
                      <div
                        className="mt-0.5 text-xs leading-relaxed"
                        style={{ color: 'var(--ux-ink-2)' }}
                      >
                        {item.spec}
                      </div>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Bottom Local-First Privacy Guarantee (Luật 91/2025/QH15) */}
            <div
              className="space-y-1.5 border-t pt-4"
              style={{ borderColor: 'var(--ux-line)' }}
            >
              <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]">
                <ShieldCheck
                  size={14}
                  style={{ color: 'var(--ux-mint)' }}
                  aria-hidden="true"
                />
                <span style={{ color: 'var(--ux-ink)' }}>
                  Bảo đảm quyền riêng tư · Luật 91/2025/QH15
                </span>
              </div>
              <p
                className="text-xs leading-relaxed"
                style={{ color: 'var(--ux-ink-2)' }}
              >
                Mặc định lưu cục bộ trên trình duyệt (IndexedDB, 0 tracker, không tải file beat lên
                máy chủ). Tài khoản là tùy chọn chỉ để đồng bộ văn bản dự án và kho vần cá nhân.
              </p>
            </div>
          </div>
        </CanvasGridBeamHero>
      </aside>

      {/* Right-docked auth column */}
      <section
        className="flex min-w-0 flex-col justify-between px-4 py-3 sm:px-8 sm:py-4 lg:border-l"
        style={{ borderColor: 'var(--ux-line)' }}
      >
        <header className="mx-auto flex w-full max-w-[420px] items-center justify-between gap-3">
          <a
            href="./index.html"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors"
            style={{
              color: 'var(--ux-ink-2)',
              background: 'var(--ux-surface)',
              border: '1px solid var(--ux-line)',
            }}
          >
            <ArrowLeft size={14} />
            Quay lại Rhythm Studio
          </a>
          <ThemeRevealToggle />
        </header>

        <main className="mx-auto my-auto flex w-full max-w-[420px] min-w-0 justify-center py-2">
          {children}
        </main>

        <footer
          className="mx-auto w-full max-w-[420px] text-center text-[11px]"
          style={{ color: 'var(--ux-ink-3)' }}
        >
          {footerNote}
        </footer>
      </section>
    </div>
  );
};

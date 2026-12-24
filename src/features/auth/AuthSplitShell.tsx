import React, { type ReactNode } from 'react';
import { ArrowLeft, Disc3, Mic2, SlidersHorizontal, Sparkles } from 'lucide-react';
import { ThemeRevealToggle } from '../../components/layout/ThemeRevealToggle';
import { CanvasGridBeamHero } from '../../components/ui/CanvasGridBeamHero';

interface AuthSplitShellProps {
  children: ReactNode;
  footerNote: string;
}

export const AuthSplitShell: React.FC<AuthSplitShellProps> = ({ children, footerNote }) => {
  return (
    <div
      className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-[1fr_minmax(440px,520px)]"
      style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
    >
      {/* Left showcase column (#226 CanvasGridBeamHero) */}
      <aside className="hidden lg:flex p-6 min-w-0">
        <CanvasGridBeamHero className="w-full h-full min-h-[calc(100vh-3rem)] rounded-[28px] p-10 flex flex-col justify-between">
          <div className="relative z-10 flex items-center justify-between">
            <span
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold"
              style={{
                background: 'var(--ux-surface)',
                border: '1px solid var(--ux-line)',
                color: 'var(--ux-ink)',
              }}
            >
              <Disc3 size={14} style={{ color: 'var(--ux-accent)' }} />
              Rhythm Studio · Vietnamese Rap Storytelling
            </span>
          </div>

          <div className="relative z-10 max-w-lg my-auto py-8">
            <h2
              className="text-3xl xl:text-4xl font-extrabold tracking-tight leading-[1.15]"
              style={{ color: 'var(--ux-ink)' }}
            >
              Phòng sáng tác Rap tiếng Việt toàn diện
            </h2>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--ux-ink-2)' }}>
              Viết lyrics theo bar, tìm vần đơn/đôi/ba theo 3 miền Bắc – Trung – Nam, thử flow trên
              beat và bố trí adlib ngay trong một không gian làm việc thống nhất.
            </p>

            <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div
                className="p-3.5 rounded-2xl"
                style={{
                  background: 'var(--ux-surface)',
                  border: '1px solid var(--ux-line)',
                }}
              >
                <Sparkles size={16} style={{ color: 'var(--ux-accent)' }} />
                <div className="mt-2 text-xs font-bold" style={{ color: 'var(--ux-ink)' }}>
                  Rhyme Finder
                </div>
                <div className="mt-0.5 text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  Vần đa âm & phương ngữ
                </div>
              </div>

              <div
                className="p-3.5 rounded-2xl"
                style={{
                  background: 'var(--ux-surface)',
                  border: '1px solid var(--ux-line)',
                }}
              >
                <SlidersHorizontal size={16} style={{ color: 'var(--ux-accent-2)' }} />
                <div className="mt-2 text-xs font-bold" style={{ color: 'var(--ux-ink)' }}>
                  Flow Lab
                </div>
                <div className="mt-0.5 text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  BPM, bar & nhịp 4/4
                </div>
              </div>

              <div
                className="p-3.5 rounded-2xl"
                style={{
                  background: 'var(--ux-surface)',
                  border: '1px solid var(--ux-line)',
                }}
              >
                <Mic2 size={16} style={{ color: 'var(--ux-mint)' }} />
                <div className="mt-2 text-xs font-bold" style={{ color: 'var(--ux-ink)' }}>
                  Adlib Studio
                </div>
                <div className="mt-0.5 text-[11px]" style={{ color: 'var(--ux-ink-3)' }}>
                  Điểm nhấn & cao trào
                </div>
              </div>
            </div>
          </div>

          <div
            className="relative z-10 text-xs font-medium"
            style={{ color: 'var(--ux-ink-3)' }}
          >
            Local-first IndexedDB · Đồng bộ tài khoản Firebase
          </div>
        </CanvasGridBeamHero>
      </aside>

      {/* Right-docked auth column */}
      <section
        className="flex flex-col justify-between px-5 py-6 sm:px-8 min-w-0 lg:border-l"
        style={{ borderColor: 'var(--ux-line)' }}
      >
        <header className="w-full max-w-[420px] mx-auto flex items-center justify-between gap-3">
          <a
            href="./index.html"
            className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors"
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

        <main className="w-full max-w-[420px] mx-auto my-auto py-5 min-w-0 flex justify-center">
          {children}
        </main>

        <footer
          className="w-full max-w-[420px] mx-auto text-center text-[11px]"
          style={{ color: 'var(--ux-ink-3)' }}
        >
          {footerNote}
        </footer>
      </section>
    </div>
  );
};

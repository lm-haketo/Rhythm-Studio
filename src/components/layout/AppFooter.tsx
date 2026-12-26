import { ExternalLink, Github } from 'lucide-react';
import { useUiStore } from '../../state/useUiStore';

export const GITHUB_REPO_URL = 'https://github.com/lm-haketo/Rhythm-Studio';

export function AppFooter() {
  const openLegalModal = useUiStore((s) => s.openLegalModal);

  return (
    <footer className="mt-auto border-t border-line bg-canvas/80 px-4 py-4 text-xs text-ink-3 sm:px-6">
      <div className="mx-auto flex max-w-6xl min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-semibold text-ink-2">Rhythm Studio</span>
          <span className="hidden text-ink-3 sm:inline">·</span>
          <span className="hidden truncate sm:inline">
            Phòng thu viết lời &amp; sáng tác tiếng Việt
          </span>
        </div>

        <nav
          aria-label="Liên kết chân trang"
          className="flex flex-wrap items-center gap-x-4 gap-y-2"
        >
          <button
            type="button"
            onClick={() => openLegalModal('privacy')}
            className="transition-colors hover:text-ink"
          >
            Quyền riêng tư
          </button>
          <button
            type="button"
            onClick={() => openLegalModal('terms')}
            className="transition-colors hover:text-ink"
          >
            Điều khoản
          </button>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-ink-2 transition-colors hover:text-ink"
          >
            <Github className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">GitHub</span>
            <span className="hidden sm:inline">lm-haketo/Rhythm-Studio</span>
            <ExternalLink className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
          </a>
        </nav>
      </div>
    </footer>
  );
}

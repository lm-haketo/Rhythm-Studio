import { DICTIONARY_ATTRIBUTION, LEGAL_VERSION, PRIVACY_SECTIONS, TERMS_SECTIONS } from '../../shared/legal';
import { useUiStore } from '../../state';
import { Modal } from '../ui';

export function LegalModal() {
  const open = useUiStore((s) => s.legalModalOpen);
  const tab = useUiStore((s) => s.legalModalTab);
  const openLegalModal = useUiStore((s) => s.openLegalModal);
  const closeLegalModal = useUiStore((s) => s.closeLegalModal);

  const sections = tab === 'privacy' ? PRIVACY_SECTIONS : TERMS_SECTIONS;

  return (
    <Modal
      open={open}
      onClose={closeLegalModal}
      title="Quyền riêng tư, Điều khoản & Miễn trừ trách nhiệm"
      subtitle={`Rhythm Studio · Phiên bản tài liệu ${LEGAL_VERSION} · Chạy 100% cục bộ`}
      maxWidthClass="max-w-2xl"
    >
      <div className="mb-4 flex gap-2 border-b border-line pb-3">
        <button
          type="button"
          onClick={() => openLegalModal('privacy')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            tab === 'privacy' ? 'bg-beat text-canvas' : 'bg-elevated text-ink-2 hover:text-ink'
          }`}
        >
          Chính sách quyền riêng tư (Luật 91/2025/QH15)
        </button>
        <button
          type="button"
          onClick={() => openLegalModal('terms')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            tab === 'terms' ? 'bg-beat text-canvas' : 'bg-elevated text-ink-2 hover:text-ink'
          }`}
        >
          Điều khoản & Bản quyền
        </button>
      </div>

      <div className="space-y-4 text-sm leading-relaxed text-ink-2">
        {sections.map((sec) => (
          <section key={sec.id}>
            <h3 className="text-sm font-semibold text-ink">{sec.title}</h3>
            {sec.paragraphs.map((p, idx) => (
              <p key={idx} className="mt-1.5 text-xs leading-relaxed text-ink-2">
                {p}
              </p>
            ))}
            {sec.bullets && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink-2">
                {sec.bullets.map((b, idx) => (
                  <li key={idx}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <div className="rounded-lg border border-line bg-canvas/70 p-3 text-xs text-ink-3">
          {DICTIONARY_ATTRIBUTION}
        </div>
      </div>
    </Modal>
  );
}

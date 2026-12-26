/* Lucian UX/UI Prompt #411 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#411 */
import React, { useEffect, useRef, useState } from 'react';
import './lucianAuth.css';

interface TermItem {
  id: string;
  required: boolean;
  label: string;
  summary: string;
}

const TERMS: TermItem[] = [
  {
    id: 'tos',
    required: true,
    label: 'Điều khoản sử dụng Rhythm Studio',
    summary:
      'Bạn toàn quyền sở hữu lời bài hát và bản phối tạo ra; không sử dụng nền tảng cho mục đích vi phạm bản quyền hoặc phát tán mã độc.',
  },
  {
    id: 'privacy',
    required: true,
    label: 'Chính sách dữ liệu cá nhân (Luật 91/2025/QH15)',
    summary:
      'Lời bài hát mặc định lưu cục bộ trên trình duyệt (IndexedDB). Khi đăng nhập, tài khoản được xác thực qua Firebase Auth và bạn có thể chọn đồng bộ văn bản dự án, metadata lên Firestore; tệp âm thanh/beat luôn giữ cục bộ trên thiết bị.',
  },
  {
    id: 'updates',
    required: false,
    label: 'Thông báo tính năng & bộ từ vựng mới',
    summary:
      'Nhận thông tin khi Rhythm Studio bổ sung bộ vần tiếng Việt mới, nâng cấp Flow Lab hoặc Adlib Studio.',
  },
];

interface LucianTermsAgreementProps {
  loading?: boolean;
  submitLabel?: string;
  onAgreeSubmit: (payload: { acceptedMarketing: boolean }) => void | Promise<boolean | void>;
}

export const LucianTermsAgreement: React.FC<LucianTermsAgreementProps> = ({
  loading = false,
  submitLabel = 'Đồng ý & Tạo tài khoản',
  onAgreeSubmit,
}) => {
  const [checked, setChecked] = useState<boolean[]>([false, false, false]);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [liveStatus, setLiveStatus] = useState('');

  const allInputRef = useRef<HTMLInputElement>(null);
  const genRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const checkedCount = checked.filter(Boolean).length;
  const allChecked = checkedCount === TERMS.length;
  const isIndeterminate = checkedCount > 0 && checkedCount < TERMS.length;
  const requiredOk = TERMS.every((t, idx) => !t.required || checked[idx]);

  useEffect(() => {
    if (allInputRef.current) {
      allInputRef.current.indeterminate = isIndeterminate;
    }
  }, [isIndeterminate]);

  useEffect(() => {
    if (!requiredOk && confirmed) {
      setConfirmed(false);
    }
  }, [requiredOk, confirmed]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const clearScheduled = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const handleToggleAll = (want: boolean) => {
    clearScheduled();
    const g = ++genRef.current;
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const order = want ? [0, 1, 2] : [2, 1, 0];

    order.forEach((k, j) => {
      const tid = window.setTimeout(
        () => {
          if (genRef.current !== g) return;
          setChecked((prev) => {
            const next = [...prev];
            next[k] = want;
            return next;
          });
        },
        rm ? 0 : j * 110,
      );
      timersRef.current.push(tid);
    });
  };

  const handleToggleItem = (idx: number, value: boolean) => {
    clearScheduled();
    genRef.current += 1;
    setChecked((prev) => {
      const next = [...prev];
      next[idx] = value;
      return next;
    });
  };

  const handleContinue = async () => {
    if (!requiredOk || loading) return;
    setLiveStatus('Đã xác nhận điều khoản');
    const result = await onAgreeSubmit({ acceptedMarketing: checked[2] });
    if (result === true) {
      setConfirmed(true);
    }
  };

  return (
    <div className="u411">
      <div className="u411-s">
        <label className="u411-r u411-all">
          <input
            ref={allInputRef}
            type="checkbox"
            checked={allChecked}
            onChange={(e) => handleToggleAll(e.target.checked)}
          />
          <span className="u411-cb" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle className="bg" cx="12" cy="12" r="11" />
              <path className="ck" d="M7.4 12.4l3.1 3.1 6.1-6.6" />
              <path className="dash" d="M8 12h8" />
            </svg>
          </span>
          <span>Đồng ý tất cả</span>
        </label>

        {TERMS.map((term, idx) => {
          const isOpen = expandedIndex === idx;
          return (
            <div key={term.id}>
              <div className="u411-row">
                <label className="u411-r" data-req={term.required ? '1' : undefined}>
                  <input
                    type="checkbox"
                    checked={checked[idx]}
                    onChange={(e) => handleToggleItem(idx, e.target.checked)}
                  />
                  <span className="u411-cb" aria-hidden="true">
                    <svg viewBox="0 0 20 20">
                      <path className="ck" d="M4.6 10.4l3.6 3.6 7.2-7.8" />
                    </svg>
                  </span>
                  <span className={`u411-tag${term.required ? '' : ' is-opt'}`}>
                    {term.required ? 'Bắt buộc' : 'Tùy chọn'}
                  </span>
                  <span className="u411-nm">{term.label}</span>
                </label>
                <button
                  type="button"
                  className="u411-v"
                  aria-expanded={isOpen}
                  aria-label={`Xem ${term.label}`}
                  onClick={() => setExpandedIndex(isOpen ? null : idx)}
                >
                  <svg viewBox="0 0 14 14" aria-hidden="true">
                    <path d="M5 2.5 9.5 7 5 11.5" />
                  </svg>
                </button>
              </div>
              {isOpen && <div className="u411-detail">{term.summary}</div>}
            </div>
          );
        })}

        <button
          type="button"
          className={`u411-go${requiredOk ? ' is-ready' : ''}${confirmed ? ' is-ok' : ''}`}
          aria-disabled={!requiredOk || loading}
          onClick={handleContinue}
        >
          <span>{loading ? 'Đang tạo tài khoản...' : submitLabel}</span>
          <span aria-hidden="true">
            <svg viewBox="0 0 16 16">
              <path d="M3.5 8.5l3 3 6-6.5" />
            </svg>
            Đã đồng ý
          </span>
        </button>
      </div>
      <p className="u411-live" role="status">
        {liveStatus}
      </p>
    </div>
  );
};

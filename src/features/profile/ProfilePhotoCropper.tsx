import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, RotateCw, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import '../../styles/lucianWidgets.css';

export interface ProfilePhotoCropperProps {
  initialAvatar?: string | null;
  displayName?: string;
  onSave: (dataUrl: string) => void;
}

const STUDIO_AVATARS: readonly { label: string; svg: string }[] = [
  {
    label: 'Neon Vinyl',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
      <defs>
        <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1E1B4B"/>
          <stop offset="50%" stop-color="#4F46E5"/>
          <stop offset="100%" stop-color="#06B6D4"/>
        </linearGradient>
      </defs>
      <rect width="320" height="320" fill="url(#g1)"/>
      <circle cx="160" cy="160" r="112" fill="#0B1020" opacity="0.88"/>
      <circle cx="160" cy="160" r="88" fill="none" stroke="#38BDF8" stroke-width="2" opacity="0.4"/>
      <circle cx="160" cy="160" r="64" fill="none" stroke="#818CF8" stroke-width="2" opacity="0.5"/>
      <circle cx="160" cy="160" r="34" fill="#F59E0B"/>
      <circle cx="160" cy="160" r="10" fill="#0B1020"/>
      <path d="M96 238 Q160 206 224 238" fill="none" stroke="#E0F2FE" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
    </svg>`,
  },
  {
    label: 'Warm Studio Mic',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
      <defs>
        <linearGradient id="g2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#451A03"/>
          <stop offset="55%" stop-color="#EA580C"/>
          <stop offset="100%" stop-color="#FACC15"/>
        </linearGradient>
      </defs>
      <rect width="320" height="320" fill="url(#g2)"/>
      <rect x="122" y="64" width="76" height="122" rx="38" fill="#FFF7ED"/>
      <line x1="136" y1="98" x2="184" y2="98" stroke="#EA580C" stroke-width="5" stroke-linecap="round"/>
      <line x1="136" y1="118" x2="184" y2="118" stroke="#EA580C" stroke-width="5" stroke-linecap="round"/>
      <line x1="136" y1="138" x2="184" y2="138" stroke="#EA580C" stroke-width="5" stroke-linecap="round"/>
      <path d="M98 152 A62 62 0 0 0 222 152" fill="none" stroke="#FFF7ED" stroke-width="10" stroke-linecap="round"/>
      <line x1="160" y1="214" x2="160" y2="254" stroke="#FFF7ED" stroke-width="10" stroke-linecap="round"/>
      <line x1="126" y1="254" x2="194" y2="254" stroke="#FFF7ED" stroke-width="10" stroke-linecap="round"/>
    </svg>`,
  },
  {
    label: 'Emerald Synth Wave',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
      <defs>
        <linearGradient id="g3" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#022C22"/>
          <stop offset="55%" stop-color="#059669"/>
          <stop offset="100%" stop-color="#34D399"/>
        </linearGradient>
      </defs>
      <rect width="320" height="320" fill="url(#g3)"/>
      <circle cx="160" cy="148" r="84" fill="#ECFDF5" opacity="0.14"/>
      <path d="M44 180 L88 180 L108 112 L134 224 L160 88 L188 214 L214 134 L236 180 L276 180" fill="none" stroke="#ECFDF5" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="160" cy="248" r="14" fill="#A7F3D0"/>
    </svg>`,
  },
];

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const STAGE_SIZE = 264;
const EXPORT_SIZE = 240;

export function ProfilePhotoCropper({
  initialAvatar,
  displayName,
  onSave,
}: ProfilePhotoCropperProps) {
  const [presetIndex, setPresetIndex] = useState(0);
  const [sourceUrl, setSourceUrl] = useState<string>(
    () => initialAvatar || svgToDataUrl(STUDIO_AVATARS[0].svg),
  );
  const [zoom, setZoom] = useState(1.15);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [savedPreview, setSavedPreview] = useState<string | null>(initialAvatar ?? null);
  const [flying, setFlying] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragStartRef = useRef<{ pointerId: number; x: number; y: number; ox: number; oy: number } | null>(null);
  const flyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (initialAvatar) {
      setSavedPreview(initialAvatar);
    }
  }, [initialAvatar]);

  useEffect(() => {
    return () => {
      if (flyTimerRef.current) clearTimeout(flyTimerRef.current);
    };
  }, []);

  const clampOffset = useCallback(
    (x: number, y: number, nextZoom = zoom) => {
      const maxPan = Math.max(40, Math.round((STAGE_SIZE * (nextZoom - 1)) / 2 + 56));
      return {
        x: Math.max(-maxPan, Math.min(maxPan, x)),
        y: Math.max(-maxPan, Math.min(maxPan, y)),
      };
    },
    [zoom],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    setOffset(clampOffset(start.ox + dx, start.oy + dy));
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current?.pointerId === e.pointerId) {
      dragStartRef.current = null;
      setIsDragging(false);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((prev) => {
      const next = Math.max(1, Math.min(3, Number((prev + delta).toFixed(2))));
      setOffset((o) => clampOffset(o.x, o.y, next));
      return next;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 16 : 8;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setOffset((o) => clampOffset(o.x - step, o.y));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setOffset((o) => clampOffset(o.x + step, o.y));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOffset((o) => clampOffset(o.x, o.y - step));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOffset((o) => clampOffset(o.x, o.y + step));
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setZoom((z) => Math.min(3, Number((z + 0.1).toFixed(2))));
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      setZoom((z) => Math.max(1, Number((z - 0.1).toFixed(2))));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceUrl(reader.result);
        setZoom(1.1);
        setRotation(0);
        setOffset({ x: 0, y: 0 });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCycleSample = () => {
    const nextIdx = (presetIndex + 1) % STUDIO_AVATARS.length;
    setPresetIndex(nextIdx);
    setSourceUrl(svgToDataUrl(STUDIO_AVATARS[nextIdx].svg));
    setZoom(1.1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  const handleRotate = () => {
    setRotation((r) => (r + 90) % 360);
  };

  const handleSaveCrop = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = EXPORT_SIZE;
      canvas.height = EXPORT_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.beginPath();
      ctx.arc(EXPORT_SIZE / 2, EXPORT_SIZE / 2, EXPORT_SIZE / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      const scaleFactor = EXPORT_SIZE / STAGE_SIZE;
      ctx.translate(
        EXPORT_SIZE / 2 + offset.x * scaleFactor,
        EXPORT_SIZE / 2 + offset.y * scaleFactor,
      );
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(zoom, zoom);

      const baseScale = Math.max(EXPORT_SIZE / img.naturalWidth, EXPORT_SIZE / img.naturalHeight);
      const drawW = img.naturalWidth * baseScale;
      const drawH = img.naturalHeight * baseScale;
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      const dataUrl = canvas.toDataURL('image/png');
      setSavedPreview(dataUrl);
      setFlying(true);
      if (flyTimerRef.current) clearTimeout(flyTimerRef.current);
      flyTimerRef.current = setTimeout(() => setFlying(false), 950);
      onSave(dataUrl);
    };
    img.src = sourceUrl;
  };

  const zoomPercent = Math.round(zoom * 100);

  return (
    <div className="u069 flex flex-col gap-4 rounded-2xl border border-[var(--ux-line)] bg-[var(--ux-surface)] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[var(--ux-ink)]">Ảnh đại diện nghệ sĩ</h2>
          <p className="text-xs text-[var(--ux-ink-3)]">
            Kéo để căn chỉnh, cuộn chuột hoặc dùng phím mũi tên / +/- để thu phóng.
          </p>
        </div>
        <div className="relative shrink-0">
          <div
            className={`h-11 w-11 overflow-hidden rounded-full border-2 transition-transform duration-300 ${
              flying
                ? 'scale-110 border-[var(--ux-mint)] shadow-[0_0_0_4px_rgba(16,185,129,0.22)]'
                : 'border-[var(--ux-line-2)]'
            }`}
            title={displayName || 'Xem trước ảnh đại diện'}
          >
            {savedPreview ? (
              <img
                src={savedPreview}
                alt="Ảnh đại diện đã lưu"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[var(--ux-surface-2)] text-xs font-bold text-[var(--ux-ink-2)]">
                {(displayName || 'RS').slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
          {flying && (
            <span
              className="u069-fly pointer-events-none absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--ux-mint)] text-white shadow"
              aria-hidden="true"
            >
              <Check className="h-3 w-3" />
            </span>
          )}
        </div>
      </div>

      {/* Interactive Circular Stage */}
      <div className="flex justify-center">
        <div
          role="application"
          tabIndex={0}
          aria-label="Khung cắt ảnh đại diện hình tròn. Dùng phím mũi tên để di chuyển và phím cộng trừ để phóng to thu nhỏ."
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onWheel={handleWheel}
          onKeyDown={handleKeyDown}
          style={{ width: STAGE_SIZE, height: STAGE_SIZE }}
          className={`u069-stage relative select-none overflow-hidden rounded-2xl border border-[var(--ux-line-2)] bg-[#0B0D14] touch-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-accent)] ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <img
            src={sourceUrl}
            alt="Ảnh đang cắt"
            draggable={false}
            style={{
              transform: `translate3d(${offset.x}px, ${offset.y}px, 0) rotate(${rotation}deg) scale(${zoom})`,
            }}
            className="pointer-events-none h-full w-full object-cover transition-transform duration-75"
          />

          {/* Circular shade mask */}
          <div
            aria-hidden="true"
            className="u069-shade pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, transparent 47%, rgba(7, 8, 13, 0.72) 48%)',
            }}
          />

          {/* Circular aperture ring + 3x3 guide grid */}
          <div
            aria-hidden="true"
            className={`u069-grid pointer-events-none absolute inset-[6px] rounded-full border-2 transition-colors ${
              isDragging ? 'border-[var(--ux-accent)]' : 'border-white/75'
            }`}
          >
            <div
              className={`h-full w-full rounded-full overflow-hidden transition-opacity duration-150 ${
                isDragging ? 'opacity-70' : 'opacity-20'
              }`}
            >
              <div className="grid h-full w-full grid-cols-3 grid-rows-3">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="border border-white/40" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Zoom & Rotate Controls */}
      <div className="u069-controls flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface-2)] text-[var(--ux-ink-2)] hover:border-[var(--ux-line-2)] hover:text-[var(--ux-ink)]"
          aria-label="Thu nhỏ ảnh"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>

        <div className="flex min-w-[120px] flex-1 items-center gap-2">
          <input
            type="range"
            min={100}
            max={300}
            step={5}
            value={zoomPercent}
            aria-label="Mức phóng to ảnh"
            onChange={(e) => {
              const next = Number(e.target.value) / 100;
              setZoom(next);
              setOffset((o) => clampOffset(o.x, o.y, next));
            }}
            className="h-1.5 w-full cursor-pointer accent-[var(--ux-accent)]"
          />
          <span className="w-10 shrink-0 text-right font-mono text-[11px] text-[var(--ux-ink-2)]">
            {zoomPercent}%
          </span>
        </div>

        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface-2)] text-[var(--ux-ink-2)] hover:border-[var(--ux-line-2)] hover:text-[var(--ux-ink)]"
          aria-label="Phóng to ảnh"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={handleRotate}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface-2)] px-2.5 text-xs font-medium text-[var(--ux-ink-2)] hover:border-[var(--ux-line-2)] hover:text-[var(--ux-ink)]"
          title="Xoay 90 độ"
        >
          <RotateCw className="h-3.5 w-3.5" />
          <span>90°</span>
        </button>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface-2)] px-3 py-2 text-xs font-medium text-[var(--ux-ink)] transition-colors hover:bg-[var(--ux-surface-3)]"
        >
          <ImagePlus className="h-3.5 w-3.5 shrink-0" />
          <span>Chọn ảnh từ máy</span>
        </button>

        <button
          type="button"
          onClick={handleCycleSample}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface-2)] px-3 py-2 text-xs font-medium text-[var(--ux-ink-2)] transition-colors hover:border-[var(--ux-line-2)] hover:text-[var(--ux-ink)]"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>Đổi ảnh mẫu</span>
        </button>

        <button
          type="button"
          onClick={handleSaveCrop}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--ux-accent)] px-4 py-2 text-xs font-semibold text-[var(--ux-accent-ink)] shadow-sm transition-opacity hover:opacity-90"
        >
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>Lưu ảnh</span>
        </button>
      </div>
    </div>
  );
}

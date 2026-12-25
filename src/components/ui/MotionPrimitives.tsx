import type { ReactNode } from 'react';

/**
 * Tactile Studio Primary CTA Button — Clean hardware geometry, no cursor-magnet wobble.
 */
export function MagneticArrowButton({
  onClick,
  children,
  className = '',
  type = 'button',
}: {
  onClick?: () => void;
  children: ReactNode;
  className?: string;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={`group inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-beat/80 bg-beat px-4 text-sm font-semibold text-[#0A0D12] shadow-sm transition-colors duration-150 hover:brightness-105 active:translate-y-[0.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${className}`}
    >
      <span>{children}</span>
      <svg
        width="15"
        height="15"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
      >
        <path
          d="M3.5 8h9m0 0L9 4.5M12.5 8L9 11.5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

/**
 * Clean typographic inline span (preserves API signature without mask-bounce animation).
 */
export function MaskRevealLine({
  className = '',
  children,
}: {
  delayMs?: number;
  className?: string;
  children: ReactNode;
}) {
  return <span className={className || undefined}>{children}</span>;
}

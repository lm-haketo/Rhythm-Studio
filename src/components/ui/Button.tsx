import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-b from-beat to-[#D97706] text-[#0A0D12] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_4px_14px_-4px_rgba(245,158,11,0.55)] hover:brightness-110 active:brightness-95',
  secondary:
    'bg-elevated/90 text-ink border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)] hover:bg-hover hover:border-white/20 active:bg-elevated',
  ghost:
    'text-ink-2 hover:text-ink hover:bg-white/[0.06] active:bg-white/[0.04]',
  danger:
    'bg-danger/15 text-[#FCA5A5] border border-danger/40 hover:bg-danger/25 hover:border-danger/60 active:bg-danger/20',
};

const SIZE: Record<ButtonSize, string> = {
  sm: 'h-7 px-2.5 text-xs rounded-md gap-1.5',
  md: 'h-9 px-3.5 text-sm rounded-lg gap-2',
  icon: 'h-8 w-8 rounded-lg justify-center',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 disabled:opacity-40 disabled:pointer-events-none ${VARIANT[variant]} ${SIZE[size]} ${className}`}
      {...rest}
    />
  );
}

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
    'bg-gradient-to-b from-beat to-amber-500 text-canvas font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_22px_-10px_rgba(245,158,11,0.65)] hover:-translate-y-[1px] hover:brightness-105 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_12px_26px_-10px_rgba(245,158,11,0.85)] active:translate-y-0 active:scale-[0.97]',
  secondary:
    'bg-elevated/90 text-ink border border-line shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:-translate-y-[1px] hover:bg-hover hover:border-white/20 active:translate-y-0 active:scale-[0.97]',
  ghost:
    'text-ink-2 hover:text-ink hover:bg-hover/70 active:scale-[0.97]',
  danger:
    'bg-danger/15 text-danger border border-danger/40 hover:bg-danger/25 hover:border-danger/60 active:scale-[0.97]',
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
      className={`inline-flex items-center justify-center font-medium transition-all duration-200 ease-[var(--ux-ease)] disabled:opacity-45 disabled:pointer-events-none ${VARIANT[variant]} ${SIZE[size]} ${className}`}
      {...rest}
    />
  );
}

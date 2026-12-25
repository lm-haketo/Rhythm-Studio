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
    'bg-beat text-[#0A0D12] font-semibold shadow-sm hover:brightness-110 active:brightness-95',
  secondary:
    'bg-elevated text-ink border border-line hover:bg-hover hover:border-ink-3/50 active:bg-elevated',
  ghost:
    'text-ink-2 hover:text-ink hover:bg-hover/80 active:bg-hover',
  danger:
    'bg-danger/15 text-danger border border-danger/40 hover:bg-danger/25 hover:border-danger/60 active:bg-danger/20',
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
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 active:translate-y-[0.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat focus-visible:ring-offset-1 focus-visible:ring-offset-canvas disabled:opacity-40 disabled:pointer-events-none ${VARIANT[variant]} ${SIZE[size]} ${className}`}
      {...rest}
    />
  );
}

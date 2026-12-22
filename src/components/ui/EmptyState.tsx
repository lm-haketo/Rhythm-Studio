import type { ReactNode } from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="studio-well flex flex-col items-center justify-center rounded-2xl border border-dashed border-line/90 px-6 py-12 text-center">
      {icon && (
        <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-elevated/80 text-beat">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-ink-2">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

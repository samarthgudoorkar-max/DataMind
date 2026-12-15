import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

type BadgeVariant = 'neutral' | 'accent' | 'warm' | 'error';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border)]',
  accent: 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--border)]',
  warm: 'bg-[var(--warm-soft)] text-[var(--warm)] border-[var(--border)]',
  error: 'bg-[var(--error-soft)] text-[var(--error)] border-[var(--border)]',
};

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export function Badge({ children, variant = 'neutral', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-medium tracking-tight',
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

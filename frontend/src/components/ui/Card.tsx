import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className }: CardProps) {
  return (
    <div className={cn('dm-surface rounded-md p-5 transition-colors', className)}>
      {children}
    </div>
  );
}

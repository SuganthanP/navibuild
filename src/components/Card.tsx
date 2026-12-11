import type { ReactNode } from 'react';

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-card bg-white p-8 shadow-card ring-1 ring-navy-100/70 ${className}`}
    >
      {children}
    </div>
  );
}

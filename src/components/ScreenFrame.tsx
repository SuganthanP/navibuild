import { ArrowLeft, RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useKiosk } from '@/kiosk/KioskProvider';
import { TouchButton } from './TouchButton';

/**
 * Shared chrome for every screen except Welcome: title block on the left,
 * Back and Start Over always in the same place. Consistent control
 * placement is most of what makes a kiosk feel trustworthy.
 */
export function ScreenFrame({
  title,
  subtitle,
  children,
  footer,
  showBack = true,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  showBack?: boolean;
}) {
  const { dispatch } = useKiosk();

  return (
    <div className="flex h-full flex-col">
      <header className="screen-header flex items-start justify-between gap-4 border-b border-navy-100 bg-white px-5 py-4 lg:gap-8 lg:px-10 lg:py-5">
        <div className="min-w-0">
          <h1 className="truncate text-k-xl font-bold text-navy-900">{title}</h1>
          {subtitle !== undefined && (
            <p className="mt-1 truncate text-k-sm text-navy-500">{subtitle}</p>
          )}
        </div>
        <div className="flex shrink-0 gap-2 lg:gap-4">
          {showBack && (
            <TouchButton
              variant="quiet"
              aria-label="Back"
              icon={<ArrowLeft size={26} aria-hidden className="shrink-0" />}
              onClick={() => dispatch({ type: 'back' })}
            >
              <span className="hidden sm:inline">Back</span>
            </TouchButton>
          )}
          <TouchButton
            variant="quiet"
            aria-label="Start over"
            icon={<RotateCcw size={26} aria-hidden className="shrink-0" />}
            onClick={() => dispatch({ type: 'reset' })}
          >
            <span className="hidden sm:inline">Start Over</span>
          </TouchButton>
        </div>
      </header>

      <main className="screen-main min-h-0 flex-1 overflow-hidden px-5 py-4 lg:px-10 lg:py-6">{children}</main>

      {footer !== undefined && (
        <footer className="screen-footer border-t border-navy-100 bg-white px-5 py-3 lg:px-10 lg:py-4">{footer}</footer>
      )}
    </div>
  );
}

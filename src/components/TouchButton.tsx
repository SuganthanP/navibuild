import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'quiet' | 'alert';
type Size = 'md' | 'lg' | 'hero';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-teal-500 text-white shadow-card active:bg-teal-700 active:shadow-none',
  secondary:
    'bg-white text-navy-900 ring-2 ring-navy-100 shadow-card active:bg-sky-100 active:shadow-none',
  quiet: 'bg-sky-100 text-navy-700 active:bg-sky-200',
  alert: 'bg-alert-500 text-white shadow-card active:bg-alert-700 active:shadow-none',
};

const SIZES: Record<Size, string> = {
  md: 'min-h-touch px-4 lg:px-7 text-k-base rounded-tile',
  lg: 'min-h-20 lg:min-h-28 px-6 lg:px-10 text-k-lg rounded-card',
  hero: 'min-h-40 lg:min-h-56 px-8 lg:px-12 text-k-xl rounded-card',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  children: ReactNode;
}

/**
 * Every interactive element on the kiosk goes through here, so the 88 px
 * minimum target and the press feedback can't drift between screens.
 * Transitions are kept short — a kiosk should feel immediate, not animated.
 */
export function TouchButton({
  variant = 'secondary',
  size = 'md',
  icon,
  children,
  className = '',
  ...rest
}: Props) {
  return (
    <button
      type="button"
      className={[
        'inline-flex items-center justify-center gap-2 font-semibold lg:gap-4',
        'transition-[background-color,box-shadow,transform] duration-100',
        'active:scale-[0.985] disabled:opacity-40 disabled:active:scale-100',
        VARIANTS[variant],
        SIZES[size],
        className,
      ].join(' ')}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

import { Delete } from 'lucide-react';
import { TouchButton } from './TouchButton';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Telephone-order keypad. Digits are oversized even by kiosk standards
 * because this is the one control a visitor uses while holding a slip of
 * paper in the other hand.
 */
export function NumericKeypad({
  onDigit,
  onBackspace,
  onClear,
  disabled = false,
}: {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {KEYS.map((key) => (
        <TouchButton
          key={key}
          size="md"
          disabled={disabled}
          className="min-h-20 text-k-xl tabular-nums"
          onClick={() => onDigit(key)}
          aria-label={`Digit ${key}`}
        >
          {key}
        </TouchButton>
      ))}
      <TouchButton size="md" variant="quiet" className="min-h-20" disabled={disabled} onClick={onClear}>
        Clear
      </TouchButton>
      <TouchButton
        size="md"
        disabled={disabled}
        className="min-h-20 text-k-xl tabular-nums"
        onClick={() => onDigit('0')}
        aria-label="Digit 0"
      >
        0
      </TouchButton>
      <TouchButton
        size="md"
        variant="quiet"
        className="min-h-20"
        disabled={disabled}
        onClick={onBackspace}
        aria-label="Delete last digit"
      >
        <Delete size={34} aria-hidden />
      </TouchButton>
    </div>
  );
}
